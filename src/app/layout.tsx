import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Akıllı Ürün Arama ve Karşılaştırma Asistanı — Adım 3',
  description:
    'Tool Calling (applyCatalogFilters), Zod doğrulamalı Generative UI (CompareCard), güvenli fallback ve canlı SSE streaming arayüzü (Proje 1 · Adım 3).',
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
