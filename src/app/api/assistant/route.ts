import { NextRequest, NextResponse } from 'next/server';
import {
  AssistantRequestSchema,
  AssistantStep1ResponseSchema,
} from '@/lib/assistant-schema';
import { filterProducts, loadCatalogProducts } from '@/lib/catalog';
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
      parsed.error.issues[0]?.message ?? 'İstek verisi şema doğrulamasından geçemedi.';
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

  const selectionSummary =
    selectedProducts.length > 0
      ? `Karşılaştırmada ${selectedProducts.length} seçili ürün var (${selectedProducts.map((p) => p.name).join(', ')}).`
      : 'Şu an karşılaştırma için seçili ürün yok.';

  const reply = [
    `İsteğin ("${message}") sunucu proxy'si (/api/assistant) üzerinden güvenle alındı.`,
    `Ekrandaki aktif filtrelere göre ${matchedProducts.length} ürün görünüyor. ${selectionSummary}`,
    `Ham DOM veya tüm veri yerine yaklaşık ~${contextTokenEstimate} token'lık temiz JSON bağlamı işlendi.`,
  ].join(' ');

  const payload = AssistantStep1ResponseSchema.parse({
    mode,
    proxyProtected: true,
    matchedCount: matchedProducts.length,
    selectedProducts,
    contextTokenEstimate,
    reply,
    nextStepHint:
      'Adım 2’de bu endpoint canlı SSE akışına (streaming), AbortController iptal desteğine ve güvenli Markdown render katmanına yükseltilecek.',
  });

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store',
      'X-RateLimit-Remaining': String(limitResult.remaining),
    },
  });
}
