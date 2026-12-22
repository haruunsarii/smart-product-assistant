'use client';

import { useMemo, useState, type FormEvent } from 'react';
import {
  AssistantStep1ResponseSchema,
  type AssistantContext,
  type AssistantStep1Response,
} from '@/lib/assistant-schema';

interface ProxyCheckPanelProps {
  context: AssistantContext;
}

const MAX_MESSAGE_LENGTH = 500;
const DEFAULT_SAMPLE_PROMPT =
  '2500 TL altı, su geçirmez koşu ayakkabılarını filtrele ve ilk ikisini karşılaştır';

interface ErrorPayload {
  error?: string;
}

export function ProxyCheckPanel({ context }: ProxyCheckPanelProps) {
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [response, setResponse] = useState<AssistantStep1Response | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const contextJson = useMemo(() => JSON.stringify(context, null, 2), [context]);
  const estimatedTokens = useMemo(
    () => Math.max(1, Math.ceil(JSON.stringify(context).length / 4)),
    [context],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setResponse(null);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          context,
        }),
      });

      const rawBody: unknown = await res.json().catch(() => ({}));

      if (!res.ok) {
        const apiError = (rawBody as ErrorPayload)?.error;
        setErrorMessage(
          apiError ?? 'Sunucu isteği doğrulanamadı. Lütfen tekrar deneyin.',
        );
        return;
      }

      const validated = AssistantStep1ResponseSchema.safeParse(rawBody);
      if (!validated.success) {
        setErrorMessage(
          'Sunucu yanıtı beklenen Zod şemasına uymadı. Lütfen tekrar deneyin.',
        );
        return;
      }

      setResponse(validated.data);
    } catch {
      setErrorMessage(
        'Sunucuya bağlanılamadı. Yazdığınız mesaj korundu, lütfen tekrar deneyin.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <aside className="assistant-dock" aria-label="Asistan ve Proxy Testi">
      <div className="dock-header">
        <span className="eyebrow">Adım 1 · Sunucu Proxy</span>
        <h2 className="dock-title">Asistan &amp; Proxy Testi</h2>
        <p className="dock-desc">
          Tarayıcı modele doğrudan bağlanmaz; istekler yalnızca{' '}
          <code>POST /api/assistant</code> sunucu route’una temiz JSON bağlamıyla
          gider.
        </p>
      </div>

      <details className="context-disclosure">
        <summary>
          Gönderilecek UI Bağlamı (~{estimatedTokens} token)
        </summary>
        <pre className="context-pre">{contextJson}</pre>
      </details>

      <div className="sample-prompts" aria-label="Örnek test istemleri">
        <button
          type="button"
          className="sample-btn"
          onClick={() => setMessage(DEFAULT_SAMPLE_PROMPT)}
        >
          Örnek: &ldquo;2500 TL altı, su geçirmez koşu...&rdquo;
        </button>
        <button
          type="button"
          className="sample-btn sample-btn--danger"
          onClick={() => setMessage('a')}
        >
          Zod 400 hata testi: Çok kısa girdi (&ldquo;a&rdquo;)
        </button>
      </div>

      <form className="prompt-form" onSubmit={handleSubmit}>
        <div className="form-label-row">
          <label htmlFor="assistant-message" className="field-label">
            Test mesajın
          </label>
          <span
            className={`char-counter${
              message.length > MAX_MESSAGE_LENGTH ? ' char-counter--warn' : ''
            }`}
          >
            {message.length} / {MAX_MESSAGE_LENGTH}
          </span>
        </div>
        <textarea
          id="assistant-message"
          className="textarea-input"
          placeholder="Örn. Seçtiğim iki ürünü yağmurlu koşu için değerlendir..."
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <button
          type="submit"
          className="submit-btn"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Proxy doğruluyor...' : 'Proxy’ye Gönder (/api/assistant)'}
        </button>
      </form>

      <div className="live-region" aria-live="polite">
        {errorMessage && (
          <div className="error-box" role="alert">
            <div className="error-title">İstek Doğrulanamadı</div>
            <p className="error-text">{errorMessage}</p>
          </div>
        )}

        {response && (
          <div className="response-box">
            <div className="response-meta">
              <span className="meta-pill">Mod: {response.mode}</span>
              <span className="meta-pill">
                Eşleşen: {response.matchedCount} ürün
              </span>
              <span className="meta-pill">
                ~{response.contextTokenEstimate} token
              </span>
            </div>
            <p className="response-reply">{response.reply}</p>
            <p className="response-hint">{response.nextStepHint}</p>
          </div>
        )}
      </div>
    </aside>
  );
}
