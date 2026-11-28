import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  Brain,
  Compass,
  Heart,
  Layers,
  Sparkles,
  Zap,
} from 'lucide-react';
import FluxLines from '../components/FluxLines';
import LifeOsLogoReveal from '../components/LifeOsLogoReveal';
import AuthModal from '../components/AuthModal';
import './LandingPage.css';

interface LandingPageProps {
  /** 'visitor' shows full intro + hero + auth; 'returning' shows concise intro & auto-continues */
  mode?: 'visitor' | 'returning';
  /** Called when returning user finishes concise intro or visitor completes auth */
  onContinueToApp?: () => void;
}

const FOUR_DIMENSIONS = [
  {
    id: 'physical',
    label: 'PHYSICAL',
    title: 'Physical Vitality',
    desc: 'Track workouts, sleep cadence, energy patterns, and daily habits that sustain your body.',
    icon: Activity,
    peach: false,
  },
  {
    id: 'mental',
    label: 'MENTAL',
    title: 'Mental Clarity',
    desc: 'Connect notes, goals, and local RAG intelligence so your knowledge works for you.',
    icon: Brain,
    peach: false,
  },
  {
    id: 'emotional',
    label: 'EMOTIONAL',
    title: 'Emotional Balance',
    desc: 'Evening reviews, mood check-ins, and calm reflection rhythms without notification noise.',
    icon: Heart,
    peach: true,
  },
  {
    id: 'workload',
    label: 'WORKLOAD',
    title: 'Workload Harmony',
    desc: 'Smart 8-factor task prioritization, AI breakdowns, and realistic time-blocking.',
    icon: Layers,
    peach: true,
  },
];

const OS_PILLARS = [
  {
    title: 'Command Center',
    desc: 'Your daily signal — priority tasks, upcoming schedule, and performance pulse in one glance.',
    icon: Compass,
  },
  {
    title: 'Life Management',
    desc: 'Tasks, projects, goals, habits, calendar, and an Obsidian-ready knowledge vault.',
    icon: Zap,
  },
  {
    title: 'Intelligence Center',
    desc: 'AI assistant with local RAG retrieval, causal insights, and predictive workload alerts.',
    icon: Sparkles,
  },
];

