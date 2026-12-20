import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="site-footer container">
      <span>
        dicta <span style={{ color: 'var(--accent)' }}>*</span> — Speak messy. Paste polished.
      </span>
      <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap' }} className="eyebrow">
        <Link href="/docs" style={{ color: 'inherit', textDecoration: 'none' }}>Docs</Link>
        <Link href="/changelog" style={{ color: 'inherit', textDecoration: 'none' }}>Changelog</Link>
        <Link href="/privacy" style={{ color: 'inherit', textDecoration: 'none' }}>Privacy</Link>
        <Link href="/terms" style={{ color: 'inherit', textDecoration: 'none' }}>Terms</Link>
        <a href="https://github.com/sraveshnandan/dicta" target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'none' }}>GitHub ↗</a>
      </div>
    </footer>
  );
}
