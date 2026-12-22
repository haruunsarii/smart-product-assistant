# Akıllı Ürün Arama ve Karşılaştırma Asistanı

Front-End + Yapay Zeka öğrenme yol haritasının **Proje 1** uygulamasıdır (Next.js App Router, TypeScript, Vanilla CSS ve `Zod`).

## Şu Anki Durum — Adım 1 Tamamlandı

- **Adım 1 (Tamamlandı):** 12 ürünlük yerel katalog, erişilebilir arama/filtre/sıralama arayüzü, karşılaştırma seçimi (en fazla 2 ürün) ve gizli anahtarı yalnızca sunucuda tutan, `Zod` doğrulamalı + hız sınırlamalı `POST /api/assistant` BFF proxy'si.
- **Adım 2 (Sıradaki):** Canlı `SSE` streaming yanıtı, `AbortController` ile Durdur, Yeniden Üret, akıllı auto-scroll, `React.memo` performansı ve güvenli Markdown / `XSS` koruması.
- **Adım 3:** Tool Calling ile filtreleri doğal dilden güncelleme ve `Zod` doğrulamalı `<CompareCard />` (Generative UI) bileşeni.
- **Adım 4:** Zaman aşımı/hata ekranı, `👍 / 👎` geri bildirimi ve 15 soruluk Eval kontrol seti.

## Kendi Bilgisayarında Çalıştırma

```bash
npm install
cp .env.example .env.local
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açabilirsin.  
*(Not: Adım 1 varsayılan olarak `mock` modunda çalışır; ücretli API anahtarı gerekmez. İleride canlı model bağlarken anahtarı yalnızca `.env.local` içine yaz, asla `NEXT_PUBLIC_` öneki kullanma.)*

## Önemli Dosyalar

- `AGENTS.md` — Her zaman aktif Front-End + AI proje kuralları.
- `.agents/skills/frontend-ai-engineering/` — `SKILL.md` ve `references/eval-checklist.md` referans rehberi.
- `src/data/products.json` — 12 ayakkabılık yerel katalog verisi (`Koşu`, `Outdoor`, `Günlük`).
- `src/lib/catalog.ts` — Ürün tipleri, Türkçe arama/filtre/sıralama mantığı ve `TRY` fiyat biçimlendirici.
- `src/lib/assistant-schema.ts` — İstek ve yanıt için `Zod` şemaları.
- `src/lib/rate-limit.ts` — Bellek içi kayan pencereli hız sınırlayıcı (dakikada 15 istek).
- `src/app/api/assistant/route.ts` — Sunucu taraflı güvenli proxy endpoint'i.
- `src/components/` — `CatalogShell.tsx`, `FilterBar.tsx`, `ProductCard.tsx`, `ProxyCheckPanel.tsx`.
