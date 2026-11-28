import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  GraduationCap,
  Heart,
  LayoutGrid,
  ListTodo,
  Plus,
} from 'lucide-react';
import useStore from '../store/useStore';
import { getEffectiveDate, todayLocal, toLocalDateString } from '../lib/dates';
import type { Task } from '../types';
import { EmptyState, PageHeader } from '../components/ui';
import TaskModal from '../components/TaskModal';

type PlannerViewMode = 'week' | 'day' | 'month' | 'schedule';
type DomainFilter = 'all' | 'task' | 'class' | 'academic' | 'lifestyle';

interface PlannerEvent {
  id: string;
  date: string;
  timeLabel?: string;
  title: string;
  domain: 'task' | 'class' | 'academic' | 'lifestyle';
  meta: string;
  completed?: boolean;
  priority?: string;
  taskRef?: Task;
  viewId: string;
}

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function addDaysToDate(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function getMondayOfWeek(date: Date): Date {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDaysToDate(date, diff);
}

export default function PlannerPage() {
  const tasks = useStore((s) => s.tasks);
  const timetableSlots = useStore((s) => s.timetableSlots);
  const academicAssignments = useStore((s) => s.academicAssignments);
  const academicExams = useStore((s) => s.academicExams);
  const lifestyleItems = useStore((s) => s.lifestyleItems);
  const settings = useStore((s) => s.settings);
  const completeTask = useStore((s) => s.completeTask);
  const reopenTask = useStore((s) => s.reopenTask);
  const setActiveView = useStore((s) => s.setActiveView);

  const todayStr = todayLocal(settings.dayStartHour);
  const [viewMode, setViewMode] = useState<PlannerViewMode>('week');
  const [domainFilter, setDomainFilter] = useState<DomainFilter>('all');
  const [cursorDate, setCursorDate] = useState<Date>(() =>
    getEffectiveDate(new Date(), settings.dayStartHour)
  );
  const [taskModalInit, setTaskModalInit] = useState<{ dueDate?: string; title?: string } | null>(null);
  const [editingTask, setEditingTask] = useState<Task | undefined>(undefined);

  const isDemoMode = Boolean(settings.isDemoMode);
  const visible = <T extends { isDemo?: boolean; deletedAt?: string | null }>(list: T[]) =>
    (list || []).filter((item) => !item.deletedAt && (isDemoMode || item.isDemo !== true));

  const visibleTasks = useMemo(() => visible(tasks).filter((t) => !t.isArchived), [tasks, isDemoMode]);
  const visibleSlots = useMemo(() => visible(timetableSlots), [timetableSlots, isDemoMode]);
  const visibleAssignments = useMemo(() => visible(academicAssignments), [academicAssignments, isDemoMode]);
  const visibleExams = useMemo(() => visible(academicExams), [academicExams, isDemoMode]);
  const visibleLifestyle = useMemo(() => visible(lifestyleItems), [lifestyleItems, isDemoMode]);

  const cursorDateStr = toLocalDateString(cursorDate);
  const monday = useMemo(() => getMondayOfWeek(cursorDate), [cursorDate]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToDate(monday, i)),
    [monday]
  );

  const buildEventsForDate = (dateObj: Date): PlannerEvent[] => {
    const dateStr = toLocalDateString(dateObj);
    const dow = dateObj.getDay() === 0 ? 7 : dateObj.getDay();
    const list: PlannerEvent[] = [];

    for (const t of visibleTasks) {
      if (t.dueDate === dateStr) {
        list.push({
          id: `task-${t.id}`,
          date: dateStr,
          timeLabel: t.dueTime || (t.estimatedDuration ? `${t.estimatedDuration}m` : undefined),
          title: t.title,
          domain: 'task',
          meta: t.category || t.priority,
          completed: t.isCompleted,
          priority: t.priority,
          taskRef: t,
          viewId: 'tasks',
        });
      }
    }

    for (const slot of visibleSlots) {
      if (slot.dayOfWeek === dow) {
        list.push({
          id: `slot-${slot.id}-${dateStr}`,
          date: dateStr,
          timeLabel: `${slot.startTime} - ${slot.endTime}`,
          title: slot.subjectName || slot.courseCode || 'Scheduled Class',
          domain: 'class',
          meta: slot.room ? `Room ${slot.room}` : 'Timetable',
          viewId: 'academics',
        });
      }
    }

    for (const asg of visibleAssignments) {
      if (asg.dueDate === dateStr) {
        list.push({
          id: `asg-${asg.id}`,
          date: dateStr,
          title: asg.title,
          domain: 'academic',
          meta: 'Assignment due',
          completed: asg.isSubmitted,
          viewId: 'academics',
        });
      }
    }

    for (const ex of visibleExams) {
      if (ex.examDate === dateStr) {
        list.push({
          id: `exam-${ex.id}`,
          date: dateStr,
          title: ex.title,
          domain: 'academic',
          meta: `Exam (${ex.syllabusCoveragePercentage}% syllabus)`,
          viewId: 'academics',
        });
      }
    }

    for (const life of visibleLifestyle) {
      if (life.date === dateStr) {
        list.push({
          id: `life-${life.id}`,
          date: dateStr,
          title: life.title,
          domain: 'lifestyle',
          meta: life.location ? `${life.category} / ${life.location}` : life.category,
          completed: life.status === 'completed',
          viewId: 'lifestyle',
        });
      }
    }

    return list
      .filter((ev) => (domainFilter === 'all' ? true : ev.domain === domainFilter))
      .sort((a, b) => (a.timeLabel || '99:99').localeCompare(b.timeLabel || '99:99'));
  };

  const handleStepDate = (direction: -1 | 1) => {
    if (viewMode === 'month') {
      setCursorDate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + direction, 1));
    } else if (viewMode === 'week') {
      setCursorDate(addDaysToDate(cursorDate, direction * 7));
    } else {
      setCursorDate(addDaysToDate(cursorDate, direction));
    }
  };

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const leading = first.getDay() === 0 ? 6 : first.getDay() - 1;
    const total = new Date(year, month + 1, 0).getDate();
    const cells: Array<Date | null> = Array.from({ length: leading }, () => null);
    for (let d = 1; d <= total; d++) {
      cells.push(new Date(year, month, d));
    }
    return cells;
  }, [cursorDate]);

  const scheduleEvents = useMemo(() => {
    const horizon = Array.from({ length: 14 }, (_, i) => addDaysToDate(cursorDate, i));
    return horizon
      .map((d) => ({ date: toLocalDateString(d), label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), events: buildEventsForDate(d) }))
      .filter((day) => day.events.length > 0);
  }, [cursorDate, visibleTasks, visibleSlots, visibleAssignments, visibleExams, visibleLifestyle, domainFilter]);

  const currentPeriodLabel = useMemo(() => {
    if (viewMode === 'month') {
      return cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const sun = weekDays[6];
      return `${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${sun.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return cursorDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
  }, [cursorDate, monday, viewMode, weekDays]);

  const renderEventChip = (ev: PlannerEvent, compact = false) => {
    const domainColor =
      ev.domain === 'task'
        ? 'var(--accent-primary)'
        : ev.domain === 'class'
        ? 'var(--status-info)'
        : ev.domain === 'academic'
        ? 'var(--status-warning)'
        : 'var(--accent-secondary)';

    return (
      <div
        key={ev.id}
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '8px',
          padding: compact ? '5px 8px' : '9px 12px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          borderLeft: `3px solid ${domainColor}`,
          opacity: ev.completed ? 0.58 : 1,
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {ev.taskRef && (
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{ padding: 0, width: '18px', height: '18px', flexShrink: 0 }}
                aria-label={ev.completed ? `Reopen ${ev.title}` : `Complete ${ev.title}`}
                onClick={() => {
                  if (ev.completed) void reopenTask(ev.taskRef!.id);
                  else void completeTask(ev.taskRef!.id);
                }}
              >
                <CheckCircle2 size={14} color={ev.completed ? 'var(--status-success)' : 'var(--text-secondary)'} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (ev.taskRef) setEditingTask(ev.taskRef);
                else setActiveView(ev.viewId);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                padding: 0,
                textAlign: 'left',
                cursor: 'pointer',
                color: 'var(--text-primary)',
                fontSize: compact ? '11.5px' : '13px',
                fontWeight: 600,
                textDecoration: ev.completed ? 'line-through' : 'none',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: compact ? 'nowrap' : 'normal',
                minWidth: 0,
              }}
            >
              {ev.title}
            </button>
          </div>
          {!compact && (
            <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {ev.timeLabel && <span className="font-tabular">{ev.timeLabel}</span>}
              <span>{ev.meta}</span>
            </div>
          )}
        </div>
        {compact && ev.timeLabel && (
          <span className="font-tabular" style={{ fontSize: '10px', color: 'var(--text-secondary)', flexShrink: 0 }}>
            {ev.timeLabel}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="animate-in page-container">
      <PageHeader
        eyebrow="Time & Rhythm Architecture"
        title="Unified Planner & Calendar"
        description="Orchestrate tasks, university timetable slots, exam deadlines, and lived plans from a single chronological view."
        badge={<span className="badge badge-silver font-tabular">{visibleTasks.filter((t) => !t.isCompleted).length} open tasks</span>}
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setTaskModalInit({ dueDate: cursorDateStr })}
          >
            <Plus size={15} /> Schedule Item
          </button>
        }
      />

      {/* Controls Bar */}
      <div
        className="card"
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary btn-icon" aria-label="Previous period" onClick={() => handleStepDate(-1)}>
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setCursorDate(getEffectiveDate(new Date(), settings.dayStartHour))}
          >
            Today
          </button>
          <button type="button" className="btn btn-secondary btn-icon" aria-label="Next period" onClick={() => handleStepDate(1)}>
            <ChevronRight size={15} />
          </button>
          <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginLeft: '4px' }}>
            {currentPeriodLabel}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Filter size={13} color="var(--text-secondary)" />
            <select
              aria-label="Filter calendar domains"
              className="input"
              style={{ padding: '5px 10px', fontSize: '12px' }}
              value={domainFilter}
              onChange={(e) => setDomainFilter(e.target.value as DomainFilter)}
            >
              <option value="all">All Dimensions</option>
              <option value="task">Tasks</option>
              <option value="class">Timetable</option>
              <option value="academic">Exams &amp; Assignments</option>
              <option value="lifestyle">Lifestyle</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: '4px' }}>
            {(
              [
                { id: 'week', label: 'Week', icon: CalendarDays },
                { id: 'day', label: 'Day', icon: Clock },
                { id: 'month', label: 'Month', icon: LayoutGrid },
                { id: 'schedule', label: 'Agenda', icon: ListTodo },
              ] as const
            ).map((mode) => {
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`tab-pill ${viewMode === mode.id ? 'active' : ''}`}
                >
                  <Icon size={13} />
                  {mode.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* View Content */}
      {viewMode === 'week' && (
        <div className="planner-week-grid">
          {weekDays.map((dayObj, idx) => {
            const dStr = toLocalDateString(dayObj);
            const isToday = dStr === todayStr;
            const dayEvents = buildEventsForDate(dayObj);
            return (
              <div
                key={dStr}
                className="card"
                style={{
                  padding: '12px',
                  minHeight: '240px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  borderColor: isToday ? 'var(--accent-border)' : 'var(--border-default)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                  <div>
                    <div style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: isToday ? 'var(--accent-light)' : 'var(--text-secondary)' }}>
                      {WEEKDAY_NAMES[idx]}
                    </div>
                    <div className="font-tabular" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {dayObj.getDate()}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    aria-label={`Add task on ${dStr}`}
                    onClick={() => setTaskModalInit({ dueDate: dStr })}
                  >
                    <Plus size={14} />
                  </button>
                </div>

                {dayEvents.length === 0 ? (
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', paddingTop: '8px' }}>
                    Clear schedule
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {dayEvents.map((ev) => renderEventChip(ev, true))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'day' && (
        <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <span className="section-eyebrow">Daily Time Execution</span>
              <h2 style={{ fontSize: '18px', fontWeight: 700, margin: '4px 0 0', color: 'var(--text-primary)' }}>
                {cursorDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </h2>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setTaskModalInit({ dueDate: cursorDateStr })}>
              <Plus size={14} /> Add Task for Day
            </button>
          </div>
          {buildEventsForDate(cursorDate).length === 0 ? (
            <EmptyState
              icon={<Calendar size={24} />}
              title="Nothing scheduled on this day"
              description="Add a timed task or switch dimensions to plan ahead."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setTaskModalInit({ dueDate: cursorDateStr })}>
                  <Plus size={14} /> Schedule Task
                </button>
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {buildEventsForDate(cursorDate).map((ev) => renderEventChip(ev, false))}
            </div>
          )}
        </div>
      )}

      {viewMode === 'month' && (
        <div className="card" style={{ padding: '14px' }}>
          <div className="planner-week-grid" style={{ marginBottom: '8px' }}>
            {WEEKDAY_NAMES.map((d) => (
              <div key={d} style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', padding: '4px 6px' }}>
                {d}
              </div>
            ))}
          </div>
          <div className="planner-week-grid">
            {monthDays.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} style={{ minHeight: '92px', borderRadius: 'var(--radius-sm)', background: 'var(--bg-subtle)', opacity: 0.4 }} />;
              }
              const dStr = toLocalDateString(cell);
              const dayEvents = buildEventsForDate(cell);
              const isToday = dStr === todayStr;
              return (
                <div
                  key={dStr}
                  style={{
                    minHeight: '92px',
                    padding: '8px',
                    borderRadius: 'var(--radius-sm)',
                    border: `1px solid ${isToday ? 'var(--accent-border)' : 'var(--border-subtle)'}`,
                    background: isToday ? 'var(--accent-subtle)' : 'var(--bg-elevated)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="font-tabular" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {cell.getDate()}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      style={{ padding: '2px', width: '20px', height: '20px' }}
                      aria-label={`Add on ${dStr}`}
                      onClick={() => setTaskModalInit({ dueDate: dStr })}
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                  {dayEvents.slice(0, 2).map((ev) => (
                    <div
                      key={ev.id}
                      style={{
                        fontSize: '10.5px',
                        color: 'var(--text-primary)',
                        background: 'var(--bg-surface)',
                        padding: '2px 5px',
                        borderRadius: '4px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {ev.title}
                    </div>
                  ))}
                  {dayEvents.length > 2 && (
                    <span style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                      +{dayEvents.length - 2} more
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'schedule' && (
        <div className="card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><ListTodo size={13} color="var(--accent-primary)" /> Tasks</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Clock size={13} color="var(--status-info)" /> Classes</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><GraduationCap size={13} color="var(--status-warning)" /> Exams &amp; Assignments</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Heart size={13} color="var(--accent-secondary)" /> Lifestyle</span>
          </div>

          {scheduleEvents.length === 0 ? (
            <EmptyState
              icon={<CalendarDays size={24} />}
              title="No upcoming items in the next 14 days"
              description="Schedule a task, class timetable slot, or lifestyle plan to populate your chronological feed."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setTaskModalInit({ dueDate: todayStr })}>
                  <Plus size={14} /> Schedule Task
                </button>
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {scheduleEvents.map((day) => (
                <div key={day.date} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: day.date === todayStr ? 'var(--accent-light)' : 'var(--text-secondary)' }}>
                    {day.date === todayStr ? `Today · ${day.label}` : day.label}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {day.events.map((ev) => renderEventChip(ev, false))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {(taskModalInit || editingTask) && (
        <TaskModal
          task={editingTask}
          initialValues={taskModalInit || undefined}
          onClose={() => {
            setTaskModalInit(null);
            setEditingTask(undefined);
          }}
        />
      )}
    </div>
  );
}
