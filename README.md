# Akıllı Ürün Arama ve Karşılaştırma Asistanı

Front-End + Yapay Zeka öğrenme yol haritasının **Proje 1 (Tamamlandı — 4/4 Adım)** uygulamasıdır (Next.js App Router, TypeScript, Vanilla CSS, `Zod` ve `react-markdown`).

- **Canlı Demo:** https://smart-product-assistant.vercel.app/

## Durum ve Yol Haritası

- **Adım 1 (Tamamlandı):** 12 ürünlük yerel katalog, erişilebilir arama/filtre/sıralama arayüzü, karşılaştırma seçimi (en fazla 2 ürün) ve gizli anahtarı yalnızca sunucuda tutan, `Zod` doğrulamalı + hız sınırlamalı `POST /api/assistant` BFF proxy'si.
- **Adım 2 (Tamamlandı):** Gerçek `SSE` (`ReadableStream`) akışı, canlı `TTFT` ölçümü, `AbortController` ile **Durdur**, **Yeniden Üret**, akıllı auto-scroll (**En alta in ↓**), `React.memo` mesaj performansı ve `react-markdown` tabanlı güvenli Markdown / `XSS` koruması.
- **Adım 3 (Tamamlandı):** Tool Calling (`applyCatalogFilters`) ile doğal dilden canlı filtre ve ürün seçimi güncelleme, düşük `temperature (0.1)` ve `Zod` doğrulamalı Generative UI (`<CompareCard />`), şema hatasında güvenli fallback (`<CompareCardFallback />`).
- **Adım 4 (Tamamlandı):** `👍 / 👎` geri bildirim ve telemetri (`GET/POST /api/feedback`), `15s` istemci zaman aşımı (timeout) + kontrollü `503` hata kurtarma, prompt injection / katalog dışı halüsinasyon guardrail'leri, `15` senaryoluk otomatik Eval koşucusu (`npm run eval`) ve `scrollY = 0` masaüstü panel sığdırma düzeltmesi.

## Kendi Bilgisayarında Çalıştırma

```bash
npm install
cp .env.example .env.local
npm run dev
```

İkinci bir terminalde 15 senaryoluk otomatik Eval testini çalıştırmak için:

```bash
npm run eval
```

*(Varsayılan olarak `mock` modunda çalışır; ücretli API anahtarı gerekmez. Canlı model eklerken anahtarı yalnızca `.env.local` içine yaz, asla `NEXT_PUBLIC_` öneki kullanma.)*

## Adım 4’te Test Edeceğin 4 Şey

1. **`👍 / 👎` Geri Bildirim & Telemetri:** Her asistan yanıtındaki `👍` / `👎` butonlarına bas; istek `POST /api/feedback` ile doğrulanır ve üstteki **"Bağlam & Telemetri"** kutusunda `Ort. TTFT`, `👍 / 👎`, `Durdurulan` ve `Hata` sayıları canlı güncellenir.
2. **`503` Hata Kurtarma & Taslak Koruma:** **"503 Hata"** çipini gönder; `role="alert"` kutusu + **Tekrar Dene** butonu görünür ve ilk denemede mesaj taslağın korunur.
3. **`scrollY = 0` Masaüstü Panel:** Sayfa en üstteyken (kaydırmadan) sağ panel başlığı, sohbet alanı, 5 test çipi, metin kutusu ve **Gönder / ■ Durdur** butonlarının tek ekrana sığdığını doğrula.
4. **15 Senaryoluk Eval (`npm run eval`):** 5 Normal + 5 Tuzak + 5 Güvenlik senaryosunun `15 / 15 PASS` olduğunu ve ortalama `TTFT` raporunu terminalde gör.

## Önemli Dosyalar

- `AGENTS.md` ve `.agents/skills/frontend-ai-engineering/` — Proje kuralları, `SKILL.md` ve `eval-checklist.md`.
- `src/app/api/assistant/route.ts` — Hız sınırlamalı (`30/dk`), `Zod` doğrulamalı, `503` simülasyonlu `SSE` endpoint'i.
- `src/app/api/feedback/route.ts` & `src/lib/feedback-store.ts` — `Zod` doğrulamalı `👍 / 👎` geri bildirim API'si ve bellek içi telemetri deposu.
- `src/lib/tool-planner.ts` — Tool Calling, `<CompareCard />`, prompt injection, halüsinasyon ve fallback planlayıcısı.
- `src/lib/sse-client.ts` — `15s` timeout korumalı (`504`) `SSE` okuyucu ve `Zod` doğrulayıcı.
- `src/components/` — `CatalogShell.tsx`, `FilterBar.tsx`, `ProductCard.tsx`, `AssistantChatPanel.tsx`, `ChatMessageItem.tsx`, `CompareCard.tsx`, `SafeMarkdown.tsx`.
- `evals/eval-cases.json` & `evals/run-evals.mjs` — 15 senaryoluk otomatik Eval veri seti ve koşucusu.
