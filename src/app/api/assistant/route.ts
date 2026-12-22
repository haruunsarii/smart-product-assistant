import { NextRequest, NextResponse } from 'next/server';
import {
  AssistantRequestSchema,
  StreamDeltaEventSchema,
  StreamDoneEventSchema,
  StreamMetaEventSchema,
  ToolCallEventSchema,
  UiCardEventSchema,
} from '@/lib/assistant-schema';
import { loadCatalogProducts } from '@/lib/catalog';
import { splitIntoStreamChunks } from '@/lib/mock-stream-reply';
import { checkRateLimit } from '@/lib/rate-limit';
import { planAssistantTurn } from '@/lib/tool-planner';

function getClientKey(request: NextRequest): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }
  return 'local-client';
}

function abortableDelay(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      resolve();
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function formatSseEvent(eventName: string, payload: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
}

export async function POST(request: NextRequest) {
  const clientKey = getClientKey(request);
  const limitResult = checkRateLimit(clientKey, 30, 60_000);

  if (!limitResult.allowed) {
    return NextResponse.json(
      {
        error:
          'Çok fazla istek gönderdiniz. Lütfen biraz bekleyip tekrar deneyin.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(limitResult.retryAfterSeconds),
          'X-RateLimit-Remaining': '0',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Geçersiz JSON gövdesi gönderildi.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const parsed = AssistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ??
      'İstek verisi şema doğrulamasından geçemedi.';
    return NextResponse.json(
      { error: firstIssue },
      {
        status: 400,
        headers: {
          'Cache-Control': 'no-store',
          'X-RateLimit-Remaining': String(limitResult.remaining),
        },
      },
    );
  }

  const { context, message } = parsed.data;
  const catalog = loadCatalogProducts();
  const plan = planAssistantTurn({
    message,
    catalog,
    currentContext: context,
  });

  if (plan.simulateError) {
    return NextResponse.json(
      { error: plan.simulateError.message },
      {
        status: plan.simulateError.status,
        headers: {
          'Cache-Control': 'no-store',
          'X-RateLimit-Remaining': String(limitResult.remaining),
        },
      },
    );
  }

  const contextTokenEstimate = Math.max(
    1,
    Math.ceil(JSON.stringify(context).length / 4),
  );

  // Gizli API anahtarı sadece sunucu tarafında kontrol edilir; asla yanıta veya loga yazılmaz.
  const mode = process.env.AI_API_KEY ? 'live-ready' : 'mock';

  const metaEvent = StreamMetaEventSchema.parse({
    mode,
    proxyProtected: true,
    matchedCount: plan.effectiveMatched.length,
    contextTokenEstimate,
    selectedProducts: plan.effectiveSelected,
  });

  const chunks = splitIntoStreamChunks(plan.markdownReply);

  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await abortableDelay(180, request.signal);
        if (cancelled || request.signal.aborted) {
          controller.close();
          return;
        }

        controller.enqueue(formatSseEvent('meta', metaEvent));

        if (plan.toolCall) {
          const validatedTool = ToolCallEventSchema.parse(plan.toolCall);
          controller.enqueue(formatSseEvent('tool_call', validatedTool));
          await abortableDelay(45, request.signal);
        }

        for (const chunk of chunks) {
          if (cancelled || request.signal.aborted) {
            break;
          }
          const deltaEvent = StreamDeltaEventSchema.parse({ text: chunk });
          controller.enqueue(formatSseEvent('delta', deltaEvent));
          await abortableDelay(42, request.signal);
        }

        if (!cancelled && !request.signal.aborted) {
          if (plan.uiCard) {
            const validatedCard = UiCardEventSchema.parse(plan.uiCard);
            controller.enqueue(formatSseEvent('ui_card', validatedCard));
          } else if (plan.rawInvalidUiCard !== undefined) {
            controller.enqueue(formatSseEvent('ui_card', plan.rawInvalidUiCard));
          }

          const doneEvent = StreamDoneEventSchema.parse({
            finishReason: 'stop',
            totalChunks: chunks.length,
          });
          controller.enqueue(formatSseEvent('done', doneEvent));
        }
      } catch {
        // İstemci bağlantıyı erken kapattığında sessizce sonlandır
      } finally {
        try {
          controller.close();
        } catch {
          // Stream zaten kapatılmışsa yoksay
        }
      }
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'X-RateLimit-Remaining': String(limitResult.remaining),
    },
  });
}
