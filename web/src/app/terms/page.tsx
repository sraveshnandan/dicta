import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';
import { legalSource } from '@/lib/source';

export const metadata: Metadata = {
  title: 'Terms of Service | Dicta',
  description:
    'MIT open-source licensing, Bring Your Own Key (BYOK) responsibilities, local model terms, AI output review, and disclaimers for Dicta.',
};

export default function TermsPage() {
  const page = legalSource.getPage(['terms']);
  if (!page) notFound();
  const MDX = page.data.body;

  return (
    <div className="page-root ob-page">
      <Navbar />
      <main className="ob-md-shell">
        <article className="ob-md-article">
          <div className="ob-eyebrow">LEGAL &amp; LICENSING</div>
          <h1>{page.data.title}</h1>
          {page.data.description && <p className="ob-md-lead">{page.data.description}</p>}
          <MDX components={defaultMdxComponents} />
        </article>
      </main>
      <Footer />
    </div>
  );
}
