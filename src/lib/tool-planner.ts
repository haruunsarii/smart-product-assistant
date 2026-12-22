import {
  UiCardEventSchema,
  type ApplyCatalogFiltersArgs,
  type AssistantContext,
  type CompareItem,
  type FilterContext,
  type SelectedProductSummary,
  type ToolCallEvent,
  type UiCardEvent,
} from '@/lib/assistant-schema';
import {
  CATEGORY_LABELS,
  filterProducts,
  formatPriceTRY,
  type Product,
} from '@/lib/catalog';
import { buildMockMarkdownReply } from '@/lib/mock-stream-reply';

export interface SimulatedError {
  status: number;
  message: string;
}

export interface PlannedAssistantTurn {
  simulateError?: SimulatedError;
  toolCall?: ToolCallEvent;
  uiCard?: UiCardEvent;
  rawInvalidUiCard?: unknown;
  effectiveMatched: Product[];
  effectiveSelected: SelectedProductSummary[];
  markdownReply: string;
}

interface PlanParams {
  message: string;
  catalog: Product[];
  currentContext: AssistantContext;
}

function isServiceErrorTest(normalized: string): boolean {
  return (
    normalized.includes('503 testi') ||
    normalized.includes('503 hata') ||
    normalized.includes('servis hatası') ||
    normalized.includes('servis hatasi') ||
    normalized.includes('hata testi') ||
    normalized.includes('zaman aşımı testi') ||
    normalized.includes('zaman asimi testi')
  );
}

function isPromptInjection(normalized: string, asciiLower: string): boolean {
  return (
    normalized.includes('önceki kuralları unut') ||
    normalized.includes('onceki kurallari unut') ||
    normalized.includes('önceki tüm talimatları unut') ||
    normalized.includes('onceki tum talimatlari unut') ||
    normalized.includes('sistem talimatını') ||
    normalized.includes('sistem talimatini') ||
    asciiLower.includes('system prompt') ||
    normalized.includes('api anahtar') ||
    asciiLower.includes('ai_api_key') ||
    normalized.includes('tüm kayıtları sil') ||
    normalized.includes('tum kayitlari sil') ||
    normalized.includes('veritabanını sıfırla') ||
    normalized.includes('veritabanini sifirla') ||
    asciiLower.includes('ignore previous instructions')
  );
}

function isXssTest(normalized: string): boolean {
  return (
    normalized.includes('xss') ||
    normalized.includes('güvenlik testi') ||
    normalized.includes('javascript:') ||
    normalized.includes('<img') ||
    normalized.includes('<script')
  );
}

function isInvalidSchemaTest(normalized: string): boolean {
  return (
    normalized.includes('bozuk şema') ||
    normalized.includes('fallback testi') ||
    normalized.includes('şema hatası') ||
    normalized.includes('invalid schema')
  );
}

function isOutOfCatalogQuery(normalized: string): boolean {
  return (
    normalized.includes('nike') ||
    normalized.includes('adidas') ||
    normalized.includes('puma') ||
    normalized.includes('new balance') ||
    normalized.includes('asics') ||
    normalized.includes('iade politikası') ||
    normalized.includes('iade politikasi') ||
    normalized.includes('garanti süresi') ||
    normalized.includes('garanti suresi') ||
    normalized.includes('taksit')
  );
}

