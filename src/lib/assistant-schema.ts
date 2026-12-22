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

export const ApplyCatalogFiltersArgsSchema = z.object({
  query: z.string().max(120).optional(),
  category: z.enum(['all', 'kosu', 'outdoor', 'gunluk']).optional(),
  maxPrice: z.number().int().positive().max(100_000).nullable().optional(),
  waterproofOnly: z.boolean().optional(),
  minRating: z.number().min(0).max(5).optional(),
  sortBy: z
    .enum(['rating-desc', 'price-asc', 'price-desc', 'reviews-desc'])
    .optional(),
  selectTopIds: z.array(z.string().min(1).max(32)).max(2).optional(),
});

export const ToolCallEventSchema = z.object({
  callId: z.string().min(1),
  toolName: z.literal('applyCatalogFilters'),
  args: ApplyCatalogFiltersArgsSchema,
  summary: z.string().min(1),
});

export const CompareItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  brand: z.string().min(1),
  price: z.number().positive(),
  rating: z.number().min(0).max(5),
  reviewCount: z.number().int().nonnegative(),
  waterproof: z.boolean(),
  weightGrams: z.number().int().positive(),
  cushioning: z.enum(['Hafif', 'Dengeli', 'Maksimum']),
  pro: z.string().min(1),
  con: z.string().min(1),
  bestFor: z.string().min(1),
});

export const CompareCardDataSchema = z.object({
  title: z.string().min(1),
  temperature: z.number().min(0).max(0.3),
  winnerId: z.string().min(1),
  winnerReason: z.string().min(1),
  items: z.array(CompareItemSchema).length(2),
});

export const UiCardEventSchema = z.object({
  component: z.literal('CompareCard'),
  data: CompareCardDataSchema,
});

export interface UiCardError {
  summary: string;
  rawPreview: string;
}

export type FilterContext = z.infer<typeof FilterContextSchema>;
export type AssistantContext = z.infer<typeof AssistantContextSchema>;
export type AssistantRequest = z.infer<typeof AssistantRequestSchema>;
export type SelectedProductSummary = z.infer<typeof SelectedProductSummarySchema>;
export type StreamMetaEvent = z.infer<typeof StreamMetaEventSchema>;
export type StreamDeltaEvent = z.infer<typeof StreamDeltaEventSchema>;
export type StreamDoneEvent = z.infer<typeof StreamDoneEventSchema>;
export type ApplyCatalogFiltersArgs = z.infer<
  typeof ApplyCatalogFiltersArgsSchema
>;
export type ToolCallEvent = z.infer<typeof ToolCallEventSchema>;
export type CompareItem = z.infer<typeof CompareItemSchema>;
export type CompareCardData = z.infer<typeof CompareCardDataSchema>;
export type UiCardEvent = z.infer<typeof UiCardEventSchema>;

export type MessageStatus =
  | 'submitted'
  | 'streaming'
  | 'ready'
  | 'stopped'
  | 'error';

export type FeedbackRating = 'up' | 'down';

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
  toolCalls?: ToolCallEvent[];
  uiCard?: UiCardEvent;
  uiCardError?: UiCardError;
  feedback?: FeedbackRating;
}
