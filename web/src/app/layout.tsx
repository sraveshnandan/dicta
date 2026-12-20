import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' });

export const metadata: Metadata = {
  title: 'Dicta — Voice moves faster than typing, everywhere you write.',
  description:
    'Lightweight cross-platform voice dictation & AI cleanup for Linux, Windows, and macOS powered by Groq. Speak naturally, paste polished text anywhere.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`} suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('dicta_theme')||'dark';var a=localStorage.getItem('dicta_accent')||'ember';document.documentElement.setAttribute('data-theme',t);document.documentElement.setAttribute('data-accent',a);}catch(e){}})();`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
