import Link from 'next/link';
import { DictaMark } from './Navbar';

export default function Footer() {
  return (
    <footer className="site-footer-wrap">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <Link href="/" className="brand">
              <DictaMark size={20} />
              <span className="brand-name">Dicta</span>
            </Link>
            <p className="footer-tagline">
              Voice dictation and AI cleanup for every app you write in.
            </p>
          </div>

          <div className="footer-col">
            <div className="footer-col-title">Product</div>
            <Link href="/#features">Features</Link>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/#download">Downloads</Link>
            <Link href="/#faq">FAQ</Link>
          </div>

          <div className="footer-col">
            <div className="footer-col-title">Platform</div>
            <a href="https://github.com/sraveshnandan/dicta/releases" target="_blank" rel="noreferrer">Linux (AppImage / .deb)</a>
            <a href="https://github.com/sraveshnandan/dicta/releases" target="_blank" rel="noreferrer">Windows (.exe)</a>
            <a href="https://github.com/sraveshnandan/dicta/releases" target="_blank" rel="noreferrer">macOS (.dmg)</a>
            <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">Groq Console ↗</a>
          </div>

          <div className="footer-col">
            <div className="footer-col-title">Resources</div>
            <Link href="/docs">Documentation</Link>
            <Link href="/changelog">Changelog</Link>
            <a href="https://github.com/sraveshnandan/dicta" target="_blank" rel="noreferrer">GitHub ↗</a>
          </div>

          <div className="footer-col">
            <div className="footer-col-title">Legal</div>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms of Use</Link>
            <a href="https://github.com/sraveshnandan/dicta/blob/main/LICENSE" target="_blank" rel="noreferrer">MIT License ↗</a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Dicta. Open source under MIT.</span>
          <div className="footer-socials">
            <a href="https://github.com/sraveshnandan/dicta" target="_blank" rel="noreferrer">GitHub</a>
            <Link href="/docs">Docs</Link>
            <Link href="/changelog">v1.3.4</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
