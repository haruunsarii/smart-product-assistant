# Akıllı Ürün Arama ve Karşılaştırma Asistanı

Front-End + Yapay Zeka öğrenme yol haritasının **Proje 1** uygulamasıdır (Next.js App Router, TypeScript, Vanilla CSS, `Zod` ve `react-markdown`).

## Durum ve Yol Haritası

- **Adım 1 (Tamamlandı):** 12 ürünlük yerel katalog, erişilebilir arama/filtre/sıralama arayüzü, karşılaştırma seçimi (en fazla 2 ürün) ve gizli anahtarı yalnızca sunucuda tutan, `Zod` doğrulamalı + hız sınırlamalı `POST /api/assistant` BFF proxy'si.
- **Adım 2 (Tamamlandı):** Gerçek `SSE` (`ReadableStream`) akışı, canlı `TTFT` ölçümü, `AbortController` ile **Durdur**, **Yeniden Üret**, akıllı auto-scroll (**En alta in ↓**), `React.memo` mesaj performansı ve `react-markdown` tabanlı güvenli Markdown / `XSS` koruması.
- **Adım 3 (Sıradaki):** Tool Calling ile filtreleri doğal dilden güncelleme ve `Zod` doğrulamalı `<CompareCard />` (Generative UI) bileşeni.
- **Adım 4:** Zaman aşımı/hata ekranı, `👍 / 👎` geri bildirimi ve 15 soruluk Eval kontrol seti.

## Kendi Bilgisayarında Çalıştırma

```bash
npm install
cp .env.example .env.local
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açabilirsin.  
*(Varsayılan olarak `mock` modunda çalışır; ücretli API anahtarı gerekmez. Canlı model eklerken anahtarı yalnızca `.env.local` içine yaz, asla `NEXT_PUBLIC_` öneki kullanma.)*

## Adım 2’de Test Edeceğin 4 Şey

1. **Canlı Streaming & `TTFT`:** **"Akış & scroll testi"** butonunu seçip gönder; ilk token süresinin (`TTFT: ~... ms`) üst rozette ölçüldüğünü, akış sürerken **■ Durdur** (`AbortController`) ve bitince **↺ Yeniden Üret** / **Kopyala** çalıştığını gör.
2. **Akıllı Auto-Scroll:** Uzun yanıt akarken sohbet kutusunda fareyle yukarı kaydır; ekran zorla aşağı çekilmez ve altta **En alta in ↓** butonu belirir.
3. **`XSS` Güvenlik Testi:** **"XSS güvenlik testi"** butonunu gönder; `<img onerror>` ve `<script>` etiketlerinin çalışmadığını, `javascript:` linkinin `[Engellenen bağlantı]` olarak engellendiğini ve güvenli `https://` OWASP linkinin çalıştığını doğrula.
4. **`Zod` 400 Testi:** **"Zod 400 testi: a"** butonunu gönder; sunucu `400` hatası döner, `role="alert"` uyarısı görünür ve yazdığın taslak korunur.

## Önemli Dosyalar

- `AGENTS.md` ve `.agents/skills/frontend-ai-engineering/` — Her zaman aktif proje kuralları, `SKILL.md` ve `eval-checklist.md`.
- `src/app/api/assistant/route.ts` — Hız sınırlamalı, `Zod` doğrulamalı ve `AbortSignal` duyarlı `SSE` sunucu endpoint'i.
- `src/lib/assistant-schema.ts` — İstek ve `SSE` olayları (`meta`, `delta`, `done`) için `Zod` şemaları ve mesaj tipleri.
- `src/lib/mock-stream-reply.ts` — Sunucu taraflı mock Markdown ve kontrollü `XSS` test yanıt üreticisi.
- `src/lib/sse-client.ts` — Tarayıcı `ReadableStream` `SSE` okuyucu ve `Zod` doğrulayıcı.
- `src/components/SafeMarkdown.tsx` — `rehype-raw` kapalı, `http:/https:` protokol filtreli ve yarım kod bloğuna dayanıklı Markdown bileşeni.
- `src/components/ChatMessageItem.tsx` — `React.memo` ile sarılmış sohbet mesajı bileşeni.
- `src/components/AssistantChatPanel.tsx` — `AbortController`, akıllı auto-scroll ve durum yönetimini içeren sohbet paneli.
