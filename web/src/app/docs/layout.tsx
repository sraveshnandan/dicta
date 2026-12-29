import type { ReactNode } from 'react';
import { RootProvider } from 'fumadocs-ui/provider';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { source } from '@/lib/source';
import { DictaMark } from '@/components/Navbar';
import './docs.css';

export default function DocsRootLayout({ children }: { children: ReactNode }) {
  return (
    <RootProvider
      theme={{
        enabled: true,
        defaultTheme: 'dark',
        forcedTheme: 'dark',
        enableSystem: false,
      }}
      search={{
        enabled: false,
      }}
    >
      <DocsLayout
        tree={source.pageTree}
        themeSwitch={{ enabled: false }}
        nav={{
          title: (
            <span className="flex items-center gap-2 font-semibold tracking-tight">
              <DictaMark size={20} />
              Dicta Docs
            </span>
          ),
          url: '/',
        }}
        links={[
          { text: 'Home', url: '/' },
          { text: 'Changelog', url: '/changelog' },
          { text: 'GitHub', url: 'https://github.com/sraveshnandan/dicta', external: true },
        ]}
      >
        {children}
      </DocsLayout>
    </RootProvider>
  );
}
