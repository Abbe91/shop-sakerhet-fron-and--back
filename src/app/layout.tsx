import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { headers } from 'next/headers';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import UtmCapture from '@/components/UtmCapture';
import { CartProvider } from '@/components/cart/CartProvider';

const inter = Inter({ variable: '--font-inter', subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://shop.sakerhetab.se'),
  title: {
    default: 'Säkerhetab – Måttbeställda fönstergaller i stål',
    template: '%s · Säkerhetab',
  },
  description:
    'Måttbeställda fönstergaller i stål. Konfigurera efter dina mått, godkänn produktionsritning och få leverans i hela Sverige. Erfarenhet sedan 1990.',
  icons: {
    icon: '/android-chrome-192x192.png',
    apple: '/android-chrome-512x512.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const isAdmin = (headers().get('x-pathname') ?? '').startsWith('/admin');
  return (
    <html lang="sv" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col font-sans">
        {isAdmin ? (
          children
        ) : (
          <CartProvider>
            <UtmCapture />
            <Header />
            <main className="flex-1">{children}</main>
            <Footer />
          </CartProvider>
        )}
      </body>
    </html>
  );
}
