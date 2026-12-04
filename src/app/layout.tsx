import type { Metadata, Viewport } from 'next';
import { Inter, Cinzel, Caveat } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const cinzel = Cinzel({
  subsets: ['latin'],
  variable: '--font-cinzel',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  variable: '--font-caveat',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ANANSI — Teia de Crônicas | RPG Assíncrono',
  description:
    'ANANSI — Teia de Crônicas: ligue os pontos das histórias com pistas, NPCs, segredos e turnos em uma teia investigativa assíncrona.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icons/icon-192.png',
    shortcut: '/icons/icon-192.png',
    apple: '/icons/icon-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ANANSI — Teia de Crônicas',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#1C1A17',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${cinzel.variable} ${caveat.variable}`}>
      <body className="bg-obsidian-950 text-parchment-200 min-h-screen overflow-x-hidden antialiased selection:bg-gold-500 selection:text-obsidian-950">
        {children}
      </body>
    </html>
  );
}
