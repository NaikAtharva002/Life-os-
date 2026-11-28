import React from 'react';

export interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Shared Ambient Dark Editorial page header used across Life OS workspaces.
 */
export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  badge,
  actions,
  className = '',
}) => {
  return (
    <section className={`editorial-hero ${className}`.trim()}>
      <div className="editorial-hero-scrim" aria-hidden="true" />
      <div className="editorial-hero-content">
        <div style={{ minWidth: 0, flex: '1 1 320px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
            <span className="section-eyebrow">{eyebrow}</span>
            {badge}
          </div>
          <h1
            className="font-editorial"
            style={{
              fontSize: 'clamp(1.45rem, 2.3vw, 2rem)',
              fontWeight: 700,
              color: 'var(--text-primary)',
              margin: '0 0 6px 0',
              letterSpacing: '-0.025em',
              lineHeight: 1.15,
            }}
          >
            {title}
          </h1>
          {description && (
            <p
              style={{
                margin: 0,
                fontSize: '13.5px',
                color: 'var(--text-secondary)',
                maxWidth: '600px',
                lineHeight: 1.5,
              }}
            >
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {actions}
          </div>
        )}
      </div>
    </section>
  );
};