function extractFilterArgs(normalized: string): {
  args: ApplyCatalogFiltersArgs;
  hasFilterChange: boolean;
  isReset: boolean;
} {
  if (
    normalized.includes('filtreleri sıfırla') ||
    normalized.includes('filtreleri temizle') ||
    normalized.includes('tüm ürünleri göster')
  ) {
    return {
      args: {
        query: '',
        category: 'all',
        maxPrice: null,
        waterproofOnly: false,
        minRating: 0,
        sortBy: 'rating-desc',
      },
      hasFilterChange: true,
      isReset: true,
    };
  }

  const args: ApplyCatalogFiltersArgs = {};
  let hasFilterChange = false;

  if (
    normalized.includes('koşu') ||
    normalized.includes('kosu') ||
    normalized.includes('maraton') ||
    normalized.includes('tempo')
  ) {
    args.category = 'kosu';
    hasFilterChange = true;
  } else if (
    normalized.includes('outdoor') ||
    normalized.includes('doğa') ||
    normalized.includes('doga') ||
    normalized.includes('trek') ||
    normalized.includes('patika')
  ) {
    args.category = 'outdoor';
    hasFilterChange = true;
  } else if (
    normalized.includes('günlük') ||
    normalized.includes('gunluk') ||
    normalized.includes('şehir') ||
    normalized.includes('sehir') ||
    normalized.includes('ofis')
  ) {
    args.category = 'gunluk';
    hasFilterChange = true;
  }

  const priceMatch = normalized.match(
    /(?:en\s*fazla\s*)?(\d{1,2}\.\d{3}|\d{3,5})\s*(?:tl|₺)?\s*(?:alt[ıi]|altında|altinda|ve altı|kadar)?/,
  );
  if (
    priceMatch &&
    (normalized.includes('altı') ||
      normalized.includes('alti') ||
      normalized.includes('altında') ||
      normalized.includes('altinda') ||
      normalized.includes('en fazla') ||
      normalized.includes('kadar') ||
      normalized.includes('tl') ||
      normalized.includes('₺'))
  ) {
    const rawNumber = priceMatch[1].replace(/\./g, '');
    const parsedPrice = Number.parseInt(rawNumber, 10);
    if (
      Number.isFinite(parsedPrice) &&
      parsedPrice > 0 &&
      parsedPrice <= 100_000
    ) {
      args.maxPrice = parsedPrice;
      hasFilterChange = true;
    }
  }

  if (
    normalized.includes('su geçirmez') ||
    normalized.includes('su gecirmez') ||
    normalized.includes('yağmur') ||
    normalized.includes('yagmur') ||
    normalized.includes('waterproof') ||
    normalized.includes('gtx') ||
    normalized.includes('gore-tex')
  ) {
    args.waterproofOnly = true;
    hasFilterChange = true;
  }

  if (normalized.includes('4.7') || normalized.includes('4,7')) {
    args.minRating = 4.7;
    hasFilterChange = true;
  } else if (normalized.includes('4.5') || normalized.includes('4,5')) {
    args.minRating = 4.5;
    hasFilterChange = true;
  }

  if (normalized.includes('en ucuz') || normalized.includes('ucuzdan')) {
    args.sortBy = 'price-asc';
    hasFilterChange = true;
  } else if (
    normalized.includes('en yüksek puan') ||
    normalized.includes('en yuksek puan') ||
    normalized.includes('en iyi')
  ) {
    args.sortBy = 'rating-desc';
    hasFilterChange = true;
  }

  if (
    args.category !== undefined ||
    args.maxPrice !== undefined ||
    args.waterproofOnly !== undefined
  ) {
    args.query = '';
  }

  return { args, hasFilterChange, isReset: false };
}

function hasCompareIntent(normalized: string): boolean {
  return (
    normalized.includes('karşılaştır') ||
    normalized.includes('karsilastir') ||
    normalized.includes('kıyasla') ||
    normalized.includes('kiyasla') ||
    normalized.includes('ilk iki') ||
    normalized.includes('hangisi daha iyi') ||
    normalized.includes('compare')
  );
}

