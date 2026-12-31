import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], display: 'swap', variable: '--font-mono' });

const SITE_URL = 'https://dicta-orpin.vercel.app';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0e0e0f',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Dicta — Voice moves faster than typing, everywhere you write.',
    template: '%s — Dicta',
  },
  description:
    'Lightweight cross-platform voice dictation & AI cleanup for Linux, Windows, and macOS powered by Groq Whisper and local whisper.cpp. Speak naturally, paste polished text anywhere.',
  keywords: [
    'voice dictation',
    'speech to text',
    'Groq Whisper',
    'whisper.cpp',
    'AI dictation',
    'Prompt Architect',
    'MCP server',
    'Hyprland dictation',
    'Linux voice typing',
    'open source Wispr Flow alternative',
  ],
  authors: [{ name: 'Sravesh Nandan', url: 'https://github.com/sraveshnandan' }],
  creator: 'Sravesh Nandan',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'Dicta',
    title: 'Dicta — Voice moves faster than typing, everywhere you write.',
    description:
      'Sub-400ms Groq Whisper, local offline whisper.cpp, Prompt Architect, and stdio MCP in one persistent workspace. Free and MIT open source.',
    images: [
      {
        url: '/screenshots/app-home-dark.png',
        width: 1280,
        height: 800,
        alt: 'Dicta desktop voice dictation workspace',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Dicta — Voice moves faster than typing, everywhere you write.',
    description:
      'Sub-400ms Groq Whisper, local offline whisper.cpp, Prompt Architect, and stdio MCP for Linux, Windows, and macOS.',
    images: ['/screenshots/app-home-dark.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} ${mono.variable} dark`} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://api.github.com" />
        <link rel="dns-prefetch" href="https://api.github.com" />
      </head>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{document.documentElement.setAttribute('data-theme','dark');var a=localStorage.getItem('dicta_accent')||'ember';document.documentElement.setAttribute('data-accent',a);}catch(e){}})();`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
