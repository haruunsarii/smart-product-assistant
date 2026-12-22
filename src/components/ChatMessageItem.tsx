'use client';

import { memo, useState } from 'react';
import type { ChatMessage, FeedbackRating } from '@/lib/assistant-schema';
import { CompareCard, CompareCardFallback } from './CompareCard';
import { SafeMarkdown } from './SafeMarkdown';

interface ChatMessageItemProps {
  message: ChatMessage;
  canRegenerate: boolean;
  onRegenerate: (prompt: string, assistantMsgId: string) => void;
  onRetry: (prompt: string, assistantMsgId: string) => void;
  onFeedback: (messageId: string, rating: FeedbackRating) => void;
}

export const ChatMessageItem = memo(function ChatMessageItem({
  message,
  canRegenerate,
  onRegenerate,
  onRetry,
  onFeedback,
}: ChatMessageItemProps) {
  const [copied, setCopied] = useState(false);

  if (message.role === 'user') {
    return (
      <div className="chat-msg chat-msg--user">
        <div className="chat-msg-bubble chat-msg-bubble--user">
          {message.content}
        </div>
      </div>
    );
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  const hasMeta =
    message.meta !== undefined || message.ttftMs !== undefined;

  return (
    <div className="chat-msg chat-msg--assistant">
      <div className="chat-msg-bubble chat-msg-bubble--assistant">
        {hasMeta && (
          <div className="response-meta">
            {message.ttftMs !== undefined && (
              <span className="meta-pill">TTFT: ~{message.ttftMs} ms</span>
            )}
            {message.meta && (
              <>
                <span className="meta-pill">Mod: {message.meta.mode}</span>
                <span className="meta-pill">
                  Eşleşen: {message.meta.matchedCount}
                </span>
                <span className="meta-pill">
                  ~{message.meta.contextTokenEstimate} token
                </span>
              </>
            )}
          </div>
        )}

        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="tool-call-list">
            {message.toolCalls.map((tool) => (
              <div key={tool.callId} className="tool-call-card">
                <div className="tool-call-header">
                  <span className="tool-badge">Araç: {tool.toolName}</span>
                  <span className="tool-summary">{tool.summary}</span>
                </div>
                <details className="tool-details">
                  <summary>Parametreler (JSON)</summary>
                  <pre className="tool-pre">
                    {JSON.stringify(tool.args, null, 2)}
                  </pre>
                </details>
              </div>
            ))}
          </div>
        )}

        {message.status === 'submitted' && (
          <div className="skeleton-stack" aria-label="İlk token bekleniyor">
            <div className="skeleton-line skeleton-line--wide" />
            <div className="skeleton-line skeleton-line--mid" />
            <div className="skeleton-line skeleton-line--short" />
            <span className="skeleton-caption">İlk token bekleniyor...</span>
          </div>
        )}

        {message.status === 'streaming' && (
          <div className="stream-body">
            <SafeMarkdown content={message.content} isStreaming={true} />
            <span className="stream-cursor" aria-hidden="true" />
          </div>
        )}

        {message.status === 'stopped' && (
          <div className="stream-body">
            {message.content.length > 0 ? (
              <SafeMarkdown content={message.content} isStreaming={false} />
            ) : (
              <p className="msg-muted-note">İlk token gelmeden akış durduruldu.</p>
            )}
            <div className="msg-actions">
              <span className="status-badge status-badge--stopped">
                Akış durduruldu
              </span>
              {canRegenerate && message.sourcePrompt && (
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={() =>
                    onRegenerate(message.sourcePrompt ?? '', message.id)
                  }
                >
                  ↺ Yeniden Üret
                </button>
              )}
              {message.content.length > 0 && (
                <div className="feedback-group" role="group" aria-label="Yanıt geri bildirimi">
                  <button
                    type="button"
                    className={`feedback-btn${
                      message.feedback === 'up' ? ' feedback-btn--active-up' : ''
                    }`}
                    aria-pressed={message.feedback === 'up'}
                    aria-label="Yanıt faydalı"
                    onClick={() => onFeedback(message.id, 'up')}
                  >
                    👍
                  </button>
                  <button
                    type="button"
                    className={`feedback-btn${
                      message.feedback === 'down'
                        ? ' feedback-btn--active-down'
                        : ''
                    }`}
                    aria-pressed={message.feedback === 'down'}
                    aria-label="Yanıt hatalı"
                    onClick={() => onFeedback(message.id, 'down')}
                  >
                    👎
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {message.status === 'ready' && (
          <div className="stream-body">
            <SafeMarkdown content={message.content} isStreaming={false} />

            {message.uiCard && <CompareCard data={message.uiCard.data} />}
            {message.uiCardError && (
              <CompareCardFallback error={message.uiCardError} />
            )}

            <div className="msg-actions">
              {canRegenerate && message.sourcePrompt && (
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={() =>
                    onRegenerate(message.sourcePrompt ?? '', message.id)
                  }
                >
                  ↺ Yeniden Üret
                </button>
              )}
              <button
                type="button"
                className="msg-action-btn"
                onClick={handleCopy}
              >
                {copied ? 'Kopyalandı' : 'Kopyala'}
              </button>
              <div className="feedback-group" role="group" aria-label="Yanıt geri bildirimi">
                <button
                  type="button"
                  className={`feedback-btn${
                    message.feedback === 'up' ? ' feedback-btn--active-up' : ''
                  }`}
                  aria-pressed={message.feedback === 'up'}
                  aria-label="Yanıt faydalı"
                  onClick={() => onFeedback(message.id, 'up')}
                >
                  👍
                </button>
                <button
                  type="button"
                  className={`feedback-btn${
                    message.feedback === 'down'
                      ? ' feedback-btn--active-down'
                      : ''
                  }`}
                  aria-pressed={message.feedback === 'down'}
                  aria-label="Yanıt hatalı"
                  onClick={() => onFeedback(message.id, 'down')}
                >
                  👎
                </button>
              </div>
              {message.totalMs !== undefined && (
                <span className="msg-duration">
                  ~{message.totalMs} ms
                </span>
              )}
            </div>
          </div>
        )}

        {message.status === 'error' && (
          <div className="error-box" role="alert">
            <div className="error-title">Yanıt oluşturulamadı</div>
            <p className="error-text">
              {message.errorText ?? 'Bağlantı kesildi. Lütfen tekrar deneyin.'}
            </p>
            {message.sourcePrompt && (
              <div className="msg-actions">
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={() =>
                    onRetry(message.sourcePrompt ?? '', message.id)
                  }
                >
                  Tekrar Dene
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
