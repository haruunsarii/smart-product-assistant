import {
  StreamDeltaEventSchema,
  StreamDoneEventSchema,
  StreamMetaEventSchema,
  type AssistantContext,
  type StreamDeltaEvent,
  type StreamDoneEvent,
  type StreamMetaEvent,
} from '@/lib/assistant-schema';

export class AssistantApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AssistantApiError';
    this.status = status;
  }
}

interface StreamAssistantOptions {
  message: string;
  context: AssistantContext;
  signal: AbortSignal;
  onMeta: (event: StreamMetaEvent) => void;
  onDelta: (event: StreamDeltaEvent) => void;
  onDone: (event: StreamDoneEvent) => void;
}

interface ErrorPayload {
  error?: string;
}

function processSseBlock(
  block: string,
  callbacks: Pick<StreamAssistantOptions, 'onMeta' | 'onDelta' | 'onDone'>,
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
    return;
  }

  if (eventName === 'meta') {
    const validated = StreamMetaEventSchema.safeParse(parsedJson);
    if (validated.success) callbacks.onMeta(validated.data);
  } else if (eventName === 'delta') {
    const validated = StreamDeltaEventSchema.safeParse(parsedJson);
    if (validated.success) callbacks.onDelta(validated.data);
  } else if (eventName === 'done') {
    const validated = StreamDoneEventSchema.safeParse(parsedJson);
    if (validated.success) callbacks.onDone(validated.data);
  }
}

export async function streamAssistantResponse({
  message,
  context,
  signal,
  onMeta,
  onDelta,
  onDone,
}: StreamAssistantOptions): Promise<void> {
  const response = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, context }),
    signal,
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
    throw new AssistantApiError(500, 'Akış (stream) yanıt gövdesi alınamadı.');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, '\n');

      let boundaryIndex = buffer.indexOf('\n\n');
      while (boundaryIndex !== -1) {
        const block = buffer.slice(0, boundaryIndex);
        buffer = buffer.slice(boundaryIndex + 2);
        if (block.trim().length > 0) {
          processSseBlock(block, { onMeta, onDelta, onDone });
        }
        boundaryIndex = buffer.indexOf('\n\n');
      }
    }

    buffer += decoder.decode();
    buffer = buffer.replace(/\r\n/g, '\n');
    if (buffer.trim().length > 0) {
      processSseBlock(buffer, { onMeta, onDelta, onDone });
    }
  } finally {
    reader.releaseLock();
  }
}
