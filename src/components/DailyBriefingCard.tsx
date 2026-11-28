import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, RefreshCw, Sparkles, X } from 'lucide-react';
import useStore from '../store/useStore';
import { generateDailyBriefing, type DailyBriefingDigest } from '../lib/ai/planners';
import { todayLocal } from '../lib/dates';

interface DailyBriefingCardProps {
  onLaunchRit: (prompt: string) => void;
}

export default function DailyBriefingCard({ onLaunchRit }: DailyBriefingCardProps) {
  const store = useStore();
  const todayStr = todayLocal(store.settings?.dayStartHour ?? 4);
  const dismissKey = `lifeos_briefing_dismissed_${todayStr}`;
  const cacheKey = `lifeos_briefing_cache_${todayStr}`;

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(dismissKey) === 'true';
    } catch {
      return false;
    }
  });
  const [refreshTick, setRefreshTick] = useState(0);

  const fingerprint = `${todayStr}:${store.tasks.length}:${store.habits.length}:${store.habitEntries.length}:${store.timetableSlots.length}:${store.academicExams.length}:${Boolean(store.settings.isDemoMode)}:${refreshTick}`;

  const briefing: DailyBriefingDigest = useMemo(() => {
    try {
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (parsed?.fingerprint === fingerprint && parsed?.digest) {
          return parsed.digest as DailyBriefingDigest;
        }
      }
    } catch {
      // ignore storage failure
    }

    const digest = generateDailyBriefing(store);
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify({ fingerprint, digest }));
    } catch {
      // ignore quota failure
    }
    return digest;
  }, [fingerprint]);

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(dismissKey, 'true');
    } catch {
      // ignore
    }
  };

  return (
    <section
      aria-label="Daily Intelligence Briefing"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '12px 16px',
        borderRadius: 'var(--radius-md)',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <Sparkles size={14} color="var(--accent-primary)" />
          <span style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--accent-light)' }}>
            Daily Briefing
          </span>
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {briefing.headline}
          </span>
          {briefing.conflictsCount > 0 && (
            <span className="badge badge-danger">
              <AlertTriangle size={11} /> {briefing.conflictsCount} conflict
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={() => onLaunchRit(briefing.suggestedActionPrompt)}
            className="btn btn-secondary btn-sm"
            style={{ fontSize: '11.5px', height: '26px', padding: '0 10px' }}
          >
            Build Today's Plan <ArrowRight size={12} />
          </button>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="btn btn-ghost btn-icon"
            style={{ width: '26px', height: '26px' }}
            aria-label="Refresh daily briefing"
            title="Refresh briefing"
          >
            <RefreshCw size={12} />
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="btn btn-ghost btn-icon"
            style={{ width: '26px', height: '26px' }}
            aria-label="Dismiss daily briefing"
            title="Dismiss for today"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', fontSize: '12px', color: 'var(--text-secondary)' }}>
        {briefing.highlights.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </div>
    </section>
  );
}
