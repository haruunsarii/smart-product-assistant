import {
  StreamDeltaEventSchema,
  StreamDoneEventSchema,
  StreamMetaEventSchema,
  ToolCallEventSchema,
  UiCardEventSchema,
  type AssistantContext,
  type StreamDeltaEvent,
  type StreamDoneEvent,
  type StreamMetaEvent,
  type ToolCallEvent,
  type UiCardError,
  type UiCardEvent,
} from '@/lib/assistant-schema';

export class AssistantApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AssistantApiError';
    this.status = status;
  }
}

export type UiCardResult =
  | { ok: true; card: UiCardEvent }
  | { ok: false; error: UiCardError };

interface StreamAssistantOptions {
  message: string;
  context: AssistantContext;
  signal: AbortSignal;
  timeoutMs?: number;
  onMeta: (event: StreamMetaEvent) => void;
  onDelta: (event: StreamDeltaEvent) => void;
  onDone: (event: StreamDoneEvent) => void;
  onToolCall?: (event: ToolCallEvent) => void;
  onUiCard?: (result: UiCardResult) => void;
}

interface ErrorPayload {
  error?: string;
}

function formatZodIssues(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): string {
  return issues
    .slice(0, 3)
    .map((issue) => {
      const pathText =
        issue.path.length > 0 ? issue.path.map(String).join('.') : 'root';
      return `${pathText}: ${issue.message}`;
    })
    .join(' | ');
}

function processSseBlock(
  block: string,
  callbacks: Pick<
    StreamAssistantOptions,
    'onMeta' | 'onDelta' | 'onDone' | 'onToolCall' | 'onUiCard'
  >,
) {
  const lines = block.split('\n');
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) return;

  const rawData = dataLines.join('\n');
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawData);
  } catch {
    if (eventName === 'ui_card' && callbacks.onUiCard) {
      callbacks.onUiCard({
        ok: false,
        error: {
          summary: 'JSON ayrıştırma hatası: model çıktısı geçerli JSON değil.',
          rawPreview: rawData.slice(0, 400),
        },
      });
    }
    return;
  }

  if (eventName === 'meta') {
    const validated = StreamMetaEventSchema.safeParse(parsedJson);
    if (validated.success) callbacks.onMeta(validated.data);
  } else if (eventName === 'tool_call') {
    const validated = ToolCallEventSchema.safeParse(parsedJson);
    if (validated.success && callbacks.onToolCall) {
      callbacks.onToolCall(validated.data);
    }
  } else if (eventName === 'delta') {
    const validated = StreamDeltaEventSchema.safeParse(parsedJson);
    if (validated.success) callbacks.onDelta(validated.data);
  } else if (eventName === 'ui_card' && callbacks.onUiCard) {
    const validated = UiCardEventSchema.safeParse(parsedJson);
    if (validated.success) {
      callbacks.onUiCard({ ok: true, card: validated.data });
    } else {
      callbacks.onUiCard({
        ok: false,
        error: {
          summary: formatZodIssues(validated.error.issues),
          rawPreview: JSON.stringify(parsedJson, null, 2).slice(0, 400),
        },
      });
    }
  } else if (eventName === 'done') {
    const validated = StreamDoneEventSchema.safeParse(parsedJson);
    if (validated.success) callbacks.onDone(validated.data);
  }
}

export async function streamAssistantResponse({
  message,
  context,
  signal,
  timeoutMs = 15_000,
  onMeta,
  onDelta,
  onDone,
  onToolCall,
  onUiCard,
}: StreamAssistantOptions): Promise<void> {
  const internalController = new AbortController();
  let timedOut = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const resetTimeout = () => {
    if (timeoutId !== null) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      timedOut = true;
      internalController.abort();
    }, timeoutMs);
  };

  const onCallerAbort = () => {
    internalController.abort();
  };

  if (signal.aborted) {
    internalController.abort();
  } else {
    signal.addEventListener('abort', onCallerAbort, { once: true });
  }

  resetTimeout();

  try {
    const response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, context }),
      signal: internalController.signal,
    });

    if (!response.ok) {
      const rawBody: unknown = await response.json().catch(() => ({}));
      const apiError = (rawBody as ErrorPayload)?.error;
      throw new AssistantApiError(
        response.status,
        apiError ?? 'Sunucu isteği doğrulanamadı. Lütfen tekrar deneyin.',
      );
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new AssistantApiError(
        500,
        'Akış (stream) yanıt gövdesi alınamadı.',
      );
    }

    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        resetTimeout();

        buffer += decoder.decode(value, { stream: true });
        buffer = buffer.replace(/\r\n/g, '\n');

        let boundaryIndex = buffer.indexOf('\n\n');
        while (boundaryIndex !== -1) {
          const block = buffer.slice(0, boundaryIndex);
          buffer = buffer.slice(boundaryIndex + 2);
          if (block.trim().length > 0) {
            processSseBlock(block, {
              onMeta,
              onDelta,
              onDone,
              onToolCall,
              onUiCard,
            });
          }
          boundaryIndex = buffer.indexOf('\n\n');
        }
      }

      buffer += decoder.decode();
      buffer = buffer.replace(/\r\n/g, '\n');
      if (buffer.trim().length > 0) {
        processSseBlock(buffer, {
          onMeta,
          onDelta,
          onDone,
          onToolCall,
          onUiCard,
        });
      }
    } finally {
      reader.releaseLock();
    }
  } catch (err: unknown) {
    if (timedOut) {
      throw new AssistantApiError(
        504,
        'İstek zaman aşımına uğradı (timeout). Lütfen tekrar deneyin.',
      );
    }
    throw err;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
    signal.removeEventListener('abort', onCallerAbort);
  }
}