export default function LandingPage({
  mode = 'visitor',
  onContinueToApp,
}: LandingPageProps) {
  const isReturning = mode === 'returning';
  const [introDone, setIntroDone] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');

  const handleLogoComplete = useCallback(() => {
    setIntroDone(true);
    if (isReturning) {
      onContinueToApp?.();
    }
  }, [isReturning, onContinueToApp]);

  // Safety fallback in case returning-mode callback is delayed
  useEffect(() => {
    if (!isReturning) return;
    const guard = window.setTimeout(() => {
      onContinueToApp?.();
    }, 2200);
    return () => window.clearTimeout(guard);
  }, [isReturning, onContinueToApp]);

  const openAuth = (targetMode: 'signup' | 'signin') => {
    setAuthMode(targetMode);
    setAuthOpen(true);
  };

  const scrollToOverview = () => {
    const el = document.getElementById('explore-lifeos');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="landing-root">
      {/* Midnight Aurora FluxLines WebGL Background */}
      <div className="landing-bg-fixed">
        <FluxLines
          colors={['#F1F3EF', '#42DCC0', '#FFAD82']}
          speed={0.28}
          glow={0.68}
          turbulence={0.46}
          shimmer={0.38}
          mouseInteraction
          clickSwirl
          introReveal
          transparent
          flowDirection="diagonal"
          vignette
        />
      </div>
      <div className="landing-grain" aria-hidden="true" />

      {/* Minimal Top Bar for unauthenticated visitors */}
      {!isReturning && (
        <header className={`landing-topbar ${introDone ? 'is-visible' : ''}`}>
          <div className="landing-brand-pill">
            <span className="landing-brand-dot" aria-hidden="true" />
            LIFE OS
          </div>
          <div className="landing-topbar-actions">
            <button
              type="button"
              className="landing-signin-link"
              onClick={() => openAuth('signin')}
            >
              Sign In
            </button>
          </div>
        </header>
      )}

      {/* Hero Stage */}
      <main>
        <section className="landing-hero" aria-label="LIFE OS Introduction">
          <LifeOsLogoReveal
            mode={isReturning ? 'returning' : 'full'}
            onComplete={handleLogoComplete}
          />

          {isReturning ? (
            <div className="landing-returning-status" role="status">
              <span>Entering your LIFE OS workspace…</span>
              <button
                type="button"
                className="landing-skip-btn"
                onClick={() => onContinueToApp?.()}
              >
                Skip
              </button>
            </div>
          ) : (
            <div className={`landing-hero-content ${introDone ? 'is-visible' : ''}`}>
              <h1 className="landing-headline">
                Your life,{' '}
                <span className="landing-headline-accent">finally in sync.</span>
              </h1>
              <p className="landing-subheadline">
                One intelligent space to understand yourself, manage your days, and
                find balance across every part of your life.
              </p>

              <div
                className="landing-dimensions-row"
                aria-label="Four life dimensions"
              >
                {FOUR_DIMENSIONS.map((dim) => (
                  <span
                    key={dim.id}
                    className={`landing-dim-pill ${dim.peach ? 'landing-dim-pill--peach' : ''}`}
                  >
                    <span className="landing-dim-dot" aria-hidden="true" />
                    {dim.label}
                  </span>
                ))}
              </div>

              <div className="landing-cta-row">
                <button
                  type="button"
                  className="landing-cta-primary"
                  onClick={() => openAuth('signup')}
                >
                  Get Started
                  <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  className="landing-cta-secondary"
                  onClick={scrollToOverview}
                >
                  Explore LIFE OS
                  <ArrowDown size={16} />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Overview Section (Visitors) */}
        {!isReturning && (
          <section
            id="explore-lifeos"
            className="landing-overview"
            aria-label="Explore LIFE OS Dimensions and Capabilities"
          >
            <div className="landing-section-head">
              <span className="landing-section-kicker">Four Dimensions · One System</span>
              <h2 className="landing-section-title">
                Designed around your whole life, not just a to-do list.
              </h2>
              <p className="landing-section-desc">
                LIFE OS unifies your physical energy, mental clarity, emotional rhythm,
                and daily workload inside a calm, AI-native operating system.
              </p>
            </div>

            <div className="landing-grid">
              {FOUR_DIMENSIONS.map((dim) => {
                const Icon = dim.icon;
                return (
                  <article key={dim.id} className="landing-glass-card">
                    <div
                      className={`landing-card-icon ${dim.peach ? 'landing-card-icon--peach' : ''}`}
                    >
                      <Icon size={18} />
                    </div>
                    <h3 className="landing-card-title">{dim.title}</h3>
                    <p className="landing-card-text">{dim.desc}</p>
                  </article>
                );
              })}
            </div>

            <div className="landing-section-head" style={{ marginTop: '68px' }}>
              <span className="landing-section-kicker">Architecture</span>
              <h2 className="landing-section-title">Modular Personal Operating System</h2>
            </div>

            <div className="landing-grid">
              {OS_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <article key={pillar.title} className="landing-glass-card">
                    <div className="landing-card-icon">
                      <Icon size={18} />
                    </div>
                    <h3 className="landing-card-title">{pillar.title}</h3>
                    <p className="landing-card-text">{pillar.desc}</p>
                  </article>
                );
              })}
            </div>

            <div className="landing-bottom-cta">
              <h2 className="landing-section-title" style={{ fontSize: 'clamp(22px, 3vw, 28px)' }}>
                Ready to bring your days into focus?
              </h2>
              <p className="landing-section-desc" style={{ maxWidth: '480px', marginInline: 'auto' }}>
                Start fresh in seconds. Returning users continue straight to their
                command center automatically.
              </p>
              <div className="landing-cta-row" style={{ marginTop: '22px' }}>
                <button
                  type="button"
                  className="landing-cta-primary"
                  onClick={() => openAuth('signup')}
                >
                  Get Started
                  <ArrowRight size={17} />
                </button>
                <button
                  type="button"
                  className="landing-cta-secondary"
                  onClick={() => openAuth('signin')}
                >
                  Sign In
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      <AuthModal
        isOpen={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => {
          setAuthOpen(false);
          onContinueToApp?.();
        }}
      />
    </div>
  );
}
