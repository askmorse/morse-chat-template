import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono, Literata } from 'next/font/google';
import './globals.css';

// Fonts are downloaded at build time and served from this app: the browser
// never calls a font host.
const sans = Geist({ subsets: ['latin'], variable: '--font-sans' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' });
const serif = Literata({ subsets: ['latin'], weight: ['400'], variable: '--font-serif' });

export const metadata: Metadata = {
  title: 'Morse Chat',
  description: 'Private, uncensored chat on the Morse API.',
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#16181C', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