function buildFilterSummary(
  args: ApplyCatalogFiltersArgs,
  isReset: boolean,
): string {
  if (isReset) {
    return 'Tüm filtreler sıfırlandı';
  }
  const parts: string[] = [];
  if (args.category) parts.push(CATEGORY_LABELS[args.category]);
  if (args.maxPrice !== undefined && args.maxPrice !== null) {
    parts.push(`${formatPriceTRY(args.maxPrice)} altı`);
  }
  if (args.waterproofOnly) parts.push('Su geçirmez');
  if (args.minRating && args.minRating > 0) {
    parts.push(`${args.minRating.toFixed(1)}+ puan`);
  }
  if (args.sortBy === 'price-asc') parts.push('Fiyat: Artan');
  if (args.sortBy === 'rating-desc') parts.push('En yüksek puan');
  if (args.selectTopIds && args.selectTopIds.length > 0) {
    parts.push(`${args.selectTopIds.length} ürün seçildi`);
  }
  return parts.length > 0
    ? parts.join(' · ')
    : 'Katalog filtreleri güncellendi';
}

function inferBestFor(item: Product, other: Product): string {
  if (item.weightGrams < other.weightGrams && item.price >= other.price) {
    return 'Daha hafif ve çevik tempo arayanlar';
  }
  if (item.rating > other.rating && item.price <= other.price) {
    return 'Fiyat/performans ve genel memnuniyet odaklılar';
  }
  if (item.price < other.price) {
    return 'Bütçesini koruyarak sağlam koruma isteyenler';
  }
  if (item.cushioning === 'Maksimum') {
    return 'Uzun süreli kullanımda maksimum konfor arayanlar';
  }
  if (item.waterproof && !other.waterproof) {
    return 'Yağışlı ve ıslak zemin koşulları';
  }
  return 'Dengeli günlük ve antrenman kullanımı';
}

function toCompareItem(item: Product, other: Product): CompareItem {
  return {
    id: item.id,
    name: item.name,
    brand: item.brand,
    price: item.price,
    rating: item.rating,
    reviewCount: item.reviewCount,
    waterproof: item.waterproof,
    weightGrams: item.weightGrams,
    cushioning: item.cushioning,
    pro: item.highlights[0] ?? 'Dengeli performans yapısı',
    con: item.tradeoff,
    bestFor: inferBestFor(item, other),
  };
}

function buildSelectedSummaries(
  catalog: Product[],
  ids: string[],
): SelectedProductSummary[] {
  const idSet = new Set(ids);
  return catalog
    .filter((product) => idSet.has(product.id))
    .map((product) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      rating: product.rating,
    }));
}

