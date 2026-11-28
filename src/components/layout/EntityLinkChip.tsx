import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import useStore from '../../store/useStore';

interface EntityLinkChipProps {
  label: string;
  targetView: string;
  targetTab?: string;
  kindLabel?: string;
}

/**
 * Clickable cross-module link chip allowing seamless jumps across Personal OS domains.
 */
export function EntityLinkChip({ label, targetView, targetTab, kindLabel }: EntityLinkChipProps) {
  const setActiveView = useStore((s) => s.setActiveView);

  return (
    <button
      type="button"
      onClick={() => setActiveView(targetView, targetTab)}
      className="badge badge-silver"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        cursor: 'pointer',
        border: '1px solid var(--border-default)',
        background: 'var(--bg-subtle)',
      }}
      title={`Open in ${targetView}`}
    >
      {kindLabel && (
        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{kindLabel}:</span>
      )}
      <span>{label}</span>
      <ArrowUpRight size={11} />
    </button>
  );
}
