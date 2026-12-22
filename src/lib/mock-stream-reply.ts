import type {
  FilterContext,
  SelectedProductSummary,
} from '@/lib/assistant-schema';
import {
  CATEGORY_LABELS,
  formatPriceTRY,
  type Product,
} from '@/lib/catalog';

interface BuildReplyParams {
  message: string;
  matchedProducts: Product[];
  selectedProducts: SelectedProductSummary[];
  activeFilters: FilterContext;
}

function isXssTestMessage(message: string): boolean {
  const normalized = message.toLocaleLowerCase('tr-TR');
  return (
    normalized.includes('xss') ||
    normalized.includes('güvenlik testi') ||
    normalized.includes('javascript:') ||
    normalized.includes('<img') ||
    normalized.includes('<script')
  );
}

export function buildMockMarkdownReply({
  message,
  matchedProducts,
  selectedProducts,
  activeFilters,
}: BuildReplyParams): string {
  if (isXssTestMessage(message)) {
    return [
      '### XSS Güvenlik Testi Yanıtı',
      '',
      'Aşağıdaki satırlar **bilinçli olarak** güvenilmeyen model çıktısını simüle eder:',
      '',
      '1. Ham HTML görsel saldırı denemesi:',
      '<img src="x" onerror="alert(\'XSS\')">',
      '',
      '2. Ham script etiketi denemesi:',
      '<script>alert(\'XSS\')</script>',
      '',
      '3. Tehlikeli protokol linki (engellenmeli):',
      '[Zararlı Linki Dene](javascript:alert(\'XSS\'))',
      '',
      '4. Güvenli dış bağlantı (çalışmalı):',
      '[OWASP LLM Güvenlik Rehberi](https://owasp.org/www-project-top-10-for-large-language-model-applications/)',
      '',
      '### Neden Zarar Vermedi?',
      '- `react-markdown` varsayılan olarak ham HTML’i DOM’a enjekte etmez (`rehype-raw` kapalıdır ve `dangerouslySetInnerHTML` kullanılmaz).',
      '- `SafeMarkdown` içindeki `sanitizeSafeUrl` fonksiyonu yalnızca `http:` ve `https:` protokollerine izin verir; `javascript:` bağlantısı düz bir uyarı etiketine dönüştürülür.',
      '- Bu test sayesinde model çıktısı ele geçirilse (indirect prompt injection) bile tarayıcıda kod çalıştırılması engellenir.',
    ].join('\n');
  }

  const categoryLabel = CATEGORY_LABELS[activeFilters.category];
  const priceText =
    activeFilters.maxPrice !== null
      ? `${formatPriceTRY(activeFilters.maxPrice)} altı`
      : 'fiyat limitsiz';
  const waterproofText = activeFilters.waterproofOnly
    ? 'sadece su geçirmez'
    : 'tüm yüzey tipleri';

  const topThree = matchedProducts.slice(0, 3);
  const productSection =
    topThree.length > 0
      ? topThree
          .map(
            (item, idx) =>
              `${idx + 1}. **${item.name}** (${item.brand}) — **${formatPriceTRY(item.price)}**, ★ ${item.rating.toFixed(1)} (${item.reviewCount} yorum), ${item.weightGrams} g, ${item.waterproof ? 'su geçirmez' : 'nefes alan file'}.\n   - *Öne çıkan:* ${item.highlights[0]}\n   - *Dikkat:* ${item.tradeoff}`,
          )
          .join('\n')
      : '- Mevcut filtrelerle eşleşen ürün bulunamadı. Fiyat limitini yükseltip veya "Sadece su geçirmez" kutusunu kaldırıp yeniden deneyebilirsin.';

  const selectionNote =
    selectedProducts.length > 0
      ? selectedProducts
          .map(
            (item) =>
              `- **${item.name}** (\`${item.id}\`) — ${formatPriceTRY(item.price)} · ★ ${item.rating.toFixed(1)}`,
          )
          .join('\n')
      : '- Henüz karşılaştırmaya ürün eklemedin. Katalogdan en fazla 2 ürün seçip tekrar sorduğunda bağlamda görünür.';

  const compactSummary = JSON.stringify(
    {
      category: activeFilters.category,
      maxPrice: activeFilters.maxPrice,
      waterproofOnly: activeFilters.waterproofOnly,
      matchedCount: matchedProducts.length,
    },
    null,
    2,
  );

  return [
    `### Katalog Özeti (${categoryLabel} · ${priceText})`,
    '',
    `İsteğin (**"${message}"**) sunucu proxy’si üzerinden canlı \`SSE\` akışıyla işleniyor. Aktif filtre kapsamında **${matchedProducts.length} ürün** (${waterproofText}) değerlendirildi.`,
    '',
    '### Öne Çıkan Adaylar',
    '',
    productSection,
    '',
    '### Karşılaştırma Sepetindeki Ürünler',
    '',
    selectionNote,
    '',
    '### Kullanılan Kompakt Bağlam',
    '',
    '```json',
    compactSummary,
    '```',
    '',
    '> **Not:** Bu yanıt Adım 2’de canlı akışı, `TTFT` ölçümünü, `AbortController` iptalini ve akıllı auto-scroll davranışını test etmek için üretilmiştir. **Adım 3**’te model bu filtreleri *Tool Calling* ile doğrudan güncelleyip `Zod` doğrulamalı `<CompareCard />` üretecek.',
  ].join('\n');
}

export function splitIntoStreamChunks(markdown: string): string[] {
  const pieces = markdown.match(/\S+\s*|\s+/g) ?? [];
  const chunks: string[] = [];
  let buffer = '';
  let wordCount = 0;

  for (const piece of pieces) {
    buffer += piece;
    if (/\S/.test(piece)) {
      wordCount += 1;
    }
    if (wordCount >= 2 || buffer.length >= 24 || piece.includes('\n')) {
      chunks.push(buffer);
      buffer = '';
      wordCount = 0;
    }
  }

  if (buffer.length > 0) {
    chunks.push(buffer);
  }

  return chunks;
}
