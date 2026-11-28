import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Play,
  CheckCircle2,
  AlertTriangle,
  Link2,
  Clock,
  ChevronDown,
  ChevronUp,
  HelpCircle,
} from 'lucide-react';
import type { Priority, Task } from '../types';
import type {
  PriorityWeightsConfig,
  SmartPriorityOverview,
  SmartPriorityResult,
  TaskIntelligenceContext,
} from '../services/taskIntelligenceService';
import { generateSmartPriorityOverview } from '../services/taskIntelligenceService';
import useStore from '../store/useStore';

interface SmartPrioritySectionProps {
  ctx: TaskIntelligenceContext;
  todayStr: string;
  weights: PriorityWeightsConfig;
  activePriorityFilter: string;
  onSelectPriorityFilter: (priority: string) => void;
  onExplainTask: (task: Task, smart: SmartPriorityResult) => void;
}

const DIST_META: Array<{ id: Priority; label: string; color: string }> = [
  { id: 'critical', label: 'Critical', color: 'var(--status-danger)' },
  { id: 'high', label: 'High', color: 'var(--status-warning)' },
  { id: 'medium', label: 'Medium', color: 'var(--accent-primary)' },
  { id: 'low', label: 'Low', color: 'var(--text-muted)' },
];

export default function SmartPrioritySection({
  ctx,
  todayStr,
  weights,
  activePriorityFilter,
  onSelectPriorityFilter,
  onExplainTask,
}: SmartPrioritySectionProps) {
  const startTaskFocusSession = useStore((s) => s.startTaskFocusSession);
  const completeTask = useStore((s) => s.completeTask);

  const [expanded, setExpanded] = useState(true);

  const overview: SmartPriorityOverview = useMemo(
    () => generateSmartPriorityOverview(ctx, todayStr, weights),
    [ctx, todayStr, weights]
  );

  if (overview.distribution.total === 0) {
    return null;
  }

  const next = overview.recommendedNext;

  return (
    <section
      className="card"
      aria-label="Smart Priority Engine"
      style={{
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
      }}
    >
      {/* Header Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={15} color="var(--accent-primary)" />
          <h2 style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Smart Priority Engine
          </h2>
          <span className="badge badge-silver font-tabular" style={{ fontSize: '10.5px' }}>
            {overview.distribution.total} active scored
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="btn btn-ghost btn-sm"
          style={{ fontSize: '11.5px' }}
        >
          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </div>

      {/* Recommended Next Task Card + Priority Distribution Chart */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
        {next && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--accent-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="section-eyebrow" style={{ color: 'var(--accent-light)' }}>
                RECOMMENDED NEXT TASK
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="badge badge-brick font-tabular">
                  Score {next.smart.score}/100 · {next.smart.recommendedPriority.toUpperCase()}
                </span>
                {next.smart.isOverridden && (
                  <span className="badge badge-warning" style={{ fontSize: '10px' }}>
                    Override: {next.smart.effectivePriority}
                  </span>
                )}
              </div>
            </div>

            <div style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {next.task.title}
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {next.smart.blocksCount > 0
                ? `Complete "${next.task.title}" first because it blocks ${next.smart.blocksCount} other task${next.smart.blocksCount > 1 ? 's' : ''} (${next.smart.explanation}).`
                : `Prioritized because: ${next.smart.explanation}.`}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: 'auto' }}>
              <button
                type="button"
                onClick={() => startTaskFocusSession(next.task.id)}
                className="btn btn-primary btn-sm"
              >
                <Play size={12} fill="currentColor" /> Start Focus
              </button>
              <button
                type="button"
                onClick={() => completeTask(next.task.id)}
                className="btn btn-secondary btn-sm"
              >
                <CheckCircle2 size={12} /> Complete
              </button>
              <button
                type="button"
                onClick={() => onExplainTask(next.task, next.smart)}
                className="btn btn-ghost btn-sm"
              >
                <HelpCircle size={12} /> Explain Priority
              </button>
            </div>
          </div>
        )}

        {/* Priority Distribution Chart */}
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '10px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-default)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="section-eyebrow">PRIORITY DISTRIBUTION</span>
            {activePriorityFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onSelectPriorityFilter('all')}
                className="btn btn-ghost btn-sm"
                style={{ fontSize: '11px', padding: '1px 6px' }}
              >
                Reset filter
              </button>
            )}
          </div>

          {/* Stacked Bar Chart */}
          <div
            role="img"
            aria-label="Priority distribution chart"
            style={{
              display: 'flex',
              height: '12px',
              width: '100%',
              borderRadius: '9999px',
              overflow: 'hidden',
              background: 'var(--bg-subtle)',
              gap: '2px',
            }}
          >
            {DIST_META.map((seg) => {
              const count = overview.distribution[seg.id];
              if (count === 0) return null;
              const pct = (count / overview.distribution.total) * 100;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() =>
                    onSelectPriorityFilter(activePriorityFilter === seg.id ? 'all' : seg.id)
                  }
                  title={`${seg.label}: ${count} task(s) (${Math.round(pct)}%)`}
                  style={{
                    width: `${pct}%`,
                    background: seg.color,
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                  }}
                />
              );
            })}
          </div>

          {/* Interactive Legend Chips */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
            {DIST_META.map((seg) => {
              const count = overview.distribution[seg.id];
              const pct = Math.round((count / overview.distribution.total) * 100);
              const isSelected = activePriorityFilter === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => onSelectPriorityFilter(isSelected ? 'all' : seg.id)}
                  style={{
                    textAlign: 'left',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    background: isSelected ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
                    border: isSelected ? '1px solid var(--accent-primary)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: seg.color }} />
                    <span>{seg.label}</span>
                  </div>
                  <div className="font-tabular" style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                    {count} <span style={{ fontSize: '10px', fontWeight: 500, color: 'var(--text-muted)' }}>({pct}%)</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Expandable Recommendations & Smart Signals */}
      {expanded && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '10px' }}>
          {/* Top 3 Tasks */}
          <div className="card card-sm" style={{ background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="section-eyebrow">Top 3 Tasks Next</span>
            {overview.topThree.map(({ task, smart }, idx) => (
              <div
                key={task.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 8px',
                  borderRadius: '6px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    #{idx + 1} {task.title}
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    {smart.score}/100 · {smart.explanation}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onExplainTask(task, smart)}
                  className="btn btn-ghost btn-icon"
                  title="Explain priority"
                  aria-label={`Explain priority for ${task.title}`}
                >
                  <HelpCircle size={12} />
                </button>
              </div>
            ))}
          </div>

          {/* Deadline Warnings */}
          <div className="card card-sm" style={{ background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="section-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <AlertTriangle size={11} color="var(--status-warning)" /> Deadline Warnings ({overview.deadlineWarnings.length})
            </span>
            {overview.deadlineWarnings.length === 0 ? (
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>No deadlines within 48h.</span>
            ) : (
              overview.deadlineWarnings.slice(0, 3).map(({ task, warning }) => (
                <div key={task.id} style={{ padding: '6px 8px', borderRadius: '6px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{task.title}</div>
                  <div style={{ fontSize: '10.5px', color: 'var(--status-danger)' }}>{warning}</div>
                </div>
              ))
            )}
          </div>

          {/* Complete Before Others */}
          <div className="card card-sm" style={{ background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="section-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Link2 size={11} color="var(--accent-primary)" /> Complete First ({overview.completeBeforeOthers.length})
            </span>
            {overview.completeBeforeOthers.length === 0 ? (
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>No dependency bottlenecks.</span>
            ) : (
              overview.completeBeforeOthers.slice(0, 3).map(({ task, reason }) => (
                <div key={task.id} style={{ padding: '6px 8px', borderRadius: '6px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>{reason}</div>
                </div>
              ))
            )}
          </div>

          {/* Safe to Postpone */}
          <div className="card card-sm" style={{ background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span className="section-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={11} /> Safe to Postpone ({overview.safeToPostpone.length})
            </span>
            {overview.safeToPostpone.length === 0 ? (
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>All active tasks carry moderate+ urgency.</span>
            ) : (
              overview.safeToPostpone.slice(0, 3).map(({ task, reason }) => (
                <div key={task.id} style={{ padding: '6px 8px', borderRadius: '6px', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{task.title}</div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{reason}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
