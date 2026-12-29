import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import { legalSource } from '@/lib/source';

export const metadata: Metadata = {
  title: 'Privacy Policy | Dicta',
  description:
    'Dicta is local-first, MIT open-source voice dictation software with zero accounts, zero telemetry, and zero middleman servers.',
};

export default function PrivacyPage() {
  const page = legalSource.getPage(['privacy']);
  if (!page) notFound();
  const MDX = page.data.body;

  return (
    <div className="page-root ob-page">
      <Navbar active="privacy" />
      <main className="ob-md-shell">
        <article className="ob-md-article">
          <div className="ob-eyebrow">LEGAL &amp; PRIVACY</div>
          <h1>{page.data.title}</h1>
          {page.data.description && <p className="ob-md-lead">{page.data.description}</p>}
          <MDX components={defaultMdxComponents} />
        </article>
      </main>
      <Footer />
    </div>
  );
}
