import React, { forwardRef } from 'react';

export interface SpringCheckProps {
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: React.ReactNode;
  description?: string;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg' | number;
  color?: string;
  fillColor?: string;
  checkColor?: string;
  radius?: number | string;
  strikethrough?: boolean;
  title?: string;
  ariaLabel?: string;
  className?: string;
  style?: React.CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
}

const SIZE_MAP = {
  sm: 16,
  md: 20,
  lg: 24,
} as const;

export const SpringCheck = forwardRef<HTMLDivElement, SpringCheckProps>(
  (
    {
      id,
      checked,
      onChange,
      label,
      description,
      disabled = false,
      size = 'md',
      color = 'var(--accent-primary)',
      fillColor = 'var(--accent-primary)',
      checkColor = 'var(--text-on-accent)',
      radius,
      strikethrough = true,
      title,
      ariaLabel,
      className = '',
      style,
      onClick,
    },
    ref
  ) => {
    const boxPx = typeof size === 'number' ? size : SIZE_MAP[size];
    const resolvedRadius =
      radius !== undefined
        ? typeof radius === 'number'
          ? `${radius}px`
          : radius
        : boxPx <= 16
        ? '5px'
        : '6px';

    const handleToggle = (e: React.MouseEvent<HTMLDivElement>) => {
      onClick?.(e);
      if (disabled) return;
      onChange(!checked);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        onChange(!checked);
      }
    };

    const fontSize =
      typeof size === 'number'
        ? `${Math.max(12, Math.round(size * 0.72))}px`
        : size === 'sm'
        ? '12.5px'
        : size === 'lg'
        ? '14.5px'
        : '13.5px';

    return (
      <div
        ref={ref}
        id={id}
        role="checkbox"
        aria-checked={checked}
        aria-disabled={disabled}
        aria-label={ariaLabel}
        title={title}
        tabIndex={disabled ? -1 : 0}
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        className={`spring-check ${checked ? 'is-checked' : ''} ${
          disabled ? 'is-disabled' : ''
        } ${className}`.trim()}
        style={
          {
            '--spring-check-color': color,
            '--spring-check-fill': fillColor,
            '--spring-check-tick': checkColor,
            '--spring-check-size': `${boxPx}px`,
            '--spring-check-radius': resolvedRadius,
            alignItems: description ? 'flex-start' : 'center',
            ...style,
          } as React.CSSProperties
        }
      >
        <span
          className="spring-check-box"
          aria-hidden="true"
          style={{ marginTop: description ? '2px' : 0 }}
        >
          <span className="spring-check-fill" />
          <svg
            className="spring-check-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path className="spring-check-path" d="M5.5 12.5L10 17L18.5 7.5" />
          </svg>
        </span>

        {(label || description) && (
          <span className="spring-check-content">
            {label && (
              <span
                className={`spring-check-label ${
                  strikethrough && checked ? 'is-struck' : ''
                }`}
                style={{ fontSize }}
              >
                <span className="spring-check-label-inner">{label}</span>
              </span>
            )}
            {description && (
              <span className="spring-check-description">{description}</span>
            )}
          </span>
        )}
      </div>
    );
  }
);

SpringCheck.displayName = 'SpringCheck';
export default SpringCheck;
