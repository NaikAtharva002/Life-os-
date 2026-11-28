import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`skeleton-shimmer rounded-[12px] ${className}`} aria-hidden="true" />
);

export const EventCardSkeleton: React.FC = () => (
  <div className="rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border)] overflow-hidden p-3 space-y-3">
    <SkeletonBlock className="aspect-[16/10] w-full rounded-[12px]" />
    <div className="px-1 space-y-2.5 pb-1">
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-5 w-20 rounded-full" />
        <SkeletonBlock className="h-4 w-16" />
      </div>
      <SkeletonBlock className="h-5 w-4/5" />
      <SkeletonBlock className="h-4 w-3/5" />
      <div className="pt-1 flex items-center justify-between">
        <SkeletonBlock className="h-4 w-28" />
        <SkeletonBlock className="h-8 w-24 rounded-[10px]" />
      </div>
    </div>
  </div>
);

export const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border)] p-5 space-y-3"
        >
          <SkeletonBlock className="h-4 w-24" />
          <SkeletonBlock className="h-8 w-20" />
          <SkeletonBlock className="h-3.5 w-32" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border)] p-6 space-y-4">
        <SkeletonBlock className="h-5 w-48" />
        <SkeletonBlock className="h-56 w-full" />
      </div>
      <div className="rounded-[16px] bg-[var(--bg-surface)] border border-[var(--border)] p-6 space-y-4">
        <SkeletonBlock className="h-5 w-36" />
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-14 w-full" />
        <SkeletonBlock className="h-14 w-full" />
      </div>
    </div>
  </div>
);
