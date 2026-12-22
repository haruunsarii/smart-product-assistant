import { z } from 'zod';

export const FilterContextSchema = z.object({
  query: z.string().max(120),
  category: z.enum(['all', 'kosu', 'outdoor', 'gunluk']),
  maxPrice: z.number().int().positive().max(100_000).nullable(),
  waterproofOnly: z.boolean(),
  minRating: z.number().min(0).max(5),
  sortBy: z.enum(['rating-desc', 'price-asc', 'price-desc', 'reviews-desc']),
});

export const AssistantContextSchema = z.object({
  route: z.string().min(1).max(100),
  activeFilters: FilterContextSchema,
  selectedProductIds: z.array(z.string().min(1).max(32)).max(4),
});

export const AssistantRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, 'Lütfen en az 2 karakterlik bir istek yazın.')
    .max(500, 'İstek en fazla 500 karakter olabilir.'),
  context: AssistantContextSchema,
});

export const SelectedProductSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number(),
  rating: z.number(),
});

export const StreamMetaEventSchema = z.object({
  mode: z.enum(['mock', 'live-ready']),
  proxyProtected: z.literal(true),
  matchedCount: z.number().int().nonnegative(),
  contextTokenEstimate: z.number().int().nonnegative(),
  selectedProducts: z.array(SelectedProductSummarySchema),
});

export const StreamDeltaEventSchema = z.object({
  text: z.string(),
});

export const StreamDoneEventSchema = z.object({
  finishReason: z.enum(['stop', 'aborted']),
  totalChunks: z.number().int().nonnegative(),
});

export type FilterContext = z.infer<typeof FilterContextSchema>;
export type AssistantContext = z.infer<typeof AssistantContextSchema>;
export type AssistantRequest = z.infer<typeof AssistantRequestSchema>;
export type SelectedProductSummary = z.infer<typeof SelectedProductSummarySchema>;
export type StreamMetaEvent = z.infer<typeof StreamMetaEventSchema>;
export type StreamDeltaEvent = z.infer<typeof StreamDeltaEventSchema>;
export type StreamDoneEvent = z.infer<typeof StreamDoneEventSchema>;

export type MessageStatus =
  | 'submitted'
  | 'streaming'
  | 'ready'
  | 'stopped'
  | 'error';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  status: MessageStatus;
  ttftMs?: number;
  totalMs?: number;
  meta?: StreamMetaEvent;
  errorText?: string;
  sourcePrompt?: string;
}
