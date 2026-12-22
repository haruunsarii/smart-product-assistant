import { NextRequest, NextResponse } from 'next/server';
import {
  AssistantRequestSchema,
  StreamDeltaEventSchema,
  StreamDoneEventSchema,
  StreamMetaEventSchema,
} from '@/lib/assistant-schema';
import { filterProducts, loadCatalogProducts } from '@/lib/catalog';
import {
  buildMockMarkdownReply,
  splitIntoStreamChunks,
} from '@/lib/mock-stream-reply';
import { checkRateLimit } from '@/lib/rate-limit';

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
  const limitResult = checkRateLimit(clientKey, 15, 60_000);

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
  const matchedProducts = filterProducts(catalog, context.activeFilters);

  const selectedIdSet = new Set(context.selectedProductIds);
  const selectedProducts = catalog
    .filter((product) => selectedIdSet.has(product.id))
    .map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      rating: product.rating,
    }));

  const contextTokenEstimate = Math.max(
    1,
    Math.ceil(JSON.stringify(context).length / 4),
  );

  // Gizli API anahtarı sadece sunucu tarafında kontrol edilir; asla yanıta veya loga yazılmaz.
  const mode = process.env.AI_API_KEY ? 'live-ready' : 'mock';

  const metaEvent = StreamMetaEventSchema.parse({
    mode,
    proxyProtected: true,
    matchedCount: matchedProducts.length,
    contextTokenEstimate,
    selectedProducts,
  });

  const markdownReply = buildMockMarkdownReply({
    message,
    matchedProducts,
    selectedProducts,
    activeFilters: context.activeFilters,
  });
  const chunks = splitIntoStreamChunks(markdownReply);

  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        // İlk token süresini (TTFT) gerçekçi göstermek için kısa, iptal edilebilir bekleme
        await abortableDelay(180, request.signal);
        if (cancelled || request.signal.aborted) {
          controller.close();
          return;
        }

        controller.enqueue(formatSseEvent('meta', metaEvent));

        for (const chunk of chunks) {
          if (cancelled || request.signal.aborted) {
            break;
          }
          const deltaEvent = StreamDeltaEventSchema.parse({ text: chunk });
          controller.enqueue(formatSseEvent('delta', deltaEvent));
          await abortableDelay(45, request.signal);
        }

        if (!cancelled && !request.signal.aborted) {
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
