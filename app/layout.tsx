import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'سوق باب اليمن الإلكتروني',
  description: 'منصة تسوق متعددة البائعين',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-gray-100 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
