'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import type {
  AssistantContext,
  ChatMessage,
  ToolCallEvent,
} from '@/lib/assistant-schema';
import { AssistantApiError, streamAssistantResponse } from '@/lib/sse-client';
import { ChatMessageItem } from './ChatMessageItem';

interface AssistantChatPanelProps {
  context: AssistantContext;
  onApplyToolFilters: (toolCall: ToolCallEvent) => void;
}

const MAX_MESSAGE_LENGTH = 500;
const NEAR_BOTTOM_THRESHOLD_PX = 36;

const TOOL_COMPARE_PROMPT =
  '2500 TL altı, su geçirmez koşu ayakkabılarını filtrele ve ilk ikisini karşılaştır';
const FALLBACK_TEST_PROMPT =
  'Bozuk şema fallback testi: geçersiz CompareCard JSON döndür';
const XSS_SAMPLE_PROMPT =
  'XSS güvenlik testi: zararlı HTML ve javascript linki döndür';

function createMessageId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AssistantChatPanel({
  context,
  onApplyToolFilters,
}: AssistantChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [streamErrorBanner, setStreamErrorBanner] = useState<string | null>(
    null,
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const contextRef = useRef(context);
  const onApplyToolFiltersRef = useRef(onApplyToolFilters);

  useEffect(() => {
    contextRef.current = context;
  }, [context]);

  useEffect(() => {
    onApplyToolFiltersRef.current = onApplyToolFilters;
  }, [onApplyToolFilters]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el || !isNearBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  const contextJson = useMemo(() => JSON.stringify(context, null, 2), [context]);
  const estimatedTokens = useMemo(
    () => Math.max(1, Math.ceil(JSON.stringify(context).length / 4)),
    [context],
  );

  const handleScroll = useCallback(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= NEAR_BOTTOM_THRESHOLD_PX;
    isNearBottomRef.current = nearBottom;
    setShowScrollToBottom(!nearBottom);
  }, []);

  const handleJumpToBottom = useCallback(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  const runStream = useCallback(
    async (promptText: string, replaceAssistantId?: string) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setStreamErrorBanner(null);
      setIsStreaming(true);

      const isRetryOrRegen = replaceAssistantId !== undefined;
      const userMsgId = createMessageId('user');
      const assistantMsgId = replaceAssistantId ?? createMessageId('asst');
      const startedAt = performance.now();
      let ttftRecorded = false;
      let receivedAnyDelta = false;

      if (isRetryOrRegen) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? {
                  ...msg,
                  content: '',
                  status: 'submitted',
                  ttftMs: undefined,
                  totalMs: undefined,
                  meta: undefined,
                  errorText: undefined,
                  toolCalls: undefined,
                  uiCard: undefined,
                  uiCardError: undefined,
                  sourcePrompt: promptText,
                }
              : msg,
          ),
        );
      } else {
        isNearBottomRef.current = true;
        setShowScrollToBottom(false);
        setInputValue('');
        setMessages((prev) => [
          ...prev,
          {
            id: userMsgId,
            role: 'user',
            content: promptText,
            status: 'ready',
          },
          {
            id: assistantMsgId,
            role: 'assistant',
            content: '',
            status: 'submitted',
            sourcePrompt: promptText,
          },
        ]);
      }

      try {
        await streamAssistantResponse({
          message: promptText,
          context: contextRef.current,
          signal: controller.signal,
          onMeta: (meta) => {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMsgId ? { ...msg, meta } : msg,
              ),
            );
          },
          onToolCall: (toolCall) => {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMsgId
                  ? {
                      ...msg,
                      toolCalls: [...(msg.toolCalls ?? []), toolCall],
                    }
                  : msg,
              ),
            );
            onApplyToolFiltersRef.current(toolCall);
          },
          onDelta: ({ text }) => {
            if (!text) return;
            receivedAnyDelta = true;
            const ttftMs = ttftRecorded
              ? undefined
              : Math.round(performance.now() - startedAt);
            if (!ttftRecorded) {
              ttftRecorded = true;
            }
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMsgId
                  ? {
                      ...msg,
                      status: 'streaming',
                      content: msg.content + text,
                      ttftMs: msg.ttftMs ?? ttftMs,
                    }
                  : msg,
              ),
            );
          },
          onUiCard: (result) => {
            setMessages((prev) =>
              prev.map((msg) => {
                if (msg.id !== assistantMsgId) return msg;
                if (result.ok) {
                  return { ...msg, uiCard: result.card, uiCardError: undefined };
                }
                return { ...msg, uiCard: undefined, uiCardError: result.error };
              }),
            );
          },
          onDone: () => {
            const totalMs = Math.round(performance.now() - startedAt);
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMsgId
                  ? { ...msg, status: 'ready', totalMs }
                  : msg,
              ),
            );
          },
        });
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId ? { ...msg, status: 'stopped' } : msg,
            ),
          );
          return;
        }

        if (err instanceof AssistantApiError && err.status === 400) {
          if (!isRetryOrRegen) {
            setMessages((prev) =>
              prev.filter(
                (msg) => msg.id !== userMsgId && msg.id !== assistantMsgId,
              ),
            );
            setInputValue(promptText);
          } else {
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === assistantMsgId
                  ? { ...msg, status: 'error', errorText: err.message }
                  : msg,
              ),
            );
          }
          setStreamErrorBanner(err.message);
          return;
        }

        const friendlyMessage =
          err instanceof AssistantApiError
            ? err.message
            : 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.';

        if (!isRetryOrRegen && !receivedAnyDelta) {
          setInputValue(promptText);
        }

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMsgId
              ? { ...msg, status: 'error', errorText: friendlyMessage }
              : msg,
          ),
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [],
  );

  const handleRegenerate = useCallback(
    (prompt: string, assistantMsgId: string) => {
      if (!prompt) return;
      void runStream(prompt, assistantMsgId);
    },
    [runStream],
  );

  const handleRetry = useCallback(
    (prompt: string, assistantMsgId: string) => {
      if (!prompt) return;
      void runStream(prompt, assistantMsgId);
    },
    [runStream],
  );

  function handleStop() {
    abortControllerRef.current?.abort();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isStreaming) return;
    void runStream(inputValue);
  }

  function handleClearChat() {
    abortControllerRef.current?.abort();
    setMessages([]);
    setStreamErrorBanner(null);
    setShowScrollToBottom(false);
    isNearBottomRef.current = true;
  }

  return (
    <aside className="assistant-dock" aria-label="Akışlı AI Asistanı">
      <div className="dock-header">
        <div className="dock-header-top">
          <span className="eyebrow">Adım 3 · Tool Calling &amp; GenUI</span>
          {messages.length > 0 && (
            <button
              type="button"
              className="mini-text-btn"
              onClick={handleClearChat}
            >
              Temizle
            </button>
          )}
        </div>
        <h2 className="dock-title">Akıllı Asistan</h2>
        <p className="dock-desc">
          Doğal dil ile filtre günceller (<code>applyCatalogFilters</code>) ve{' '}
          <code>Zod</code> doğrulamalı <code>&lt;CompareCard /&gt;</code> üretir.
        </p>
      </div>

      <details className="context-disclosure">
        <summary>
          Gönderilecek UI Bağlamı (~{estimatedTokens} token)
        </summary>
        <pre className="context-pre">{contextJson}</pre>
      </details>

      <div className="chat-viewport-wrapper">
        <div
          ref={messagesContainerRef}
          className="chat-viewport"
          onScroll={handleScroll}
          aria-live="polite"
          aria-label="Sohbet mesajları"
        >
          {messages.length === 0 ? (
            <div className="chat-empty">
              <p className="chat-empty-title">Denemek için bir senaryo seç</p>
              <p className="chat-empty-desc">
                <strong>Tool + Karşılaştır</strong> ile sol kataloğu doğal dilden
                filtreleyebilir veya <strong>Bozuk Şema</strong> ile güvenli
                fallback korumasını test edebilirsin.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <ChatMessageItem
                key={msg.id}
                message={msg}
                canRegenerate={!isStreaming}
                onRegenerate={handleRegenerate}
                onRetry={handleRetry}
              />
            ))
          )}
        </div>

        {showScrollToBottom && messages.length > 0 && (
          <button
            type="button"
            className="scroll-bottom-btn"
            onClick={handleJumpToBottom}
          >
            En alta in ↓
          </button>
        )}
      </div>

      <div className="sample-prompts" aria-label="Örnek test istemleri">
        <button
          type="button"
          className="sample-btn"
          onClick={() => setInputValue(TOOL_COMPARE_PROMPT)}
        >
          Tool + Karşılaştır
        </button>
        <button
          type="button"
          className="sample-btn sample-btn--amber"
          onClick={() => setInputValue(FALLBACK_TEST_PROMPT)}
        >
          Bozuk Şema (Fallback)
        </button>
        <button
          type="button"
          className="sample-btn sample-btn--amber"
          onClick={() => setInputValue(XSS_SAMPLE_PROMPT)}
        >
          XSS Testi
        </button>
        <button
          type="button"
          className="sample-btn sample-btn--danger"
          onClick={() => setInputValue('a')}
        >
          Zod 400
        </button>
      </div>

      {streamErrorBanner && (
        <div className="error-box" role="alert">
          <div className="error-title">İstek Doğrulanamadı</div>
          <p className="error-text">{streamErrorBanner}</p>
        </div>
      )}

      <form className="prompt-form" onSubmit={handleSubmit}>
        <div className="form-label-row">
          <label htmlFor="assistant-message" className="field-label">
            Mesajın
          </label>
          <span
            className={`char-counter${
              inputValue.length > MAX_MESSAGE_LENGTH ? ' char-counter--warn' : ''
            }`}
          >
            {inputValue.length} / {MAX_MESSAGE_LENGTH}
          </span>
        </div>
        <textarea
          id="assistant-message"
          className="textarea-input"
          placeholder="Örn. 2500 TL altı, su geçirmez koşu ayakkabılarını filtrele ve karşılaştır..."
          value={inputValue}
          onChange={(event) => setInputValue(event.target.value)}
        />
        <div className="composer-actions">
          <button
            type="submit"
            className="submit-btn"
            disabled={isStreaming}
          >
            {isStreaming ? 'Akış sürüyor...' : 'Gönder'}
          </button>
          {isStreaming && (
            <button
              type="button"
              className="stop-btn"
              onClick={handleStop}
            >
              ■ Durdur
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
