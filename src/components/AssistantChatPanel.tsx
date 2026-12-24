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
  FeedbackRating,
  ToolCallEvent,
} from '@/lib/assistant-schema';
import type { FeedbackSummary } from '@/lib/feedback-store';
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
const SERVICE_ERROR_PROMPT = 'Servis 503 hata testi';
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
  const [stoppedCount, setStoppedCount] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [serverFeedbackSummary, setServerFeedbackSummary] =
    useState<FeedbackSummary>({
      total: 0,
      up: 0,
      down: 0,
      avgTtftMs: null,
    });

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const contextRef = useRef(context);
  const messagesRef = useRef(messages);
  const onApplyToolFiltersRef = useRef(onApplyToolFilters);

  useEffect(() => {
    contextRef.current = context;
  }, [context]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    onApplyToolFiltersRef.current = onApplyToolFilters;
  }, [onApplyToolFilters]);

  useEffect(() => {
    let active = true;
    fetch('/api/feedback', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { summary?: FeedbackSummary } | null) => {
        if (active && data?.summary) {
          setServerFeedbackSummary(data.summary);
        }
      })
      .catch(() => {
        // İlk yüklemede telemetri özeti opsiyoneldir
      });
    return () => {
      active = false;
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

  const sessionAvgTtftMs = useMemo(() => {
    const values = messages
      .map((msg) => msg.ttftMs)
      .filter((val): val is number => typeof val === 'number');
    if (values.length === 0) return serverFeedbackSummary.avgTtftMs;
    const sum = values.reduce((acc, v) => acc + v, 0);
    return Math.round(sum / values.length);
  }, [messages, serverFeedbackSummary.avgTtftMs]);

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

  const handleFeedback = useCallback(
    async (messageId: string, rating: FeedbackRating) => {
      const target = messagesRef.current.find((m) => m.id === messageId);
      const previousRating = target?.feedback;

      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId ? { ...msg, feedback: rating } : msg,
        ),
      );

      try {
        const res = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messageId,
            rating,
            prompt: target?.sourcePrompt,
            ttftMs: target?.ttftMs,
            hadToolCall: Boolean(target?.toolCalls?.length),
            hadUiCard: Boolean(target?.uiCard),
          }),
        });

        if (!res.ok) {
          throw new Error('feedback-failed');
        }

        const data = (await res.json()) as { summary?: FeedbackSummary };
        if (data.summary) {
          setServerFeedbackSummary(data.summary);
        }
      } catch {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === messageId ? { ...msg, feedback: previousRating } : msg,
          ),
        );
        setStreamErrorBanner(
          'Geri bildirim kaydedilemedi. Lütfen tekrar deneyin.',
        );
      }
    },
    [],
  );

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
                  feedback: undefined,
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
          timeoutMs: 15_000,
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
          setStoppedCount((prev) => prev + 1);
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId ? { ...msg, status: 'stopped' } : msg,
            ),
          );
          return;
        }

        setErrorCount((prev) => prev + 1);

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
          <span className="eyebrow">Adım 4 · Evals, Feedback &amp; UX</span>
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
          <code>applyCatalogFilters</code>, <code>&lt;CompareCard /&gt;</code>,{' '}
          <code>/api/feedback</code> ve 15s timeout koruması aktif.
        </p>
      </div>

      <details className="context-disclosure">
        <summary>
          Bağlam &amp; Telemetri (~{estimatedTokens} tok · 👍{' '}
          {serverFeedbackSummary.up} / 👎 {serverFeedbackSummary.down})
        </summary>
        <div className="telemetry-grid">
          <div className="telemetry-item">
            <span className="telemetry-label">Ort. TTFT</span>
            <strong className="telemetry-val">
              {sessionAvgTtftMs !== null ? `~${sessionAvgTtftMs} ms` : '—'}
            </strong>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">👍 / 👎</span>
            <strong className="telemetry-val">
              {serverFeedbackSummary.up} / {serverFeedbackSummary.down}
            </strong>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Durdurulan</span>
            <strong className="telemetry-val">{stoppedCount}</strong>
          </div>
          <div className="telemetry-item">
            <span className="telemetry-label">Hata</span>
            <strong className="telemetry-val">{errorCount}</strong>
          </div>
        </div>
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
                <strong>Tool + Karşılaştır</strong> ile filtreleyip oyla,{' '}
                <strong>503 Hata</strong> ile taslak korumasını ve{' '}
                <strong>Tekrar Dene</strong> akışını test et.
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
                onFeedback={handleFeedback}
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
          Bozuk Şema
        </button>
        <button
          type="button"
          className="sample-btn sample-btn--danger"
          onClick={() => setInputValue(SERVICE_ERROR_PROMPT)}
        >
          503 Hata
        </button>
        <button
          type="button"
          className="sample-btn sample-btn--amber"
          onClick={() => setInputValue(XSS_SAMPLE_PROMPT)}
        >
          XSS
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
