import { z } from 'zod';

export const FeedbackRequestSchema = z.object({
  messageId: z
    .string()
    .trim()
    .min(1, 'Mesaj kimliği boş olamaz.')
    .max(64, 'Mesaj kimliği çok uzun.'),
  rating: z.enum(['up', 'down'], {
    message: 'Geri bildirim değeri "up" veya "down" olmalıdır.',
  }),
  prompt: z.string().max(500).optional(),
  ttftMs: z.number().int().nonnegative().max(120_000).optional(),
  hadToolCall: z.boolean().optional(),
  hadUiCard: z.boolean().optional(),
});

export const FeedbackSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  up: z.number().int().nonnegative(),
  down: z.number().int().nonnegative(),
  avgTtftMs: z.number().int().nonnegative().nullable(),
});

export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;
export type FeedbackSummary = z.infer<typeof FeedbackSummarySchema>;

interface StoredFeedback extends FeedbackRequest {
  updatedAt: number;
}

const MAX_FEEDBACK_ENTRIES = 500;
const feedbackMap = new Map<string, StoredFeedback>();

export function recordFeedback(entry: FeedbackRequest): FeedbackSummary {
  if (!feedbackMap.has(entry.messageId) && feedbackMap.size >= MAX_FEEDBACK_ENTRIES) {
    const oldestKey = feedbackMap.keys().next().value;
    if (oldestKey !== undefined) {
      feedbackMap.delete(oldestKey);
    }
  }

  feedbackMap.set(entry.messageId, {
    ...entry,
    updatedAt: Date.now(),
  });

  return getFeedbackSummary();
}

export function getFeedbackSummary(): FeedbackSummary {
  let up = 0;
  let down = 0;
  let ttftSum = 0;
  let ttftCount = 0;

  for (const item of feedbackMap.values()) {
    if (item.rating === 'up') up += 1;
    if (item.rating === 'down') down += 1;
    if (typeof item.ttftMs === 'number') {
      ttftSum += item.ttftMs;
      ttftCount += 1;
    }
  }

  const avgTtftMs = ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null;

  return FeedbackSummarySchema.parse({
    total: feedbackMap.size,
    up,
    down,
    avgTtftMs,
  });
}
