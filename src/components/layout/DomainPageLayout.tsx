import React from 'react';
import type { OSDomainId } from '../../types';
import { OS_DOMAIN_META } from '../../lib/routes';
import { MetricStrip, type MetricStripItem } from './MetricStrip';
import { SegmentedTabs, type SegmentedTabItem } from './SegmentedTabs';

interface DomainPageLayoutProps<T extends string = string> {
  domain: OSDomainId;
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
  metrics?: MetricStripItem[];
  tabs?: SegmentedTabItem<T>[];
  activeTab?: T;
  onTabChange?: (tab: T) => void;
  children: React.ReactNode;
}

/**
 * Unified Personal OS domain layout enforcing consistent header hierarchy, KPI strip, and flat tabs.
 */
export function DomainPageLayout<T extends string = string>({
  domain,
  title,
  subtitle,
  badge,
  actions,
  metrics,
  tabs,
  activeTab,
  onTabChange,
  children,
}: DomainPageLayoutProps<T>) {
  const domainMeta = OS_DOMAIN_META.find((d) => d.id === domain);

  return (
    <div className="animate-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          paddingBottom: '12px',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
            <span className="badge badge-brick" style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {domainMeta?.section || domain}
            </span>
            {badge && (
              <span className="badge badge-silver font-tabular" style={{ fontSize: '10.5px' }}>
                {badge}
              </span>
            )}
          </div>
          <h1
            className="page-title"
            style={{
              margin: 0,
              fontSize: '22px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '-0.02em',
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
              {subtitle}
            </p>
          )}
        </div>

        {actions && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {actions}
          </div>
        )}
      </header>

      {metrics && metrics.length > 0 && <MetricStrip items={metrics} />}

      {tabs && tabs.length > 0 && activeTab && onTabChange && (
        <div>
          <SegmentedTabs items={tabs} activeId={activeTab} onChange={onTabChange} ariaLabel={`${title} views`} />
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>{children}</div>
    </div>
  );
}
