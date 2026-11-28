import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Filter,
  HelpCircle,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Timer,
  TrendingUp,
} from 'lucide-react';
import useStore from '../store/useStore';
import { EmptyState } from './ui';
import { todayLocal } from '../lib/dates';
import {
  computePeriodComparison,
  computeTaskAnalytics,
  type AnalyticsDateRangePreset,
  type TaskAnalyticsFilter,
  type TrendComparisonMode,
} from '../services/taskAnalyticsService';
import type { Priority, TaskStatus } from '../types';

const PAGE_SIZE = 8;

function formatMinutesLabel(mins: number): string {
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function MetricTooltipBadge({ formula }: { formula: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((p) => !p)}
        aria-label={formula}
        title={formula}
        style={{
          backgroundColor: 'transparent',
          border: 'none',
          padding: 0,
          cursor: 'help',
          color: 'var(--text-muted)',
          display: 'inline-flex',
        }}
      >
        <HelpCircle size={12} />
      </button>
      {open && (
        <span
          role="tooltip"
          style={{
            position: 'absolute',
            bottom: '125%',
            right: 0,
            zIndex: 30,
            width: '210px',
            padding: '7px 9px',
            borderRadius: '8px',
            backgroundColor: 'var(--bg-elevated)',
            border: '1px solid var(--border-strong)',
            boxShadow: 'var(--panel-shadow)',
            fontSize: '11px',
            lineHeight: 1.4,
            color: 'var(--text-secondary)',
            pointerEvents: 'none',
          }}
        >
          {formula}
        </span>
      )}
    </span>
  );
}

