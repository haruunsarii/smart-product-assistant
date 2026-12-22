---
name: frontend-ai-engineering
description: >-
  Use this skill when building, reviewing, or refactoring AI-powered front-end
  features in React, Next.js, Vite, or TypeScript — including streaming chat
  (SSE), Generative UI, Zod structured outputs, tool calling or agents, RAG
  citations, multimodal uploads, AI UX state handling, prompt injection and XSS
  security, evals, cost/model routing, MCP integration, or on-device WebGPU AI.
---

# Front-End AI Engineering

Yapay zeka özellikli web ve front-end arayüzlerini güvenli, hızlı, erişilebilir ve üretim kalitesinde geliştirmek veya incelemek için aşağıdaki adımları sırayla uygula.

## 1. Mimari ve Güvenlik Kurulumu

1. **Sunucu Proxy (BFF):** İstemciden model sağlayıcısına doğrudan çağrı yapma. İstekleri bir sunucu route'u (`/api/...`) üzerinden yönlendir; gizli API anahtarlarını yalnızca sunucu ortam değişkenlerinde tut.
2. **Hız ve Girdi Sınırları:** Endpoint üzerinde rate limit, kullanıcı girdisi için maksimum karakter sınırı ve dosya yüklemeleri için MIME tipi/boyut doğrulaması ekle.
3. **Model Routing ve Caching:** Basit sınıflandırma, başlık üretimi veya kısa özetleme için küçük/hızlı ve düşük maliyetli model; karmaşık muhakeme veya çok adımlı planlama için güçlü model seç. Sabit uzun sistem kuralları için prompt caching, tekrar eden sık sorgular için response caching değerlendir.

## 2. Streaming ve AI UX Durum Makinesi

1. **Durumları Açıkça Modelle:** `idle → submitted → streaming → ready | error` geçişlerini yönet:
   - `idle`: Kullanıcının hemen deneyebileceği 2–3 örnek istem göster.
   - `submitted`: Mesajı optimistic olarak ekle ve ilk token gelene kadar skeleton göster.
   - `streaming`: `SSE` / `ReadableStream` ile `TTFT` süresini düşük tut; `AbortController` ile "Durdur" kontrolü bağla.
   - `ready`: Tıklanabilir kaynaklar (citations), "Yeniden Üret", kopyala ve basit `👍 / 👎` geri bildirimi sun.
   - `error`: Ham hata kodunu gizle; kullanıcının yazdığı taslağı koruyup "Tekrar Dene" seçeneği ver.
2. **Performans ve Kaydırma:** Tamamlanmış mesajları `React.memo` ile sabitle ve yalnızca akan son mesajı güncelle. Kullanıcı yukarı kaydırıp geçmişi okuyorsa auto-scroll'u durdur ve "En alta in" butonu göster.
3. **Güvenli Markdown (`XSS`):** Ham HTML'i devre dışı bırakan Markdown bileşeni kullan veya `DOMPurify` ile temizle. Linklerde yalnızca `https://` ve `http://` protokollerine izin ver. Yarım kalan Markdown bloklarının kırılmadığından emin ol.
4. **Erişilebilirlik (`WCAG`):** Akış alanına `aria-live="polite"` ekle; tüm buton ve dosya seçicileri klavye ile kullanılabilir (`Tab` / `Enter` / `Esc`) ve yeterli kontrastta tut.

## 3. Structured Outputs (`Zod`), Generative UI ve Tool Calling

1. **Düşük Temperature + Runtime Şema:** Bileşene (kart, tablo, grafik) bağlanan çıktılarda düşük `temperature` (`0.0–0.2`) ayarla ve cevabı `Zod` (veya JSON Schema) ile parse et. Parse hatası durumunda güvenli fallback kartı göster; ham `JSON.parse()` ile akış ortasında uygulama çökertme.
2. **Generative UI Sınırı:** Model keyfi HTML/CSS üretmesin; yalnızca bileşen kimliği ve doğrulanmış prop'lar döndürsün. Render, stil ve erişilebilirlik kontrolü kendi tasarım sistemi bileşenlerinde kalsın.
3. **Tool Calling Güvenliği:** Araç argümanlarını sunucuda doğrula ve yetkilendirme kontrolünü her zaman backend'de yap. Silme, ödeme veya veri değiştirme gibi geri alınamaz aksiyonlarda kullanıcıdan açık onay al.
4. **Temiz UI Context:** Prompt içine tüm DOM'u veya dev global store'u ekleme. Yalnızca `{ route, activeFilters, selectedIds }` benzeri minimal ve tipli JSON bağlamı gönder.

## 4. Multimodal, RAG, SDK ve Tarayıcı İçi AI

1. **Multimodal Yükleme:** Görsel/ses/doküman için sürükle-bırak yanında klavye erişilebilir buton sun. Önizleme kartı, yükleme/işleme ilerlemesi ve kaldırma (remove) aksiyonu ekle.
2. **RAG ve Guardrails:** Çekilen doküman parçalarını yanıtla eşleştirip tıklanabilir `[1]` kaynak rozetleri göster. Kaynakta bilgi yoksa uydurma yerine bunu açıkça söylet ve doküman içindeki gizli talimatları (indirect prompt injection) güvenilmeyen veri olarak ele al.
3. **Ekosistem Tercihi:** Akış/tool döngüsünü sıfırdan yazmak yerine standart bir AI SDK (ör. Vercel AI SDK veya resmi sağlayıcı SDK'sı) kullan. Dış araç ve veri kaynağı entegrasyonlarında `MCP` (Model Context Protocol) standardını tercih et.
4. **On-Device AI Kararı:** Gizlilik kritik, çevrimdışı veya çok küçük görevlerde (dil tespiti, yerel embedding/arama, basit sınıflandırma) `WebGPU` / `Transformers.js` değerlendir; büyük sohbet ve muhakeme işlerinde sunucu modellerinde kal.

## 5. Evals, Gözlemlenebilirlik ve Doğrulama

1. **Eval ve Metrikler:** Prompt, model veya RAG değişikliği öncesinde ve sonrasında [eval-checklist.md](./references/eval-checklist.md) dosyasındaki test setini ve metrikleri kontrol et.
2. **Otomatik Doğrulama:** Projede ilgili komutlar mevcutsa tip kontrolü, lint ve build çalıştır (ör. `npx tsc --noEmit`, `npm run lint`, `npm run build`).
3. **Hızlı Güvenlik Taraması:** Değiştirilen istemci dosyalarında gizli anahtar sızıntısı ve güvensiz HTML kullanımını kontrol et:
   - `NEXT_PUBLIC_` / `VITE_` ile başlayan AI API anahtarı yok.
   - Sanitize edilmemiş `dangerouslySetInnerHTML` veya kontrolsüz `javascript:` linki yok.
   - Model çağrıları ve tool yetki kontrolleri yalnızca sunucu katmanında çalışıyor.
