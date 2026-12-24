import { NextRequest, NextResponse } from 'next/server';
import {
  FeedbackRequestSchema,
  getFeedbackSummary,
  recordFeedback,
} from '@/lib/feedback-store';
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

export async function GET() {
  return NextResponse.json(
    { summary: getFeedbackSummary() },
    {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    },
  );
}

export async function POST(request: NextRequest) {
  const clientKey = getClientKey(request);
  const limitResult = checkRateLimit(`fb:${clientKey}`, 30, 60_000);

  if (!limitResult.allowed) {
    return NextResponse.json(
      { error: 'Çok fazla geri bildirim gönderildi. Lütfen biraz bekleyin.' },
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

  const parsed = FeedbackRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue =
      parsed.error.issues[0]?.message ?? 'Geri bildirim verisi doğrulanamadı.';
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

  const summary = recordFeedback(parsed.data);

  return NextResponse.json(
    { ok: true, summary },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'X-RateLimit-Remaining': String(limitResult.remaining),
      },
    },
  );
}