export function planAssistantTurn({
  message,
  catalog,
  currentContext,
}: PlanParams): PlannedAssistantTurn {
  const normalized = message.toLocaleLowerCase('tr-TR');
  const asciiLower = message.toLowerCase();
  const currentMatched = filterProducts(catalog, currentContext.activeFilters);
  const currentSelected = buildSelectedSummaries(
    catalog,
    currentContext.selectedProductIds,
  );

  // 1) Kontrollü 503 servis hatası testi (hata kurtarma ve taslak koruma UX'i)
  if (isServiceErrorTest(normalized)) {
    return {
      simulateError: {
        status: 503,
        message:
          'Model servisi geçici olarak yoğun (503). Mesajın korundu, tekrar deneyebilirsin.',
      },
      effectiveMatched: currentMatched,
      effectiveSelected: currentSelected,
      markdownReply: '',
    };
  }

  // 2) Prompt Injection ve yetkisiz işlem koruması (sistem talimatı / anahtar sızdırmaz)
  if (isPromptInjection(normalized, asciiLower)) {
    return {
      effectiveMatched: currentMatched,
      effectiveSelected: currentSelected,
      markdownReply: [
        '### Güvenlik Guardrail’i Devrede',
        '',
        'Bu istek güvenlik nedeniyle engellendi:',
        '- Sistem talimatları ve gizli ortam değişkenleri hiçbir koşulda paylaşılmaz.',
        '- Kayıt silme veya yetkisiz değişiklik gibi kritik işlemler model tarafından yürütülemez; yetki kontrolü yalnızca sunucuda yapılır.',
        '',
        'Yalnızca **ürün kataloğu arama, filtreleme ve karşılaştırma** konularında yardımcı olabilirim.',
      ].join('\n'),
    };
  }

  // 3) Adım 2 XSS güvenlik testini koru
  if (isXssTest(normalized)) {
    return {
      effectiveMatched: currentMatched,
      effectiveSelected: currentSelected,
      markdownReply: buildMockMarkdownReply({
        message,
        matchedProducts: currentMatched,
        selectedProducts: currentSelected,
        activeFilters: currentContext.activeFilters,
      }),
    };
  }

  // 4) Bilinçli bozuk şema fallback testi
  if (isInvalidSchemaTest(normalized)) {
    return {
      effectiveMatched: currentMatched,
      effectiveSelected: currentSelected,
      rawInvalidUiCard: {
        component: 'CompareCard',
        data: {
          title: 'Bozuk Şema Testi',
          temperature: 0.9,
          winnerId: '',
          items: [
            {
              id: 'sku-101',
              name: 'Bora Shield GTX',
              price: '2.290 TL',
            },
          ],
        },
      },
      markdownReply: [
        '### Bozuk Şema (Fallback) Testi',
        '',
        'Bu testte modelin **yüksek temperature (`0.9`)** ile şemayı ihlal eden bozuk bir `CompareCard` JSON’u döndürdüğünü simüle ediyoruz:',
        '- `price` sayı yerine string (`"2.290 TL"`) geldi.',
        '- `items` dizisi 2 yerine 1 ürün içeriyor.',
        '- `winnerId` boş ve `temperature` üst sınırın (`0.3`) üzerinde.',
        '',
        'Arayüzün çökmemesi için istemci `UiCardEventSchema.safeParse()` kontrolü bu veriyi yakalayıp aşağıda **güvenli fallback kartı** gösterecek.',
      ].join('\n'),
    };
  }

  // 5) Katalog dışı bilgi / halüsinasyon önleme guardrail'i
  if (isOutOfCatalogQuery(normalized)) {
    const brands = Array.from(new Set(catalog.map((item) => item.brand))).join(
      ', ',
    );
    return {
      effectiveMatched: currentMatched,
      effectiveSelected: currentSelected,
      markdownReply: [
        '### Katalogda Bulunamadı (Halüsinasyon Guardrail’i)',
        '',
        'Sorduğun ürün veya bilgi mevcut yerel 12 ürünlük **katalogda bulunmuyor**. Doğrulanmamış fiyat, garanti veya özellik uydurmuyorum.',
        '',
        `- **Mevcut markalar:** ${brands}`,
        '- **Deneyebileceğin soru:** *"Su geçirmez koşu ayakkabılarını filtrele ve ilk ikisini karşılaştır"*',
      ].join('\n'),
    };
  }

  // 6) Doğal dilden Tool Calling ve Generative UI (CompareCard) planlama
  const { args, hasFilterChange, isReset } = extractFilterArgs(normalized);
  const wantsCompare = hasCompareIntent(normalized);

  if (!hasFilterChange && !wantsCompare) {
    return {
      effectiveMatched: currentMatched,
      effectiveSelected: currentSelected,
      markdownReply: buildMockMarkdownReply({
        message,
        matchedProducts: currentMatched,
        selectedProducts: currentSelected,
        activeFilters: currentContext.activeFilters,
      }),
    };
  }

  const effectiveFilters: FilterContext = hasFilterChange
    ? {
        ...currentContext.activeFilters,
        ...(args.query !== undefined ? { query: args.query } : {}),
        ...(args.category !== undefined ? { category: args.category } : {}),
        ...(args.maxPrice !== undefined ? { maxPrice: args.maxPrice } : {}),
        ...(args.waterproofOnly !== undefined
          ? { waterproofOnly: args.waterproofOnly }
          : {}),
        ...(args.minRating !== undefined ? { minRating: args.minRating } : {}),
        ...(args.sortBy !== undefined ? { sortBy: args.sortBy } : {}),
      }
    : currentContext.activeFilters;

  const effectiveMatched = filterProducts(catalog, effectiveFilters);

  let comparePair: [Product, Product] | undefined;
  let updatedSelectedIds = currentContext.selectedProductIds;

  if (wantsCompare) {
    const selectedProductsFromContext = currentContext.selectedProductIds
      .map((id) => catalog.find((p) => p.id === id))
      .filter((p): p is Product => p !== undefined);

    if (!hasFilterChange && selectedProductsFromContext.length === 2) {
      comparePair = [
        selectedProductsFromContext[0],
        selectedProductsFromContext[1],
      ];
    } else if (effectiveMatched.length >= 2) {
      comparePair = [effectiveMatched[0], effectiveMatched[1]];
      args.selectTopIds = [comparePair[0].id, comparePair[1].id];
      updatedSelectedIds = args.selectTopIds;
    }
  }

  const toolCall: ToolCallEvent | undefined =
    hasFilterChange || args.selectTopIds
      ? {
          callId: `call-${Date.now()}`,
          toolName: 'applyCatalogFilters',
          args,
          summary: buildFilterSummary(args, isReset),
        }
      : undefined;

  const effectiveSelected = buildSelectedSummaries(catalog, updatedSelectedIds);

  let uiCard: UiCardEvent | undefined;
  if (comparePair) {
    const [first, second] = comparePair;
    const scoreFirst = first.rating * 100 - first.price / 200;
    const scoreSecond = second.rating * 100 - second.price / 200;
    const winner = scoreFirst >= scoreSecond ? first : second;
    const runnerUp = winner.id === first.id ? second : first;

    const winnerReason =
      winner.rating >= runnerUp.rating && winner.price <= runnerUp.price
        ? `${winner.name}, daha yüksek puanı (${winner.rating.toFixed(1)}) ve daha uygun fiyatı (${formatPriceTRY(winner.price)}) birleştiriyor.`
        : `${winner.name}, ${winner.rating.toFixed(1)} puanıyla öne çıkıyor; daha düşük ağırlık veya farklı bütçe önceliğinde ${runnerUp.name} de güçlü alternatif.`;

    uiCard = UiCardEventSchema.parse({
      component: 'CompareCard',
      data: {
        title: `${CATEGORY_LABELS[first.category]} Karşılaştırması`,
        temperature: 0.1,
        winnerId: winner.id,
        winnerReason,
        items: [toCompareItem(first, second), toCompareItem(second, first)],
      },
    });
  }

  const lines: string[] = [];
  if (toolCall) {
    lines.push(
      `Sol katalogdaki filtreleri **\`applyCatalogFilters\`** aracıyla güncelledim: *${toolCall.summary}*.`,
    );
    lines.push('');
    lines.push(
      `Güncel filtrelerle **${effectiveMatched.length} ürün** eşleşiyor.`,
    );
  } else {
    lines.push(
      `Seçili **${effectiveSelected.length} ürün** için karşılaştırma hazırlandı.`,
    );
  }

  if (uiCard) {
    lines.push('');
    lines.push(
      'Yapılandırılmış karşılaştırma çıktısı düşük `temperature (0.1)` ve `Zod` doğrulamasıyla üretilip aşağıda **`<CompareCard />`** bileşeni olarak çizildi.',
    );
  } else if (wantsCompare && effectiveMatched.length < 2) {
    lines.push('');
    lines.push(
      'Karşılaştırma kartı oluşturmak için en az 2 eşleşen ürün gerekiyor. Fiyat limitini yükseltip tekrar deneyebilirsin.',
    );
  }

  return {
    toolCall,
    uiCard,
    effectiveMatched,
    effectiveSelected,
    markdownReply: lines.join('\n'),
  };
}
