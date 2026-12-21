'use client';
import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';

interface GitHubStarButtonProps {
  variant?: 'nav' | 'hero';
  label?: string;
}

export default function GitHubStarButton({
  variant = 'hero',
  label = 'Star on GitHub',
}: GitHubStarButtonProps) {
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem('dicta_gh_stars');
      if (cached !== null) {
        const parsed = Number(cached);
        if (!Number.isNaN(parsed)) {
          setStars(parsed);
          return;
        }
      }
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch('https://api.github.com/repos/sraveshnandan/dicta')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || typeof data.stargazers_count !== 'number') return;
        setStars(data.stargazers_count);
        try {
          sessionStorage.setItem('dicta_gh_stars', String(data.stargazers_count));
        } catch {
          // ignore
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (variant === 'nav') {
    return (
      <a
        href="https://github.com/sraveshnandan/dicta"
        target="_blank"
        rel="noreferrer"
        className="nav-star-pill"
        title="Star Dicta on GitHub"
      >
        <Star size={13} className="gh-star-ic" />
        <span>Star</span>
        {stars !== null && <span className="gh-star-count">{stars}</span>}
      </a>
    );
  }

  return (
    <a
      href="https://github.com/sraveshnandan/dicta"
      target="_blank"
      rel="noreferrer"
      className="btn-hero-ghost btn-gh-star"
    >
      <Star size={14} className="gh-star-ic" />
      <span>{label}</span>
      {stars !== null && <span className="gh-star-badge">{stars}</span>}
    </a>
  );
}
