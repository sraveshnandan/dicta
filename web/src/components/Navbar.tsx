'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sun, Moon, Menu, X } from 'lucide-react';

export function DictaMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#181818" />
      <rect x="1" y="1" width="62" height="62" rx="14" fill="none" stroke="#2E2E2C" strokeWidth="1.5" />
      <rect x="17" y="26" width="4" height="12" rx="2" fill="#FAF9F6" />
      <rect x="25" y="19" width="4" height="26" rx="2" fill="#FAF9F6" />
      <rect x="33" y="23" width="4" height="18" rx="2" fill="#FAF9F6" />
      <circle cx="45" cy="22" r="4.2" fill="var(--accent, #FF5A3D)" />
      <rect x="43" y="30" width="4" height="12" rx="2" fill="#8A8983" />
    </svg>
  );
}

export default function Navbar({ active = '' }: { active?: string }) {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      const cur = (document.documentElement.getAttribute('data-theme') as 'light' | 'dark') || 'dark';
      setTheme(cur);
    };
    sync();
    window.addEventListener('dicta-theme-change', sync);
    return () => window.removeEventListener('dicta-theme-change', sync);
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('dicta_theme', next);
    document.documentElement.setAttribute('data-theme', next);
    window.dispatchEvent(new Event('dicta-theme-change'));
  }

  return (
    <header className="nav-wrap">
      <nav className="navbar">
        <Link href="/" className="brand">
          <DictaMark size={22} />
          <span className="brand-name">Dicta</span>
        </Link>

        <div className="nav-links">
          <Link href="/#features">Features</Link>
          <Link href="/#how-it-works">How it works</Link>
          <Link href="/#faq">FAQ</Link>
          <Link href="/docs" className={active === 'docs' ? 'nav-active' : undefined}>Docs</Link>
          <Link href="/changelog" className={active === 'changelog' ? 'nav-active' : undefined}>Changelog</Link>
        </div>

        <div className="nav-actions">
          <button
            type="button"
            onClick={toggleTheme}
            className="theme-btn"
            aria-label="Toggle theme"
            title="Toggle light/dark mode"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <a
            href="https://github.com/sraveshnandan/dicta"
            target="_blank"
            rel="noreferrer"
            className="nav-ghost-link"
          >
            GitHub
          </a>
          <Link href="/#download" className="btn-nav-primary">Get Dicta</Link>
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="menu-btn"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="mobile-menu">
          <Link href="/#features" onClick={() => setMenuOpen(false)}>Features</Link>
          <Link href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</Link>
          <Link href="/#faq" onClick={() => setMenuOpen(false)}>FAQ</Link>
          <Link href="/docs" onClick={() => setMenuOpen(false)}>Docs</Link>
          <Link href="/changelog" onClick={() => setMenuOpen(false)}>Changelog</Link>
          <Link href="/privacy" onClick={() => setMenuOpen(false)}>Privacy</Link>
          <Link href="/terms" onClick={() => setMenuOpen(false)}>Terms</Link>
          <Link href="/#download" onClick={() => setMenuOpen(false)}>Get Dicta</Link>
        </div>
      )}
    </header>
  );
}
