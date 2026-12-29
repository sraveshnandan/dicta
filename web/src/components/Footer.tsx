'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Copy, ArrowUpRight } from 'lucide-react';
import { DictaMark } from './Navbar';

export default function Footer() {
  const [copied, setCopied] = useState(false);

  const handleCopyMcp = async () => {
    try {
      await navigator.clipboard.writeText('npx -y dicta mcp');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore clipboard error */
    }
  };

  return (
    <footer className="ob-footer">
      <div className="ob-footer-inner">
        <div className="ob-footer-grid">
          <div className="ob-footer-brand">
            <Link href="/" className="brand">
              <DictaMark size={22} />
              <span className="brand-name">Dicta</span>
            </Link>
            <p className="ob-footer-tagline">
              Lightweight cross-platform voice dictation, AI cleanup, and local MCP context for every app you write in.
            </p>
            <div className="ob-footer-badges">
              <span className="ob-footer-status">
                <span className="ob-footer-dot" />
                v1.4.0 · MIT Open Source
              </span>
              <button
                type="button"
                onClick={handleCopyMcp}
                className="ob-footer-cmd"
                title="Copy Dicta MCP command"
              >
                <span>$ npx -y dicta mcp</span>
                {copied ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          </div>

          <div className="ob-footer-col">
            <div className="ob-footer-col-title">PRODUCT</div>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/#features">Features</Link>
            <Link href="/#workflow">Workflow</Link>
            <Link href="/#download">Downloads</Link>
            <Link href="/#faq">FAQ</Link>
          </div>

          <div className="ob-footer-col">
            <div className="ob-footer-col-title">PLATFORMS</div>
            <a href="https://github.com/sraveshnandan/dicta/releases/latest" target="_blank" rel="noreferrer">
              macOS (.dmg)
            </a>
            <a href="https://github.com/sraveshnandan/dicta/releases/latest" target="_blank" rel="noreferrer">
              Windows (.exe)
            </a>
            <a href="https://github.com/sraveshnandan/dicta/releases/latest" target="_blank" rel="noreferrer">
              Linux (AppImage / .deb)
            </a>
            <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">
              Groq Console <ArrowUpRight size={12} />
            </a>
          </div>

          <div className="ob-footer-col">
            <div className="ob-footer-col-title">DOCUMENTATION</div>
            <Link href="/docs">Introduction</Link>
            <Link href="/docs/architecture">Architecture</Link>
            <Link href="/docs/mcp-and-cli">MCP Server &amp; CLI</Link>
            <Link href="/changelog">Changelog</Link>
          </div>

          <div className="ob-footer-col">
            <div className="ob-footer-col-title">LEGAL &amp; CODE</div>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms of Use</Link>
            <a href="https://github.com/sraveshnandan/dicta/blob/main/LICENSE" target="_blank" rel="noreferrer">
              MIT License <ArrowUpRight size={12} />
            </a>
            <a href="https://github.com/sraveshnandan/dicta" target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight size={12} />
            </a>
          </div>
        </div>

        <div className="ob-footer-bottom">
          <span>© {new Date().getFullYear()} Dicta. Built by <a href="https://github.com/sraveshnandan" target="_blank" rel="noreferrer">Sarvesh Nandan</a> under the MIT License.</span>
          <div className="ob-footer-meta">
            <span>Hold Ctrl + Space to dictate</span>
            <span aria-hidden="true">·</span>
            <Link href="/docs">Docs</Link>
            <span aria-hidden="true">·</span>
            <Link href="/changelog">v1.4.0</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
