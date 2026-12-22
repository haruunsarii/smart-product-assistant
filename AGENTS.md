# AGENTS.md — Front-End + Yapay Zeka Proje Kuralları

Bu kurallar, bu depoda çalışan tüm AI kodlama ajanları ve geliştiriciler için her zaman geçerlidir. Ayrıntılı uygulama ve doğrulama adımları için `.agents/skills/frontend-ai-engineering/SKILL.md` dosyasına başvur.

## 1. Güvenlik ve Gizlilik (Asla İhlal Etme)

- **API Anahtarı Gizliliği:** AI API anahtarlarını ve gizli token'ları asla istemci koduna (`NEXT_PUBLIC_*`, `VITE_*` veya client bundle içine) koyma. Tüm model çağrıları bir sunucu/proxy katmanı (BFF / API Route) üzerinden geçmelidir.
- **XSS ve Güvenli Çıktı Render Etme:** Model çıktısını ham HTML veya `dangerouslySetInnerHTML` ile doğrudan DOM'a basma. Ham HTML'i kapatan güvenli bir Markdown bileşeni kullan; HTML render etmek zorunluysa `DOMPurify` ile temizle. Link protokollerini yalnızca `https://` ve `http://` ile sınırla (`javascript:` gibi protokolleri engelle).
- **Prompt Injection ve Yetkilendirme:** Sistem talimatlarını kullanıcı girdisinden ayrı mesaj rollerinde (`system` vs `user`) tut. Araç çağrılarında (tool calling) yetkilendirme ve veri doğrulamasını modele değil sunucuya yaptır. Silme, ödeme veya veri değiştirme gibi kritik işlemlerde arayüzde açık kullanıcı onayı (human-in-the-loop) al.
- **Minimal Bağlam ve Gizlilik:** Ham sayfa DOM'u, tüm global store nesnesi veya gereksiz kişisel veriyi (PII) prompt içine gömme. Yalnızca aktif rota, seçili filtre veya ilgili kayıt ID'si gibi küçük, temiz ve tipli bir JSON bağlamı gönder.

## 2. Streaming ve Performans

- **Akışlı Yanıt ve İptal:** Uzun AI yanıtlarında `SSE` / `ReadableStream` ile akış kullan (`TTFT` öncelikli). Her akış isteğinde `AbortController` bağlı çalışan bir "Durdur" kontrolü bulundur.
- **Render Optimizasyonu:** Tamamlanmış eski mesaj bileşenlerini memoize et (`React.memo`) ve akış sırasında yalnızca aktif son mesajı güncelle. Çok hızlı token akışında gereksiz tüm-sayfa re-render üretme.
- **Yarım Parça Güvenliği:** Akış sırasında gelen kapanmamış Markdown işaretleri veya yarım `JSON` parçalarının arayüzü çökertmesini engelle; ham `JSON.parse()` yerine akış uyumlu (partial) ayrıştırma veya tamamlanınca parse kullan.
- **Akıllı Auto-Scroll:** Yanıt akarken kullanıcı zaten en alttaysa otomatik aşağı kaydır. Kullanıcı yukarı kaydırıp eski mesajı okuyorsa zorla aşağı çekmeyi durdur ve küçük bir "En alta in" butonu göster.

## 3. Structured Outputs, RAG ve Guardrails

- **Şema Doğrulaması (`Zod`):** Kart, tablo veya grafik gibi UI bileşenlerine bağlanan her model çıktısını düşük `temperature` (`0.0–0.2`) ile üret ve çalışma zamanında `Zod` (veya eşdeğer JSON Schema) ile doğrula. Doğrulama başarısız olursa uygulamayı kırmadan güvenli bir fallback arayüzü göster.
- **RAG ve Halüsinasyon Önleme:** Dış doküman/veritabanına dayalı yanıtlarda tıklanabilir kaynak/alıntı (citation) göster. Kaynakta bulunmayan bilgilerde modelin uydurmasını engelle ve belirsizliği açıkça belirt.

## 4. AI UX, Erişilebilirlik (`WCAG`) ve Maliyet

- **Eksiksiz Durum Yönetimi:** Her AI etkileşiminde tüm durumları açıkça ele al:
  - `idle`: İlk kullanım için örnek prompt önerileri (boş durum)
  - `submitted`: Optimistic kullanıcı mesajı ve skeleton yükleyici
  - `streaming`: Canlı akış ve "Durdur" butonu
  - `ready`: Kaynaklar, "Yeniden Üret" ve kopyala/geri bildirim (`👍 / 👎`)
  - `error`: Zaman aşımı veya rate limit için anlaşılır mesaj, kullanıcı taslağını koruma ve "Tekrar Dene"
- **Erişilebilirlik ve Tip Güvenliği:** Akışlı yanıt alanında `aria-live="polite"`, tüm etkileşimli kontrollerde klavye odağı ve yeterli renk kontrastı sağla. Strict TypeScript kullan; `any` veya güvensiz tip zorlamalarına izin verme.
- **Maliyet ve Kötüye Kullanım Koruması:** Metin/dosya girdilerine boyut ve karakter limiti koy, yanıt sürerken çift tıklama/spam gönderimi engelle, sunucuda rate limit uygula. Basit işler için küçük/hızlı model, karmaşık işler için güçlü model seç (model routing) ve tekrar eden sorgularda caching kullan.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
