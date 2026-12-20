'use client';
import { useEffect, useState } from 'react';
import { Palette, Moon, Sun, Check } from 'lucide-react';

const ACCENTS = [
  { id: 'ember', name: 'Ember', desc: 'Warm orange', swatch: '#FF5A3D' },
  { id: 'rose', name: 'Rose', desc: 'Pink coral', swatch: '#F43F5E' },
  { id: 'sky', name: 'Sky', desc: 'Clear blue', swatch: '#38BDF8' },
  { id: 'jade', name: 'Jade', desc: 'Fresh green', swatch: '#10B981' },
  { id: 'graphite', name: 'Graphite', desc: 'Neutral on all', swatch: '#71717A' },
] as const;

export default function ThemeControls() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [accent, setAccent] = useState<string>('ember');

  useEffect(() => {
    const sync = () => {
      const t = (document.documentElement.getAttribute('data-theme') as 'dark' | 'light') || 'dark';
      const a = document.documentElement.getAttribute('data-accent') || 'ember';
      setTheme(t);
      setAccent(a);
    };
    sync();
    window.addEventListener('dicta-theme-change', sync);
    return () => window.removeEventListener('dicta-theme-change', sync);
  }, []);

  const applyTheme = (nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('dicta_theme', nextTheme);
    window.dispatchEvent(new Event('dicta-theme-change'));
  };

  const applyAccent = (nextAccent: string) => {
    setAccent(nextAccent);
    document.documentElement.setAttribute('data-accent', nextAccent);
    localStorage.setItem('dicta_accent', nextAccent);
    window.dispatchEvent(new Event('dicta-theme-change'));
  };

  return (
    <div className="theme-float-wrap">
      {open && (
        <div className="theme-popover" role="dialog" aria-label="Appearance settings">
          <div className="theme-pop-head">
            <span>Accent color</span>
            <button
              type="button"
              className="theme-mode-pill"
              onClick={() => applyTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Toggle light or dark mode"
            >
              {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
          <div className="theme-swatch-list">
            {ACCENTS.map((item) => {
              const active = accent === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`theme-swatch-item ${active ? 'active' : ''}`}
                  onClick={() => applyAccent(item.id)}
                >
                  <span className="swatch-dot" style={{ background: item.swatch }}>
                    {active && <Check size={10} color="#fff" strokeWidth={3} />}
                  </span>
                  <span className="swatch-meta">
                    <span className="swatch-name">{item.name}</span>
                    <span className="swatch-desc">{item.desc}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <button
        type="button"
        className="theme-float-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label="Customize theme and accent"
        title="Theme & Accent"
      >
        <Palette size={16} />
      </button>
    </div>
  );
}
