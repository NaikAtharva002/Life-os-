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
 * Unboxed Ambient Dark Editorial page header used across Life OS workspaces.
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
    <header className={`editorial-hero ${className}`.trim()}>
      <div className="editorial-hero-content">
        <div style={{ minWidth: 0, flex: '1 1 320px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <span className="section-eyebrow">{eyebrow}</span>
            {badge}
          </div>
          <h1
            className="text-heading-page"
            style={{
              color: 'var(--text-primary)',
              margin: '0 0 4px 0',
            }}
          >
            {title}
          </h1>
          {description && (
            <p
              className="text-body-sm"
              style={{
                margin: 0,
                color: 'var(--text-secondary)',
                maxWidth: 'var(--measure-reading)',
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
    </header>
  );
};
