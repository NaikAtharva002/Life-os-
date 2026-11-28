import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface MetricStripItem {
  id: string;
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'accent' | 'success' | 'warning' | 'danger';
  onClick?: () => void;
}

const TONE_COLOR: Record<NonNullable<MetricStripItem['tone']>, string> = {
  default: 'var(--text-primary)',
  accent: 'var(--accent-primary)',
  success: 'var(--status-success)',
  warning: 'var(--status-warning)',
  danger: 'var(--status-danger)',
};

/**
 * Reusable KPI strip for consistent scannable metrics across every Personal OS domain.
 */
export function MetricStrip({ items }: { items: MetricStripItem[] }) {
  return (
    <section
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
        gap: '12px',
      }}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const color = TONE_COLOR[item.tone || 'default'];
        const Tag = item.onClick ? 'button' : 'div';
        return (
          <Tag
            key={item.id}
            type={item.onClick ? 'button' : undefined}
            onClick={item.onClick}
            className={`editorial-stat-card ${item.onClick ? 'card-interactive' : ''}`}
            style={{ textAlign: 'left' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="text-label" style={{ color: 'var(--text-muted)' }}>
                {item.label}
              </span>
              {Icon && <Icon size={15} color={color} />}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '4px' }}>
              <span className="font-tabular" style={{ fontSize: '22px', fontWeight: 700, color }}>
                {item.value}
              </span>
              {item.sublabel && (
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  {item.sublabel}
                </span>
              )}
            </div>
          </Tag>
        );
      })}
    </section>
  );
}
