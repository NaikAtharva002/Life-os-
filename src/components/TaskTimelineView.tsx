import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar, Plus } from 'lucide-react';
import type { Priority, Task } from '../types';
import useStore from '../store/useStore';
import { todayLocal, toLocalDateString } from '../lib/dates';

interface TaskTimelineViewProps {
  tasks: Task[];
  onEditTask: (task: Task) => void;
  onAddTaskForDate: (dateStr: string) => void;
}

const PRIORITY_COLORS: Record<Priority, string> = {
  critical: 'var(--status-danger)',
  high: 'var(--status-warning)',
  medium: 'var(--accent-primary)',
  low: 'var(--text-muted)',
};

export default function TaskTimelineView({
  tasks,
  onEditTask,
  onAddTaskForDate,
}: TaskTimelineViewProps) {
  const rescheduleTask = useStore((s) => s.rescheduleTask);
  const todayStr = todayLocal();

  const [windowDays, setWindowDays] = useState<7 | 14 | 30>(14);
  const [anchorDate, setAnchorDate] = useState<string>(todayStr);

  const days = useMemo(() => {
    const base = new Date(`${anchorDate}T00:00:00`);
    return Array.from({ length: windowDays }, (_, idx) => {
      const d = new Date(base);
      d.setDate(d.getDate() + idx);
      return {
        iso: toLocalDateString(d),
        label: d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }),
        shortNum: d.getDate(),
      };
    });
  }, [anchorDate, windowDays]);

  const windowStart = days[0].iso;
  const windowEnd = days[days.length - 1].iso;

  const { scheduledTasks, unscheduledTasks } = useMemo(() => {
    const scheduled: Task[] = [];
    const unscheduled: Task[] = [];
    for (const t of tasks) {
      if (t.isArchived) continue;
      if (!t.dueDate && !t.startDate) {
        unscheduled.push(t);
        continue;
      }
      const start = t.startDate || t.dueDate!;
      const end = t.dueDate || t.startDate!;
      if (end >= windowStart && start <= windowEnd) {
        scheduled.push(t);
      }
    }
    return { scheduledTasks: scheduled, unscheduledTasks: unscheduled };
  }, [tasks, windowStart, windowEnd]);

  const shiftAnchor = (deltaDays: number) => {
    const d = new Date(`${anchorDate}T00:00:00`);
    d.setDate(d.getDate() + deltaDays);
    setAnchorDate(toLocalDateString(d));
  };

  const shiftTaskDueDate = (task: Task, deltaDays: number) => {
    const base = new Date(`${task.dueDate || todayStr}T00:00:00`);
    base.setDate(base.getDate() + deltaDays);
    rescheduleTask(task.id, toLocalDateString(base));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Timeline Controls */}
      <div
        className="card card-sm"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button type="button" onClick={() => shiftAnchor(-7)} className="btn btn-secondary btn-sm" aria-label="Previous week">
            <ChevronLeft size={14} />
          </button>
          <button type="button" onClick={() => setAnchorDate(todayStr)} className="btn btn-secondary btn-sm">
            Today
          </button>
          <button type="button" onClick={() => shiftAnchor(7)} className="btn btn-secondary btn-sm" aria-label="Next week">
            <ChevronRight size={14} />
          </button>
          <span className="font-tabular" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '6px' }}>
            {windowStart} → {windowEnd}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          {([7, 14, 30] as const).map((span) => (
            <button
              key={span}
              type="button"
              onClick={() => setWindowDays(span)}
              className={`tab-pill ${windowDays === span ? 'active' : ''}`}
              style={{ fontSize: '11.5px', padding: '4px 10px' }}
            >
              {span}d
            </button>
          ))}
        </div>
      </div>

      {/* Gantt Grid */}
      <div className="card" style={{ overflowX: 'auto', padding: '14px' }}>
        <div style={{ minWidth: `${Math.max(680, windowDays * 54)}px`, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {/* Day Axis Header */}
          <div style={{ display: 'grid', gridTemplateColumns: `220px repeat(${windowDays}, minmax(36px, 1fr))`, gap: '4px', alignItems: 'center', paddingBottom: '6px', borderBottom: '1px solid var(--border-subtle)' }}>
            <span className="text-label" style={{ color: 'var(--text-muted)' }}>Task</span>
            {days.map((d) => (
              <button
                key={d.iso}
                type="button"
                onClick={() => onAddTaskForDate(d.iso)}
                title={`Add task on ${d.iso}`}
                className="font-tabular"
                style={{
                  background: d.iso === todayStr ? 'var(--accent-subtle)' : 'transparent',
                  color: d.iso === todayStr ? 'var(--accent-light)' : 'var(--text-muted)',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '3px 0',
                  fontSize: '10.5px',
                  fontWeight: d.iso === todayStr ? 700 : 500,
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                {windowDays <= 14 ? d.label : d.shortNum}
              </button>
            ))}
          </div>

          {scheduledTasks.length === 0 ? (
            <div style={{ padding: '24px 8px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12.5px' }}>
              No scheduled tasks fall within {windowStart} to {windowEnd}.
            </div>
          ) : (
            scheduledTasks.map((t) => {
              const rawStart = t.startDate || t.dueDate!;
              const rawEnd = t.dueDate || t.startDate!;
              const clampedStart = rawStart < windowStart ? windowStart : rawStart;
              const clampedEnd = rawEnd > windowEnd ? windowEnd : rawEnd;

              const startCol = Math.max(0, days.findIndex((d) => d.iso === clampedStart));
              const endIdx = days.findIndex((d) => d.iso === clampedEnd);
              const endCol = endIdx === -1 ? windowDays - 1 : endIdx;
              const span = Math.max(1, endCol - startCol + 1);
              const barColor = PRIORITY_COLORS[t.priority] || 'var(--accent-primary)';

              return (
                <div
                  key={t.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `220px repeat(${windowDays}, minmax(36px, 1fr))`,
                    gap: '4px',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', minWidth: 0, paddingRight: '6px' }}>
                    <button
                      type="button"
                      onClick={() => onEditTask(t)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        textAlign: 'left',
                        cursor: 'pointer',
                        color: t.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)',
                        textDecoration: t.isCompleted ? 'line-through' : 'none',
                        fontSize: '12px',
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        flex: 1,
                      }}
                    >
                      {t.title}
                    </button>
                    <div style={{ display: 'flex', gap: '2px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => shiftTaskDueDate(t, -1)}
                        className="btn btn-ghost"
                        style={{ padding: '1px 4px', fontSize: '10px' }}
                        title="Shift due date -1 day"
                      >
                        -1d
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftTaskDueDate(t, 1)}
                        className="btn btn-ghost"
                        style={{ padding: '1px 4px', fontSize: '10px' }}
                        title="Shift due date +1 day"
                      >
                        +1d
                      </button>
                    </div>
                  </div>

                  <div
                    style={{
                      gridColumn: `${startCol + 2} / span ${span}`,
                      background: t.isCompleted ? 'var(--bg-subtle)' : 'var(--bg-elevated)',
                      border: `1px solid ${barColor}`,
                      borderLeft: `3px solid ${barColor}`,
                      borderRadius: '6px',
                      padding: '4px 8px',
                      fontSize: '11px',
                      color: 'var(--text-primary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      opacity: t.isCompleted ? 0.6 : 1,
                    }}
                    onClick={() => onEditTask(t)}
                    title={`${t.title} (${rawStart} → ${rawEnd})`}
                  >
                    {t.dueTime ? `${t.dueTime} · ` : ''}
                    {t.estimatedDuration ? `${t.estimatedDuration}m` : t.priority}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Unscheduled Tasks Tray */}
      {unscheduledTasks.length > 0 && (
        <div className="card card-sm" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="section-eyebrow">Unscheduled Tasks ({unscheduledTasks.length})</span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Assign to today to place on timeline</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {unscheduledTasks.slice(0, 12).map((t) => (
              <div
                key={t.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '5px 10px',
                  borderRadius: '6px',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-default)',
                  fontSize: '12px',
                }}
              >
                <button
                  type="button"
                  onClick={() => onEditTask(t)}
                  style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-primary)', fontWeight: 600 }}
                >
                  {t.title}
                </button>
                <button
                  type="button"
                  onClick={() => rescheduleTask(t.id, todayStr)}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '10.5px', padding: '1px 6px' }}
                >
                  <Calendar size={10} /> Today
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => onAddTaskForDate(todayStr)}
              className="btn btn-ghost btn-sm"
            >
              <Plus size={12} /> Schedule New
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
