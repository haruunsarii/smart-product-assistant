import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Akıllı Ürün Arama ve Karşılaştırma Asistanı — Adım 1',
  description:
    'Güvenli /api/assistant sunucu proxy’si, Zod şema doğrulaması ve temiz UI bağlamı ile çalışan ürün kataloğu (Proje 1 · Adım 1).',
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