export default function TaskAnalyticsDashboard() {
  const tasks = useStore((s) => s.tasks);
  const taskTimeSessions = useStore((s) => s.taskTimeSessions);
  const careerProjects = useStore((s) => s.careerProjects);
  const activeTaskTimer = useStore((s) => s.activeTaskTimer);
  const stopTaskTimer = useStore((s) => s.stopTaskTimer);
  const logTaskTimeSession = useStore((s) => s.logTaskTimeSession);

  // Align analytics calendar windows strictly with local calendar dates (00:00–23:59)
  const todayStr = todayLocal();

  const [filter, setFilter] = useState<TaskAnalyticsFilter>({
    range: 'monthly',
    customStart: '',
    customEnd: todayStr,
    projectId: 'all',
    priority: 'all',
    status: 'all',
    category: 'all',
  });
  const [comparisonMode, setComparisonMode] = useState<TrendComparisonMode>('week');
  const [plannedChartGroupBy, setPlannedChartGroupBy] = useState<'priority' | 'project'>('priority');
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);
  const [hoveredWeekIndex, setHoveredWeekIndex] = useState<number | null>(null);
  const [selectedPrioritySlice, setSelectedPrioritySlice] = useState<Priority | null>(null);
  const [selectedHeatmapCellDate, setSelectedHeatmapCellDate] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  // Manual work session logger drawer
  const [showLogSessionForm, setShowLogSessionForm] = useState(false);
  const [sessionTaskId, setSessionTaskId] = useState('');
  const [sessionDate, setSessionDate] = useState(todayStr);
  const [sessionStartTime, setSessionStartTime] = useState('09:00');
  const [sessionEndTime, setSessionEndTime] = useState('09:45');
  const [sessionNote, setSessionNote] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (t.category) set.add(t.category);
    });
    return Array.from(set).sort();
  }, [tasks]);

  // Memoized analytics computation tied directly to historical DB state & active filters
  const report = useMemo(
    () =>
      computeTaskAnalytics(tasks, taskTimeSessions, careerProjects, filter, {
        todayStr,
      }),
    [tasks, taskTimeSessions, careerProjects, filter, todayStr]
  );

  // Non-date filtered tasks/sessions for historical period comparison
  const comparison = useMemo(() => {
    const scopedTasks = tasks.filter((t) => {
      if (filter.projectId === 'unassigned' && t.careerProjectId) return false;
      if (filter.projectId !== 'all' && filter.projectId !== 'unassigned' && t.careerProjectId !== filter.projectId) {
        return false;
      }
      if (filter.priority !== 'all' && t.priority !== filter.priority) return false;
      if (filter.category !== 'all' && t.category !== filter.category) return false;
      return true;
    });
    const scopedTaskIds = new Set(scopedTasks.map((t) => t.id));
    const scopedSessions = taskTimeSessions.filter((s) => scopedTaskIds.has(s.taskId));
    return computePeriodComparison(scopedTasks, scopedSessions, comparisonMode, todayStr);
  }, [tasks, taskTimeSessions, filter.projectId, filter.priority, filter.category, comparisonMode, todayStr]);

  const totalPages = Math.max(1, Math.ceil(report.filteredTasks.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedTasks = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return report.filteredTasks.slice(start, start + PAGE_SIZE);
  }, [report.filteredTasks, safePage]);

  const activeTimerTask = activeTaskTimer
    ? tasks.find((t) => t.id === activeTaskTimer.taskId)
    : undefined;

  const isFiltered =
    filter.range !== 'monthly' ||
    filter.projectId !== 'all' ||
    filter.priority !== 'all' ||
    filter.status !== 'all' ||
    filter.category !== 'all';

  const resetFilters = () => {
    setFilter({
      range: 'monthly',
      customStart: '',
      customEnd: todayStr,
      projectId: 'all',
      priority: 'all',
      status: 'all',
      category: 'all',
    });
    setPage(1);
  };

  const handleLogManualSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = sessionTaskId || tasks[0]?.id;
    if (!targetId) return;
    const startIso = new Date(`${sessionDate}T${sessionStartTime}:00`).toISOString();
    let endDate = new Date(`${sessionDate}T${sessionEndTime}:00`);
    const startDateObj = new Date(`${sessionDate}T${sessionStartTime}:00`);
    if (endDate.getTime() <= startDateObj.getTime()) {
      endDate = new Date(startDateObj.getTime() + 15 * 60000);
    }
    await logTaskTimeSession({
      taskId: targetId,
      sessionStart: startIso,
      sessionEnd: endDate.toISOString(),
      source: 'manual',
      note: sessionNote.trim() || undefined,
    });
    setSessionNote('');
    setShowLogSessionForm(false);
  };

  // SVG Geometry for Daily Line Chart
  const maxDailyVal = Math.max(
    1,
    ...report.dailySeries.map((d) => Math.max(d.completedCount, d.createdCount))
  );
  const svgW = 540;
  const svgH = 150;
  const padX = 16;
  const padY = 16;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const linePoints = report.dailySeries.map((pt, idx) => {
    const x =
      report.dailySeries.length === 1
        ? padX + plotW / 2
        : padX + (idx / (report.dailySeries.length - 1)) * plotW;
    const yComp = padY + plotH - (pt.completedCount / maxDailyVal) * plotH;
    const yCreat = padY + plotH - (pt.createdCount / maxDailyVal) * plotH;
    return { x, yComp, yCreat, pt };
  });

  const polylineComp = linePoints.map((p) => `${p.x.toFixed(1)},${p.yComp.toFixed(1)}`).join(' ');
  const areaComp =
    linePoints.length > 0
      ? `M ${linePoints[0].x.toFixed(1)},${padY + plotH} ${linePoints
          .map((p) => `L ${p.x.toFixed(1)},${p.yComp.toFixed(1)}`)
          .join(' ')} L ${linePoints[linePoints.length - 1].x.toFixed(1)},${padY + plotH} Z`
      : '';

  const maxWeeklyComp = Math.max(1, ...report.weeklySeries.map((w) => w.completedCount));

  // Donut segments
  const donutSegments = useMemo(() => {
    const circumference = 2 * Math.PI * 36;
    let offset = 0;
    return report.priorityDistribution.map((item) => {
      const length = report.totalTasks > 0 ? (item.count / report.totalTasks) * circumference : 0;
      const seg = {
        ...item,
        dashArray: `${length.toFixed(2)} ${circumference.toFixed(2)}`,
        dashOffset: -offset,
      };
      offset += length;
      return seg;
    });
  }, [report.priorityDistribution, report.totalTasks]);

  const plannedSeries =
    plannedChartGroupBy === 'priority'
      ? report.plannedVsActualByPriority
      : report.plannedVsActualByProject;
  const maxPlannedOrActual = Math.max(
    1,
    ...plannedSeries.map((p) => Math.max(p.plannedMinutes, p.actualMinutes))
  );

  const selectedHeatmapCell =
    selectedHeatmapCellDate
      ? report.consistencyHeatmap.find((c) => c.date === selectedHeatmapCellDate) || null
      : null;

  const projectMap = new Map(careerProjects.map((p) => [p.id, p.title]));

  return (
    <section aria-label="Task analytics workspace" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Live Timer Banner if active */}
      {activeTaskTimer && activeTimerTask && (
        <div
          className="card card-sm"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap',
            borderColor: 'var(--accent-border)',
            backgroundColor: 'var(--accent-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Timer size={16} color="var(--accent-light)" />
            <div style={{ fontSize: '12.5px' }}>
              <strong>Active Time Tracking:</strong> {activeTimerTask.title}{' '}
              <span style={{ color: 'var(--text-muted)' }}>
                (started {new Date(activeTaskTimer.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
              </span>
            </div>
          </div>
          <button type="button" onClick={() => stopTaskTimer()} className="btn btn-primary btn-sm">
            <Square size={12} /> Stop &amp; Save Session
          </button>
        </div>
      )}

      {/* Filter & Action Header */}
      <div className="card card-sm" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Filter size={13} color="var(--accent-light)" />
            <span className="section-eyebrow">ANALYTICS FILTERS · {report.dateWindow.label.toUpperCase()}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {tasks.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (!sessionTaskId && tasks[0]) setSessionTaskId(tasks[0].id);
                  setShowLogSessionForm((p) => !p);
                }}
                className="btn btn-secondary btn-sm"
              >
                <Plus size={12} /> Log Work Session
              </button>
            )}
            {isFiltered && (
              <button type="button" onClick={resetFilters} className="btn btn-ghost btn-sm">
                <RotateCcw size={12} /> Reset Filters
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <select
            aria-label="Analytics date range"
            className="input"
            style={{ width: 'auto', fontSize: '12px', padding: '5px 10px' }}
            value={filter.range}
            onChange={(e) => {
              setFilter((prev) => ({ ...prev, range: e.target.value as AnalyticsDateRangePreset }));
              setPage(1);
            }}
          >
            <option value="daily">Daily (Today)</option>
            <option value="weekly">Weekly (Last 7 Days)</option>
            <option value="monthly">Monthly (Last 30 Days)</option>
            <option value="quarterly">Quarterly (Last 90 Days)</option>
            <option value="all">All Time</option>
            <option value="custom">Custom Date Range</option>
          </select>

          {filter.range === 'custom' && (
            <>
              <input
                type="date"
                aria-label="Custom start date"
                className="input"
                style={{ width: 'auto', fontSize: '12px', padding: '4px 8px' }}
                value={filter.customStart || ''}
                onChange={(e) => {
                  setFilter((prev) => ({ ...prev, customStart: e.target.value }));
                  setPage(1);
                }}
              />
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>to</span>
              <input
                type="date"
                aria-label="Custom end date"
                className="input"
                style={{ width: 'auto', fontSize: '12px', padding: '4px 8px' }}
                value={filter.customEnd || todayStr}
                onChange={(e) => {
                  setFilter((prev) => ({ ...prev, customEnd: e.target.value }));
                  setPage(1);
                }}
              />
            </>
          )}

          <select
            aria-label="Analytics project filter"
            className="input"
            style={{ width: 'auto', fontSize: '12px', padding: '5px 10px', maxWidth: '185px' }}
            value={filter.projectId}
            onChange={(e) => {
              setFilter((prev) => ({ ...prev, projectId: e.target.value }));
              setPage(1);
            }}
          >
            <option value="all">All Projects</option>
            <option value="unassigned">Unassigned / General</option>
            {careerProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Analytics priority filter"
            className="input"
            style={{ width: 'auto', fontSize: '12px', padding: '5px 10px' }}
            value={filter.priority}
            onChange={(e) => {
              setFilter((prev) => ({ ...prev, priority: e.target.value as Priority | 'all' }));
              setPage(1);
            }}
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            aria-label="Analytics status filter"
            className="input"
            style={{ width: 'auto', fontSize: '12px', padding: '5px 10px' }}
            value={filter.status}
            onChange={(e) => {
              setFilter((prev) => ({ ...prev, status: e.target.value as TaskStatus | 'all' }));
              setPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="backlog">Backlog</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>

          <select
            aria-label="Analytics category filter"
            className="input"
            style={{ width: 'auto', fontSize: '12px', padding: '5px 10px' }}
            value={filter.category}
            onChange={(e) => {
              setFilter((prev) => ({ ...prev, category: e.target.value }));
              setPage(1);
            }}
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        {/* Manual Time Session Logger */}
        {showLogSessionForm && tasks.length > 0 && (
          <form
            onSubmit={handleLogManualSession}
            style={{
              marginTop: '6px',
              padding: '10px 12px',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-default)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              alignItems: 'flex-end',
            }}
          >
            <div style={{ flex: '1 1 180px' }}>
              <label className="label">Task</label>
              <select
                aria-label="Session task"
                className="input"
                value={sessionTaskId || tasks[0]?.id || ''}
                onChange={(e) => setSessionTaskId(e.target.value)}
              >
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                aria-label="Session date"
                className="input"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Start</label>
              <input
                type="time"
                aria-label="Session start time"
                className="input"
                value={sessionStartTime}
                onChange={(e) => setSessionStartTime(e.target.value)}
              />
            </div>
            <div>
              <label className="label">End</label>
              <input
                type="time"
                aria-label="Session end time"
                className="input"
                value={sessionEndTime}
                onChange={(e) => setSessionEndTime(e.target.value)}
              />
            </div>
            <div style={{ flex: '1 1 140px' }}>
              <label className="label">Note (optional)</label>
              <input
                type="text"
                aria-label="Session note"
                className="input"
                placeholder="Work log details..."
                value={sessionNote}
                onChange={(e) => setSessionNote(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              Save Session
            </button>
          </form>
        )}
      </div>

      {/* Empty state if zero matching historical data */}
      {report.totalTasks === 0 && report.sessionCount === 0 ? (
        <div className="card" style={{ padding: '28px 20px' }}>
          <EmptyState
            illustration="tasks"
            badge="No Historical Records"
            title="Insufficient task analytics data for this selection"
            description="No tasks or tracked work sessions match your active date and filter criteria. Create tasks, record completion timestamps, or log focus sessions to populate real metrics."
            action={
              isFiltered ? (
                <button type="button" className="btn btn-primary btn-sm" onClick={resetFilters}>
                  Reset Filters
                </button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          {/* 7 Core Analytics KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div className="card card-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-eyebrow">TASKS COMPLETED</span>
                <MetricTooltipBadge formula="Count of completed tasks within active window and filters." />
              </div>
              <div className="font-tabular" style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px', color: 'var(--status-success)' }}>
                {report.completedTasks}
                <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-muted)' }}> / {report.totalTasks}</span>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {report.sessionCount} tracked time session{report.sessionCount === 1 ? '' : 's'}
              </div>
            </div>

            <div className="card card-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-eyebrow">ACTIVE TASKS</span>
                <MetricTooltipBadge formula="Incomplete, non-archived tasks in scope." />
              </div>
              <div className="font-tabular" style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px' }}>
                {report.activeTasks}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Planned effort: {formatMinutesLabel(report.plannedMinutes)}
              </div>
            </div>

            <div className="card card-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-eyebrow">OVERDUE TASKS</span>
                <MetricTooltipBadge formula="Overdue Rate = Overdue incomplete tasks / Total incomplete tasks × 100." />
              </div>
              <div
                className="font-tabular"
                style={{
                  fontSize: '22px',
                  fontWeight: 800,
                  marginTop: '6px',
                  color: report.overdueTasks > 0 ? 'var(--status-danger)' : 'var(--status-success)',
                }}
              >
                {report.overdueTasks}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {report.overduePercentage !== null ? `${report.overduePercentage}% of incomplete` : 'No incomplete tasks'}
              </div>
            </div>

            <div className="card card-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-eyebrow">COMPLETION RATE</span>
                <MetricTooltipBadge formula="Completion Rate = Completed tasks / Total tasks × 100." />
              </div>
              <div className="font-tabular" style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px', color: 'var(--accent-light)' }}>
                {report.completionRate !== null ? `${report.completionRate}%` : 'N/A'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {report.consistency.activeDays}/{report.consistency.windowDays} active days
              </div>
            </div>

            <div className="card card-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-eyebrow">AVG COMPLETION TIME</span>
                <MetricTooltipBadge formula="Mean duration from task start (startDate or createdAt) to completedAt." />
              </div>
              <div className="font-tabular" style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px' }}>
                {report.avgCompletionHours !== null
                  ? report.avgCompletionHours >= 24
                    ? `${Math.round((report.avgCompletionHours / 24) * 10) / 10}d`
                    : report.avgCompletionHours >= 1
                    ? `${report.avgCompletionHours}h`
                    : `${report.avgCompletionMinutes}m`
                  : 'N/A'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {report.completionTimeSampleCount > 0
                  ? `${report.completionTimeSampleCount} timestamped completion${report.completionTimeSampleCount === 1 ? '' : 's'}`
                  : 'Needs completedAt timestamps'}
              </div>
            </div>

            <div className="card card-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-eyebrow">ESTIMATION ACCURACY</span>
                <MetricTooltipBadge formula="Mean(1 - |actual - estimated| / max(actual, estimated)) on tasks with both values." />
              </div>
              <div className="font-tabular" style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px', color: 'var(--status-warning)' }}>
                {report.estimationAccuracyPct !== null ? `${report.estimationAccuracyPct}%` : 'N/A'}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                {report.estimationSampleCount > 0
                  ? `${report.estimationBiasPct! >= 0 ? '+' : ''}${report.estimationBiasPct}% bias (${report.estimationSampleCount} tasks)`
                  : 'Track time on estimated tasks'}
              </div>
            </div>

            <div className="card card-sm">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-eyebrow">ACTUAL WORKLOAD</span>
                <MetricTooltipBadge formula="Total logged session & actual work time vs estimated duration." />
              </div>
              <div className="font-tabular" style={{ fontSize: '22px', fontWeight: 800, marginTop: '6px' }}>
                {formatMinutesLabel(report.actualMinutes)}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Streak: {report.consistency.currentStreakDays}d · Variance:{' '}
                {report.workloadVarianceMinutes >= 0 ? '+' : ''}
                {formatMinutesLabel(Math.abs(report.workloadVarianceMinutes))}
              </div>
            </div>
          </div>

          {/* Section 6: Performance Trends Comparison */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <TrendingUp size={15} color="var(--accent-light)" />
                  <span style={{ fontWeight: 700, fontSize: '14px' }}>Performance Trends &amp; Period Comparison</span>
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {comparison.currentLabel} vs {comparison.previousLabel}
                </div>
              </div>

              <div style={{ display: 'inline-flex', backgroundColor: 'var(--bg-subtle)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-default)' }}>
                {(
                  [
                    { id: 'week', label: 'Week vs Prev' },
                    { id: 'month', label: 'Month vs Prev' },
                    { id: 'quarter', label: 'Quarter vs Prev' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setComparisonMode(m.id)}
                    className="btn btn-sm"
                    style={{
                      backgroundColor: comparisonMode === m.id ? 'var(--bg-surface)' : 'transparent',
                      color: comparisonMode === m.id ? 'var(--text-primary)' : 'var(--text-muted)',
                      border: 'none',
                      padding: '4px 10px',
                      fontSize: '11.5px',
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
              {comparison.metrics.map((m) => {
                const isPositiveMove =
                  m.direction === 'flat'
                    ? null
                    : m.higherIsBetter
                    ? m.direction === 'up'
                    : m.direction === 'down';
                const badgeColor =
                  isPositiveMove === null
                    ? 'var(--text-muted)'
                    : isPositiveMove
                    ? 'var(--status-success)'
                    : 'var(--status-danger)';
                const Icon =
                  m.direction === 'up' ? ArrowUpRight : m.direction === 'down' ? ArrowDownRight : Minus;
                return (
                  <div
                    key={m.key}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      backgroundColor: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                    }}
                  >
                    <span className="section-eyebrow">{m.label}</span>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '8px' }}>
                      <span className="font-tabular" style={{ fontSize: '19px', fontWeight: 800 }}>
                        {m.current !== null ? `${m.current}${m.unit === '%' ? '%' : m.unit === 'min' ? 'm' : ''}` : 'N/A'}
                      </span>
                      <span
                        className="font-tabular"
                        style={{
                          fontSize: '11.5px',
                          fontWeight: 700,
                          color: badgeColor,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '2px',
                        }}
                      >
                        <Icon size={13} />
                        {m.absoluteChange === null
                          ? '—'
                          : `${m.absoluteChange > 0 ? '+' : ''}${m.absoluteChange}${m.unit === '%' ? 'pp' : m.unit === 'min' ? 'm' : ''}`}
                        {m.percentageChange !== null ? ` (${m.percentageChange > 0 ? '+' : ''}${m.percentageChange}%)` : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Prior period:{' '}
                      {m.previous !== null
                        ? `${m.previous}${m.unit === '%' ? '%' : m.unit === 'min' ? 'm' : ''}`
                        : 'No records'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 4: Data Visualizations Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '14px' }}>
            {/* Chart 1: Daily Task Completion Line Chart */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div>
                  <span className="section-eyebrow">DAILY COMPLETION VELOCITY</span>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>Daily Completed Tasks (Line)</div>
                </div>
                {hoveredDayIndex !== null && linePoints[hoveredDayIndex] && (
                  <span className="badge badge-silver font-tabular" style={{ fontSize: '11px' }}>
                    {linePoints[hoveredDayIndex].pt.label}: {linePoints[hoveredDayIndex].pt.completedCount} done ·{' '}
                    {linePoints[hoveredDayIndex].pt.trackedMinutes}m
                  </span>
                )}
              </div>

              <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: '165px', overflow: 'visible' }} role="img" aria-label="Daily task completion line chart">
                <defs>
                  <linearGradient id="dailyCompArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <line x1={padX} y1={padY + plotH} x2={padX + plotW} y2={padY + plotH} stroke="var(--border-default)" strokeWidth="1" />
                {areaComp && <path d={areaComp} fill="url(#dailyCompArea)" />}
                {polylineComp && (
                  <polyline
                    fill="none"
                    stroke="var(--accent-primary)"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={polylineComp}
                  />
                )}
                {linePoints.map((p, idx) => (
                  <g key={p.pt.date}>
                    <circle
                      cx={p.x}
                      cy={p.yComp}
                      r={hoveredDayIndex === idx ? 5 : 3}
                      fill="var(--accent-light)"
                      stroke="var(--bg-surface)"
                      strokeWidth="1.5"
                      style={{ cursor: 'pointer' }}
                      onMouseEnter={() => setHoveredDayIndex(idx)}
                      onMouseLeave={() => setHoveredDayIndex(null)}
                      onClick={() => setHoveredDayIndex(idx)}
                    >
                      <title>{`${p.pt.date}: ${p.pt.completedCount} completed, ${p.pt.trackedMinutes}m tracked`}</title>
                    </circle>
                  </g>
                ))}
              </svg>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-muted)' }}>
                <span>{report.dailySeries[0]?.label}</span>
                <span>{report.dailySeries[Math.floor(report.dailySeries.length / 2)]?.label}</span>
                <span>{report.dailySeries[report.dailySeries.length - 1]?.label}</span>
              </div>
            </div>

            {/* Chart 2: Weekly Productivity Bar Chart */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div>
                  <span className="section-eyebrow">WEEKLY THROUGHPUT</span>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>Weekly Productivity (Bar)</div>
                </div>
                {hoveredWeekIndex !== null && report.weeklySeries[hoveredWeekIndex] && (
                  <span className="badge badge-silver font-tabular" style={{ fontSize: '11px' }}>
                    Wk {report.weeklySeries[hoveredWeekIndex].label}: {report.weeklySeries[hoveredWeekIndex].completedCount} done ·{' '}
                    {formatMinutesLabel(report.weeklySeries[hoveredWeekIndex].trackedMinutes)}
                  </span>
                )}
              </div>

              <div
                role="img"
                aria-label="Weekly productivity bar chart"
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${report.weeklySeries.length}, 1fr)`,
                  alignItems: 'end',
                  gap: '8px',
                  height: '165px',
                  paddingTop: '14px',
                  borderBottom: '1px solid var(--border-default)',
                }}
              >
                {report.weeklySeries.map((wk, idx) => {
                  const barPct = Math.round((wk.completedCount / maxWeeklyComp) * 100);
                  const active = hoveredWeekIndex === idx;
                  return (
                    <button
                      key={wk.weekStart}
                      type="button"
                      onMouseEnter={() => setHoveredWeekIndex(idx)}
                      onMouseLeave={() => setHoveredWeekIndex(null)}
                      onClick={() => setHoveredWeekIndex(idx)}
                      title={`Week of ${wk.weekStart}: ${wk.completedCount} completed, ${wk.trackedMinutes}m tracked`}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        height: '100%',
                        backgroundColor: 'transparent',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        gap: '4px',
                      }}
                    >
                      <span className="font-tabular" style={{ fontSize: '10.5px', fontWeight: 700, color: active ? 'var(--accent-light)' : 'var(--text-secondary)' }}>
                        {wk.completedCount}
                      </span>
                      <div
                        style={{
                          width: '100%',
                          maxWidth: '30px',
                          height: `${Math.max(6, barPct * 1.15)}px`,
                          borderRadius: '6px 6px 2px 2px',
                          backgroundColor: active ? 'var(--accent-light)' : 'var(--accent-primary)',
                          opacity: wk.completedCount === 0 ? 0.2 : 0.9,
                          transition: 'all 0.15s ease',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${report.weeklySeries.length}, 1fr)`, gap: '8px', textAlign: 'center', fontSize: '10px', color: 'var(--text-muted)' }}>
                {report.weeklySeries.map((wk) => (
                  <span key={wk.weekStart}>{wk.label}</span>
                ))}
              </div>
            </div>

            {/* Chart 3: Priority Distribution Donut Chart */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <span className="section-eyebrow">PRIORITY MIX</span>
                <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>Priority Distribution (Donut · Click to Filter)</div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '18px', flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', width: '124px', height: '124px', flexShrink: 0 }}>
                  <svg viewBox="0 0 100 100" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }} role="img" aria-label="Priority distribution donut chart">
                    <circle cx="50" cy="50" r="36" fill="none" stroke="var(--bg-subtle)" strokeWidth="14" />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.priority}
                        cx="50"
                        cy="50"
                        r="36"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={selectedPrioritySlice === seg.priority ? 17 : 14}
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        style={{ cursor: 'pointer', transition: 'stroke-width 0.15s ease' }}
                        onMouseEnter={() => setSelectedPrioritySlice(seg.priority)}
                        onMouseLeave={() => setSelectedPrioritySlice(null)}
                        onClick={() =>
                          setFilter((prev) => ({
                            ...prev,
                            priority: prev.priority === seg.priority ? 'all' : seg.priority,
                          }))
                        }
                      >
                        <title>{`${seg.label}: ${seg.count} tasks (${seg.pct}%)`}</title>
                      </circle>
                    ))}
                  </svg>
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                    }}
                  >
                    <span className="font-tabular" style={{ fontSize: '18px', fontWeight: 800 }}>
                      {selectedPrioritySlice
                        ? report.priorityDistribution.find((d) => d.priority === selectedPrioritySlice)?.count ?? 0
                        : report.totalTasks}
                    </span>
                    <span style={{ fontSize: '9.5px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                      {selectedPrioritySlice || 'Total'}
                    </span>
                  </div>
                </div>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '150px' }}>
                  {report.priorityBreakdown.map((item) => {
                    const color = report.priorityDistribution.find((d) => d.priority === item.priority)?.color || '#94a3b8';
                    return (
                      <button
                        key={item.priority}
                        type="button"
                        onClick={() =>
                          setFilter((prev) => ({
                            ...prev,
                            priority: prev.priority === item.priority ? 'all' : item.priority,
                          }))
                        }
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          backgroundColor: filter.priority === item.priority ? 'var(--bg-elevated)' : 'transparent',
                          border: '1px solid transparent',
                          borderColor: filter.priority === item.priority ? 'var(--accent-border)' : 'transparent',
                          borderRadius: '6px',
                          padding: '4px 6px',
                          cursor: 'pointer',
                          fontSize: '12px',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                          <span style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: color }} />
                          {item.label}
                        </span>
                        <span className="font-tabular" style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {item.completed}/{item.total} ({item.completionRate !== null ? `${item.completionRate}%` : '—'})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Chart 4: Planned vs Actual Time Comparison */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <span className="section-eyebrow">WORKLOAD CALIBRATION</span>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>Planned vs Actual Time</div>
                </div>
                <div style={{ display: 'inline-flex', backgroundColor: 'var(--bg-subtle)', padding: '2px', borderRadius: '6px', border: '1px solid var(--border-default)' }}>
                  {(['priority', 'project'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPlannedChartGroupBy(mode)}
                      className="btn btn-sm"
                      style={{
                        border: 'none',
                        padding: '2px 8px',
                        fontSize: '11px',
                        backgroundColor: plannedChartGroupBy === mode ? 'var(--bg-surface)' : 'transparent',
                        color: plannedChartGroupBy === mode ? 'var(--text-primary)' : 'var(--text-muted)',
                      }}
                    >
                      {mode === 'priority' ? 'By Priority' : 'By Project'}
                    </button>
                  ))}
                </div>
              </div>

              <div role="img" aria-label="Planned versus actual duration comparison chart" style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                {plannedSeries.map((row) => {
                  const plannedPct = Math.round((row.plannedMinutes / maxPlannedOrActual) * 100);
                  const actualPct = Math.round((row.actualMinutes / maxPlannedOrActual) * 100);
                  return (
                    <div key={row.key} style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '11.5px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 600 }}>{row.label}</span>
                        <span className="font-tabular" style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                          Est {formatMinutesLabel(row.plannedMinutes)} vs Act {formatMinutesLabel(row.actualMinutes)}
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <div style={{ height: '6px', borderRadius: '4px', backgroundColor: 'var(--bg-subtle)', overflow: 'hidden' }}>
                          <div style={{ width: `${plannedPct}%`, height: '100%', backgroundColor: 'var(--text-muted)', opacity: 0.6 }} />
                        </div>
                        <div style={{ height: '6px', borderRadius: '4px', backgroundColor: 'var(--bg-subtle)', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${actualPct}%`,
                              height: '100%',
                              backgroundColor:
                                row.actualMinutes > row.plannedMinutes && row.plannedMinutes > 0
                                  ? 'var(--status-warning)'
                                  : 'var(--accent-primary)',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: '14px', fontSize: '10.5px', color: 'var(--text-muted)' }}>
                <span>■ Top bar: Planned Est.</span>
                <span>■ Bottom bar: Tracked Actual</span>
              </div>
            </div>

            {/* Chart 5: Project Completion Horizontal Bar Chart */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <span className="section-eyebrow">PROJECT EXECUTION</span>
                <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>Project Completion (Horizontal Bar · Click to Filter)</div>
              </div>

              {report.projectBreakdown.length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No project groups in current selection.</div>
              ) : (
                <div role="img" aria-label="Project completion horizontal bar chart" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {report.projectBreakdown.map((proj) => {
                    const pct = proj.completionRate ?? 0;
                    const active = filter.projectId === proj.projectId;
                    return (
                      <button
                        key={proj.projectId}
                        type="button"
                        onClick={() => {
                          setFilter((prev) => ({
                            ...prev,
                            projectId: prev.projectId === proj.projectId ? 'all' : proj.projectId,
                          }));
                          setPage(1);
                        }}
                        style={{
                          backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                          border: '1px solid',
                          borderColor: active ? 'var(--accent-border)' : 'transparent',
                          borderRadius: '8px',
                          padding: '6px 8px',
                          textAlign: 'left',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
                          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{proj.projectTitle}</span>
                          <span className="font-tabular" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {proj.completed}/{proj.total} ({pct}%) · {formatMinutesLabel(proj.actualMinutes)}
                          </span>
                        </div>
                        <div className="progress-track">
                          <div className="progress-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Chart 6: Completion Consistency Calendar Heatmap */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div>
                  <span className="section-eyebrow">12-WEEK EXECUTION CADENCE</span>
                  <div style={{ fontSize: '13px', fontWeight: 700, marginTop: '2px' }}>Completion Consistency (Calendar Heatmap)</div>
                </div>
                {selectedHeatmapCell && (
                  <span className="badge badge-silver font-tabular" style={{ fontSize: '11px' }}>
                    {selectedHeatmapCell.date}: {selectedHeatmapCell.completedCount} done · {selectedHeatmapCell.trackedMinutes}m
                  </span>
                )}
              </div>

              <div
                role="img"
                aria-label="Task completion consistency calendar heatmap"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '28px repeat(12, minmax(12px, 1fr))',
                  gap: '4px',
                  alignItems: 'center',
                }}
              >
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((dayLabel, wd) => (
                  <React.Fragment key={dayLabel}>
                    <span style={{ fontSize: '9.5px', color: 'var(--text-muted)' }}>{wd % 2 === 0 ? dayLabel : ''}</span>
                    {Array.from({ length: 12 }).map((_, wk) => {
                      const cell = report.consistencyHeatmap.find(
                        (c) => c.weekIndex === wk && c.weekdayIndex === wd
                      );
                      if (!cell) return <span key={wk} />;
                      const bgMap = [
                        'var(--bg-subtle)',
                        'rgba(16, 185, 129, 0.25)',
                        'rgba(16, 185, 129, 0.48)',
                        'rgba(16, 185, 129, 0.72)',
                        'var(--accent-primary)',
                      ];
                      return (
                        <button
                          key={cell.date}
                          type="button"
                          onMouseEnter={() => setSelectedHeatmapCellDate(cell.date)}
                          onClick={() => setSelectedHeatmapCellDate(cell.date)}
                          aria-label={`${cell.date}: ${cell.completedCount} completed, ${cell.trackedMinutes}m tracked`}
                          title={`${cell.date}: ${cell.completedCount} completed · ${cell.trackedMinutes}m tracked`}
                          style={{
                            width: '100%',
                            aspectRatio: '1 / 1',
                            minHeight: '12px',
                            borderRadius: '3px',
                            border:
                              selectedHeatmapCellDate === cell.date
                                ? '1px solid var(--text-primary)'
                                : '1px solid var(--border-subtle)',
                            backgroundColor: bgMap[cell.intensity],
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        />
                      );
                    })}
                  </React.Fragment>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '10.5px', color: 'var(--text-muted)' }}>
                <span>
                  {report.consistency.bestWeekday
                    ? `Peak weekday: ${report.consistency.bestWeekday}`
                    : 'Log completions to surface weekday cadence'}
                </span>
                <span>Less ■ ■ ■ ■ More</span>
              </div>
            </div>
          </div>

          {/* Section 5: Productivity Insights */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={15} color="var(--accent-light)" />
              <span style={{ fontWeight: 700, fontSize: '14px' }}>Productivity Intelligence &amp; Observations</span>
              <span className="badge badge-silver" style={{ fontSize: '10.5px' }}>
                Observed facts separated from hypotheses
              </span>
            </div>

            {report.insights.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Insufficient historical task density for behavioral insights (complete or track at least 3–4 dated tasks across periods to unlock empirical observations).
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
                {report.insights.map((ins) => {
                  const accent =
                    ins.tone === 'positive'
                      ? 'var(--status-success)'
                      : ins.tone === 'warning'
                      ? 'var(--status-warning)'
                      : 'var(--accent-primary)';
                  return (
                    <div
                      key={ins.id}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--bg-elevated)',
                        border: '1px solid var(--border-default)',
                        borderLeft: `3px solid ${accent}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '5px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontWeight: 700, fontSize: '12.5px' }}>{ins.title}</span>
                        {ins.metricBadge && (
                          <span className="badge badge-silver font-tabular" style={{ fontSize: '10px' }}>
                            {ins.metricBadge}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                        <strong>Observed:</strong> {ins.observedFact}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                        {ins.possibleExplanation}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 9: Paginated Task & Time-Log Breakdown Table */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Layers size={14} color="var(--accent-light)" />
                <span style={{ fontWeight: 700, fontSize: '13.5px' }}>
                  Detailed Task Execution Breakdown ({report.filteredTasks.length})
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px' }}>
                <span className="font-tabular" style={{ color: 'var(--text-muted)' }}>
                  Page {safePage} of {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-default)', textAlign: 'left', color: 'var(--text-muted)', fontSize: '11px' }}>
                    <th style={{ padding: '6px 8px' }}>Task</th>
                    <th style={{ padding: '6px 8px' }}>Project</th>
                    <th style={{ padding: '6px 8px' }}>Priority</th>
                    <th style={{ padding: '6px 8px' }}>Status</th>
                    <th style={{ padding: '6px 8px' }}>Est / Actual</th>
                    <th style={{ padding: '6px 8px' }}>Due / Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTasks.map((t) => (
                    <tr key={t.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      <td style={{ padding: '7px 8px', fontWeight: 600 }}>{t.title}</td>
                      <td style={{ padding: '7px 8px', color: 'var(--text-secondary)' }}>
                        {t.careerProjectId ? projectMap.get(t.careerProjectId) || 'Project' : '—'}
                      </td>
                      <td style={{ padding: '7px 8px', textTransform: 'capitalize' }}>{t.priority}</td>
                      <td style={{ padding: '7px 8px' }}>{t.isCompleted ? 'completed' : t.status}</td>
                      <td className="font-tabular" style={{ padding: '7px 8px' }}>
                        {t.estimatedDuration ? `${t.estimatedDuration}m` : '—'} / {t.actualDuration ? `${t.actualDuration}m` : '0m'}
                      </td>
                      <td className="font-tabular" style={{ padding: '7px 8px', color: 'var(--text-muted)' }}>
                        {t.isCompleted && t.completedAt
                          ? `Done ${t.completedAt.slice(0, 10)}`
                          : t.dueDate
                          ? `Due ${t.dueDate}`
                          : 'No date'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
