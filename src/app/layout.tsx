import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Akıllı Ürün Arama ve Karşılaştırma Asistanı — Adım 2',
  description:
    'Canlı SSE streaming, AbortController, akıllı auto-scroll, React.memo ve güvenli Markdown (XSS korumalı) AI asistan arayüzü (Proje 1 · Adım 2).',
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
