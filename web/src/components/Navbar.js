'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function Navbar({ active = '' }) {
  const [theme, setTheme] = useState('light');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    setTheme(cur);
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('dicta_theme', next);
    document.documentElement.setAttribute('data-theme', next);
  }

  return (
    <header className="nav-wrap">
      <nav className="navbar">
        <Link href="/" className="brand">
          <span className="brand-name">dicta</span>
          <span className="brand-star">*</span>
        </Link>

        <div className="nav-links">
          <Link href="/#how-it-works">How it works</Link>
          <Link href="/#features">Features</Link>
          <Link href="/docs" style={active === 'docs' ? { color: 'var(--ink)', fontWeight: 600 } : undefined}>Docs</Link>
          <Link href="/changelog" style={active === 'changelog' ? { color: 'var(--ink)', fontWeight: 600 } : undefined}>Changelog</Link>
          <Link href="/privacy" style={active === 'privacy' ? { color: 'var(--ink)', fontWeight: 600 } : undefined}>Privacy</Link>
          <a href="https://github.com/sraveshnandan/dicta" target="_blank" rel="noreferrer">GitHub ↗</a>
        </div>

        <div className="nav-actions">
          <button onClick={toggleTheme} className="theme-btn" aria-label="Toggle theme" title="Toggle light/dark mode">
            {theme === 'dark' ? '☀' : '☾'}
          </button>
          <Link href="/#download" className="btn primary sm">Get Dicta</Link>
          <button onClick={() => setMenuOpen(!menuOpen)} className="menu-btn" aria-label="Toggle menu">☰</button>
        </div>
      </nav>

      {menuOpen && (
        <div className="mobile-menu">
          <Link href="/#how-it-works" onClick={() => setMenuOpen(false)}>How it works</Link>
          <Link href="/#features" onClick={() => setMenuOpen(false)}>Features</Link>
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
