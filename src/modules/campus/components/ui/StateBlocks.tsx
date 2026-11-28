import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}) => (
  <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-12 text-center shadow-[var(--shadow-xs)]">
    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
      {icon ?? <Inbox className="h-5 w-5" />}
    </div>
    <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
      {title}
    </h3>
    <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-[var(--text-secondary)]">
      {description}
    </p>
    {(actionLabel || secondaryLabel) && (
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {actionLabel && onAction && (
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
        {secondaryLabel && onSecondaryAction && (
          <Button variant="secondary" size="sm" onClick={onSecondaryAction}>
            {secondaryLabel}
          </Button>
        )}
      </div>
    )}
  </div>
);

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Unable to load campus events right now',
  description = 'The server took too long to respond or lost connection. Check your network and try refreshing.',
  onRetry,
}) => (
  <div
    role="alert"
    className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-12 text-center shadow-[var(--shadow-xs)]"
  >
    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger)]">
      <AlertCircle className="h-5 w-5" />
    </div>
    <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
      {title}
    </h3>
    <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-[var(--text-secondary)]">
      {description}
    </p>
    {onRetry && (
      <div className="mt-5">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
        >
          Try again
        </Button>
      </div>
    )}
  </div>
);
