import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Akıllı Ürün Arama ve Karşılaştırma Asistanı — Adım 4',
  description:
    'Üretim kalitesi: Tool Calling, Generative UI, 👍/👎 geri bildirim telemetrisi, timeout/503 hata kurtarma ve 15 senaryoluk Eval suite (Proje 1 · Final).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
