import React, { useEffect, useState } from 'react';
import './LifeOsLogoReveal.css';

export interface LifeOsLogoRevealProps {
  /** 'full' (~3.7s) for first-time landing; 'returning' (~1.4s) for auto-redirecting users */
  mode?: 'full' | 'returning';
  /** Called once the full logo + tagline reveal completes */
  onComplete?: () => void;
  className?: string;
}

const WORDMARK_LETTERS = ['L', 'I', 'F', 'E', ' ', 'O', 'S'];

const AMBIENT_PARTICLES = [
  { left: '12%', top: '28%', delay: '0.1s', peach: false },
  { left: '84%', top: '22%', delay: '0.7s', peach: true },
  { left: '24%', top: '72%', delay: '1.2s', peach: false },
  { left: '76%', top: '68%', delay: '0.4s', peach: false },
  { left: '48%', top: '12%', delay: '1.5s', peach: true },
  { left: '62%', top: '82%', delay: '0.9s', peach: false },
];

export default function LifeOsLogoReveal({
  mode = 'full',
  onComplete,
  className = '',
}: LifeOsLogoRevealProps) {
  const isReturning = mode === 'returning';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [phase, setPhase] = useState<'forming' | 'shining' | 'wordmark' | 'tagline' | 'settled'>(
    prefersReducedMotion ? 'settled' : 'forming'
  );

  useEffect(() => {
    if (prefersReducedMotion) {
      const t = window.setTimeout(() => onComplete?.(), isReturning ? 260 : 120);
      return () => window.clearTimeout(t);
    }

    const timings = isReturning
      ? { shine: 780, wordmark: 920, tagline: 1100, complete: 1450 }
      : { shine: 2150, wordmark: 2550, tagline: 3100, complete: 3750 };

    const t1 = window.setTimeout(() => setPhase('shining'), timings.shine);
    const t2 = window.setTimeout(() => setPhase('wordmark'), timings.wordmark);
    const t3 = window.setTimeout(() => setPhase('tagline'), timings.tagline);
    const t4 = window.setTimeout(() => {
      setPhase('settled');
      onComplete?.();
    }, timings.complete);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [isReturning, prefersReducedMotion, onComplete]);

  const isShining = phase === 'shining';
  const isWordmark =
    phase === 'wordmark' || phase === 'tagline' || phase === 'settled';
  const isTagline = phase === 'tagline' || phase === 'settled';
  const isSettled = phase === 'settled';

  return (
    <div
      className={[
        'lifeos-logo-reveal',
        isReturning ? 'is-returning' : '',
        isShining ? 'is-shining' : '',
        isWordmark ? 'is-wordmark' : '',
        isTagline ? 'is-tagline' : '',
        isSettled ? 'is-settled' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label="LIFE OS — Your Life. One Operating System."
    >
      {/* Scene 1: Midnight Aurora Atmosphere */}
      <div className="lifeos-logo-aura" aria-hidden="true" />
      <div className="lifeos-logo-particles" aria-hidden="true">
        {AMBIENT_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className={`lifeos-particle ${p.peach ? 'lifeos-particle--peach' : ''}`}
            style={{
              left: p.left,
              top: p.top,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Scene 2 & 3: Stylized L + O + S Vector Symbol with Interlocking Gaps & Shine Sweep */}
      <div className="lifeos-symbol-wrap">
        <svg
          className="lifeos-symbol-svg"
          viewBox="0 0 276 140"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="LIFE OS LOS emblem"
        >
          <defs>
            {/* Mask that carves clean interlocking gaps where L->S ribbon crosses O */}
            <mask id="lifeos-o-interlock-mask">
              <rect x="0" y="0" width="276" height="140" fill="white" />
              <path
                d="M 42 26 L 42 86 Q 42 114 70 114 L 122 114 Q 146 114 160 92 L 192 42 Q 205 22 228 34"
                stroke="black"
                strokeWidth="31"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </mask>

            {/* Mask for lower S loop so it tucks cleanly under the diagonal spine */}
            <mask id="lifeos-s-lower-mask">
              <rect x="0" y="0" width="276" height="140" fill="white" />
              <path
                d="M 122 114 Q 146 114 160 92 L 192 42"
                stroke="black"
                strokeWidth="30"
                strokeLinecap="round"
                fill="none"
              />
            </mask>

            {/* Diagonal luminous shine gradient */}
            <linearGradient id="lifeos-shine-grad" x1="0%" y1="0%" x2="100%" y2="25%">
              <stop offset="0%" stopColor="rgba(255,255,255,0)" />
              <stop offset="40%" stopColor="rgba(66,220,192,0.45)" />
              <stop offset="52%" stopColor="rgba(255,255,255,0.95)" />
              <stop offset="65%" stopColor="rgba(255,173,130,0.35)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>

            {/* Clip shine to the exact LOS silhouette */}
            <clipPath id="lifeos-symbol-clip">
              <circle cx="124" cy="66" r="36" strokeWidth="22" />
            </clipPath>
          </defs>

          {/* Center O ring (interlocked behind L->S ribbon) */}
          <g mask="url(#lifeos-o-interlock-mask)">
            <circle
              className="lifeos-path-o"
              cx="124"
              cy="66"
              r="36"
              stroke="#F1F3EF"
              strokeWidth="22"
              strokeLinecap="round"
            />
          </g>

          {/* Lower S curve tucking under diagonal spine */}
          <g mask="url(#lifeos-s-lower-mask)">
            <path
              className="lifeos-path-s-lower"
              d="M 183 68 C 207 69 227 81 224 98 C 221 114 198 122 174 113"
              stroke="#F1F3EF"
              strokeWidth="22"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* Primary L flowing continuously up-right into S */}
          <path
            className="lifeos-path-l-to-s"
            d="M 42 26 L 42 86 Q 42 114 70 114 L 122 114 Q 146 114 160 92 L 192 42 Q 205 22 228 34"
            stroke="#F1F3EF"
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Scene 3: Light Sweep Overlay */}
          <g style={{ mixBlendMode: 'screen' }} opacity={isShining ? 0.85 : 0}>
            <rect
              className="lifeos-shine-rect"
              x="-60"
              y="-10"
              width="120"
              height="160"
              transform="skewX(-22)"
              fill="url(#lifeos-shine-grad)"
            />
          </g>
        </svg>
      </div>

      {/* Scene 4: LIFE OS Wordmark */}
      <div className="lifeos-wordmark" aria-hidden="true">
        {WORDMARK_LETTERS.map((char, idx) =>
          char === ' ' ? (
            <span key={idx} className="lifeos-wordmark-space" />
          ) : (
            <span
              key={idx}
              className="lifeos-wordmark-char"
              style={{
                transitionDelay: isReturning ? `${idx * 25}ms` : `${idx * 55}ms`,
              }}
            >
              {char}
            </span>
          )
        )}
      </div>

      {/* Scene 5: Tagline */}
      <p className="lifeos-tagline">YOUR LIFE. ONE OPERATING SYSTEM.</p>
    </div>
  );
}
