# Akıllı Ürün Arama ve Karşılaştırma Asistanı

Front-End + Yapay Zeka öğrenme yol haritasının **Proje 1** uygulamasıdır (Next.js App Router, TypeScript, Vanilla CSS, `Zod` ve `react-markdown`).

## Durum ve Yol Haritası

- **Adım 1 (Tamamlandı):** 12 ürünlük yerel katalog, erişilebilir arama/filtre/sıralama arayüzü, karşılaştırma seçimi (en fazla 2 ürün) ve gizli anahtarı yalnızca sunucuda tutan, `Zod` doğrulamalı + hız sınırlamalı `POST /api/assistant` BFF proxy'si.
- **Adım 2 (Tamamlandı):** Gerçek `SSE` (`ReadableStream`) akışı, canlı `TTFT` ölçümü, `AbortController` ile **Durdur**, **Yeniden Üret**, akıllı auto-scroll (**En alta in ↓**), `React.memo` mesaj performansı ve `react-markdown` tabanlı güvenli Markdown / `XSS` koruması.
- **Adım 3 (Tamamlandı):** Tool Calling (`applyCatalogFilters`) ile doğal dilden canlı filtre ve ürün seçimi güncelleme, düşük `temperature (0.1)` ve `Zod` doğrulamalı Generative UI (`<CompareCard />`), şema hatasında güvenli fallback (`<CompareCardFallback />`) ve masaüstü `100vh` sticky panel iyileştirmesi.
- **Adım 4 (Sıradaki):** Zaman aşımı/hata kurtarma, `👍 / 👎` geri bildirimi ve 15 soruluk Eval kontrol seti.

## Kendi Bilgisayarında Çalıştırma

```bash
npm install
cp .env.example .env.local
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açabilirsin.  
*(Varsayılan olarak `mock` modunda çalışır; ücretli API anahtarı gerekmez. Canlı model eklerken anahtarı yalnızca `.env.local` içine yaz, asla `NEXT_PUBLIC_` öneki kullanma.)*

## Adım 3’te Test Edeceğin 4 Şey

1. **Tool Calling Canlı Senkron:** **"Tool + Karşılaştır"** çipine basıp gönder; `applyCatalogFilters` aracı tetiklenince sol taraftaki katalog filtreleri (**Koşu · 2.500 TL altı · Su geçirmez**) ve ilk 2 seçili ürün otomatik güncellenir, üstte yeşil bildirim şeridi görünür.
2. **Generative UI (`<CompareCard />`):** Aynı yanıtın sonunda `Zod OK · temp 0.1` rozetli, tablo + artı/eksi + özet önerili **`<CompareCard />`** bileşeni sohbet içinde çizilir.
3. **Bozuk Şema (Fallback) Koruması:** **"Bozuk Şema (Fallback)"** çipini gönder; sunucunun kasıtlı gönderdiği hatalı `JSON` (`price: "2.290 TL"`, `temperature: 0.9`, tek ürün) istemcide `Zod` tarafından yakalanır ve çökme yerine **`Güvenli Fallback · Şema Doğrulanamadı`** kartı görünür.
4. **Masaüstü `100vh` Sticky Panel:** Masaüstü ekranında sayfa kaydırılmadan bile sohbet kutusu, test çipleri ve **Gönder / ■ Durdur** butonlarının tek ekrana sığdığını ve yalnızca mesaj alanının kaydığını doğrula.

## Önemli Dosyalar

- `AGENTS.md` ve `.agents/skills/frontend-ai-engineering/` — Proje kuralları, `SKILL.md` ve `eval-checklist.md`.
- `src/lib/assistant-schema.ts` — `ToolCallEvent`, `CompareCardData`, `UiCardEvent` ve `SSE` `Zod` şemaları.
- `src/lib/tool-planner.ts` — Doğal dilden filtre çıkarımı, `<CompareCard />` üretimi ve bozuk şema fallback testi.
- `src/app/api/assistant/route.ts` — `meta`, `tool_call`, `delta`, `ui_card`, `done` olaylarını akıtan `SSE` route'u.
- `src/lib/sse-client.ts` — İstemci tarafı `SSE` okuyucu ve çalışma zamanı `Zod` doğrulayıcı.
- `src/components/CompareCard.tsx` — `<CompareCard />` ve `<CompareCardFallback />` bileşenleri.
- `src/components/ChatMessageItem.tsx` — Şeffaf Tool Call kartı, `SafeMarkdown` ve Generative UI render'ı.
- `src/components/AssistantChatPanel.tsx` & `CatalogShell.tsx` — Canlı katalog filtre güncelleme ve `100vh` esnek sohbet paneli.
