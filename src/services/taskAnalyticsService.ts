import { toLocalDateString, todayLocal } from '../lib/dates';
import type { CareerProject, Priority, Task, TaskStatus, TaskTimeSession } from '../types';

export type AnalyticsDateRangePreset =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'all'
  | 'custom';

export type TrendComparisonMode = 'week' | 'month' | 'quarter';

export interface TaskAnalyticsFilter {
  range: AnalyticsDateRangePreset;
  customStart?: string;
  customEnd?: string;
  projectId: string; // 'all' | 'unassigned' | projectId
  priority: Priority | 'all';
  status: TaskStatus | 'all';
  category: string; // 'all' | category
}

export interface PriorityBreakdownItem {
  priority: Priority;
  label: string;
  total: number;
  completed: number;
  active: number;
  overdue: number;
  completionRate: number | null;
  plannedMinutes: number;
  actualMinutes: number;
}

export interface ProjectProductivityItem {
  projectId: string;
  projectTitle: string;
  total: number;
  completed: number;
  active: number;
  overdue: number;
  completionRate: number | null;
  plannedMinutes: number;
  actualMinutes: number;
  trackedSessions: number;
}

export interface DailyCompletionPoint {
  date: string;
  label: string;
  completedCount: number;
  createdCount: number;
  trackedMinutes: number;
}

export interface WeeklyProductivityPoint {
  weekStart: string;
  weekEnd: string;
  label: string;
  completedCount: number;
  overdueCount: number;
  trackedMinutes: number;
}

export interface PlannedVsActualPoint {
  key: string;
  label: string;
  plannedMinutes: number;
  actualMinutes: number;
  varianceMinutes: number;
}

export interface HeatmapCell {
  date: string;
  label: string;
  weekdayIndex: number; // 0=Mon..6=Sun
  weekIndex: number;
  completedCount: number;
  trackedMinutes: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface PeriodDeltaMetric {
  key: string;
  label: string;
  unit: 'tasks' | '%' | 'min';
  current: number | null;
  previous: number | null;
  absoluteChange: number | null;
  percentageChange: number | null;
  direction: 'up' | 'down' | 'flat';
  higherIsBetter: boolean;
}

export interface PeriodComparisonResult {
  mode: TrendComparisonMode;
  currentLabel: string;
  previousLabel: string;
  metrics: PeriodDeltaMetric[];
  hasHistoricalData: boolean;
}

export interface ProductivityInsight {
  id: string;
  tone: 'positive' | 'warning' | 'neutral';
  title: string;
  observedFact: string;
  possibleExplanation: string;
  metricBadge?: string;
}

export interface TaskAnalyticsReport {
  dateWindow: { startDate: string | null; endDate: string; label: string };
  totalTasks: number;
  completedTasks: number;
  activeTasks: number;
  overdueTasks: number;
  completionRate: number | null;
  overduePercentage: number | null;
  estimationAccuracyPct: number | null;
  estimationBiasPct: number | null;
  estimationSampleCount: number;
  avgCompletionMinutes: number | null;
  avgCompletionHours: number | null;
  completionTimeSampleCount: number;
  plannedMinutes: number;
  actualMinutes: number;
  workloadVarianceMinutes: number;
  sessionCount: number;
  priorityBreakdown: PriorityBreakdownItem[];
  projectBreakdown: ProjectProductivityItem[];
  consistency: {
    activeDays: number;
    windowDays: number;
    consistencyScorePct: number | null;
    weekdayCompleted: number;
    weekendCompleted: number;
    weekdaySharePct: number | null;
    bestWeekday: string | null;
    currentStreakDays: number;
  };
  dailySeries: DailyCompletionPoint[];
  weeklySeries: WeeklyProductivityPoint[];
  priorityDistribution: Array<{
    priority: Priority;
    label: string;
    count: number;
    completedCount: number;
    pct: number;
    color: string;
  }>;
  plannedVsActualByPriority: PlannedVsActualPoint[];
  plannedVsActualByProject: PlannedVsActualPoint[];
  consistencyHeatmap: HeatmapCell[];
  insights: ProductivityInsight[];
  filteredTasks: Task[];
  filteredSessions: TaskTimeSession[];
}

const PRIORITY_META: Record<Priority, { label: string; color: string }> = {
  critical: { label: 'Critical', color: '#f43f5e' },
  high: { label: 'High', color: '#f59e0b' },
  medium: { label: 'Medium', color: '#38bdf8' },
  low: { label: 'Low', color: '#94a3b8' },
};

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function addDays(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateString(dt);
}

function parseLocalDateStartMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
}

function getMondayOfWeek(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + diffToMon);
  return toLocalDateString(dt);
}

function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function normalizeStatusValue(status: TaskStatus): string {
  if (status === 'in-progress') return 'in_progress';
  if (status === 'done') return 'completed';
  return status;
}

export function isTaskOverdueAtDate(task: Task, todayStr: string): boolean {
  if (task.isCompleted || task.isArchived) return false;
  if (task.isOverdue) return true;
  return Boolean(task.dueDate && task.dueDate < todayStr);
}

export function resolveDateWindow(
  filter: Pick<TaskAnalyticsFilter, 'range' | 'customStart' | 'customEnd'>,
  todayStr: string
): { startDate: string | null; endDate: string; label: string } {
  switch (filter.range) {
    case 'daily':
      return { startDate: todayStr, endDate: todayStr, label: 'Today' };
    case 'weekly':
      return { startDate: addDays(todayStr, -6), endDate: todayStr, label: 'Last 7 Days' };
    case 'monthly':
      return { startDate: addDays(todayStr, -29), endDate: todayStr, label: 'Last 30 Days' };
    case 'quarterly':
      return { startDate: addDays(todayStr, -89), endDate: todayStr, label: 'Last 90 Days' };
    case 'custom': {
      const start = filter.customStart && /^\d{4}-\d{2}-\d{2}$/.test(filter.customStart)
        ? filter.customStart
        : addDays(todayStr, -29);
      const end = filter.customEnd && /^\d{4}-\d{2}-\d{2}$/.test(filter.customEnd)
        ? filter.customEnd
        : todayStr;
      return start <= end
        ? { startDate: start, endDate: end, label: `${start} → ${end}` }
        : { startDate: end, endDate: start, label: `${end} → ${start}` };
    }
    case 'all':
    default:
      return { startDate: null, endDate: todayStr, label: 'All Time' };
  }
}

function getTaskReferenceDate(task: Task): string {
  if (task.isCompleted && task.completedAt) {
    return toLocalDateString(task.completedAt);
  }
  if (task.dueDate) return task.dueDate;
  if (task.startDate) return task.startDate;
  return toLocalDateString(task.createdAt);
}

function matchesNonDateFilters(task: Task, filter: TaskAnalyticsFilter): boolean {
  if (filter.projectId === 'unassigned') {
    if (task.careerProjectId) return false;
  } else if (filter.projectId !== 'all') {
    if (task.careerProjectId !== filter.projectId) return false;
  }

  if (filter.priority !== 'all' && task.priority !== filter.priority) {
    return false;
  }

  if (filter.status !== 'all') {
    const taskNorm = task.isCompleted ? 'completed' : normalizeStatusValue(task.status);
    if (taskNorm !== normalizeStatusValue(filter.status)) return false;
  }

  if (filter.category !== 'all' && task.category !== filter.category) {
    return false;
  }

  return true;
}

/**
 * Resolves total tracked duration for a task without double-counting:
 * uses max(task.actualDuration, summed logged sessions for that task).
 */
export function resolveTaskTrackedMinutes(
  task: Task,
  sessionsByTaskId: Map<string, TaskTimeSession[]>
): number {
  const sessions = sessionsByTaskId.get(task.id) || [];
  const sessionSum = sessions.reduce((acc, s) => acc + Math.max(0, s.durationMinutes || 0), 0);
  return Math.max(task.actualDuration || 0, sessionSum);
}

/**
 * Computes comprehensive, zero-fabrication task analytics strictly from real tasks and time sessions.
 */
export function computeTaskAnalytics(
  allTasks: Task[],
  allSessions: TaskTimeSession[],
  careerProjects: CareerProject[],
  filter: TaskAnalyticsFilter,
  options?: { todayStr?: string; dayStartHour?: number }
): TaskAnalyticsReport {
  const todayStr = options?.todayStr || todayLocal(options?.dayStartHour);
  const dateWindow = resolveDateWindow(filter, todayStr);
  const projectMap = new Map(careerProjects.map((p) => [p.id, p.title]));

  // Active non-deleted tasks & sessions matching non-date filters
  const nonDeletedTasks = allTasks.filter((t) => !t.deletedAt && matchesNonDateFilters(t, filter));
  const matchingTaskIds = new Set(nonDeletedTasks.map((t) => t.id));

  const validSessionsAllDates = allSessions.filter(
    (s) => !s.deletedAt && matchingTaskIds.has(s.taskId) && s.durationMinutes > 0
  );

  // Filter sessions by selected date window
  const filteredSessions = validSessionsAllDates.filter((s) => {
    const sDate = s.localDate || toLocalDateString(s.sessionEnd || s.sessionStart);
    if (!sDate) return false;
    if (dateWindow.startDate && sDate < dateWindow.startDate) return false;
    if (sDate > dateWindow.endDate) return false;
    return true;
  });

  const sessionsByTaskInWindow = new Map<string, TaskTimeSession[]>();
  for (const s of filteredSessions) {
    const arr = sessionsByTaskInWindow.get(s.taskId) || [];
    arr.push(s);
    sessionsByTaskInWindow.set(s.taskId, arr);
  }

  const sessionsByTaskAllTime = new Map<string, TaskTimeSession[]>();
  for (const s of validSessionsAllDates) {
    const arr = sessionsByTaskAllTime.get(s.taskId) || [];
    arr.push(s);
    sessionsByTaskAllTime.set(s.taskId, arr);
  }

  // Filter tasks into date window (completed in window, created/due/start in window, or had sessions in window)
  const filteredTasks = nonDeletedTasks.filter((task) => {
    if (!dateWindow.startDate) return true;
    const completedDate = task.isCompleted && task.completedAt ? toLocalDateString(task.completedAt) : '';
    const refDate = getTaskReferenceDate(task);
    const hasSessionInWindow = sessionsByTaskInWindow.has(task.id);
    if (hasSessionInWindow) return true;
    if (completedDate && completedDate >= dateWindow.startDate && completedDate <= dateWindow.endDate) {
      return true;
    }
    if (refDate && refDate >= dateWindow.startDate && refDate <= dateWindow.endDate) {
      return true;
    }
    return false;
  });

  // Core counts (A & B)
  const totalTasks = filteredTasks.length;
  const completedList = filteredTasks.filter((t) => t.isCompleted);
  const completedTasks = completedList.length;
  const incompleteList = filteredTasks.filter((t) => !t.isCompleted && !t.isArchived);
  const activeTasks = incompleteList.length;
  const overdueTasks = incompleteList.filter((t) => isTaskOverdueAtDate(t, todayStr)).length;

  const completionRate = totalTasks > 0 ? round1((completedTasks / totalTasks) * 100) : null;
  const overduePercentage =
    activeTasks > 0 ? round1((overdueTasks / activeTasks) * 100) : null;

  // Resolve tracked minutes per task respecting date window
  const getTaskWindowActualMinutes = (t: Task): number => {
    const windowSessionMins = (sessionsByTaskInWindow.get(t.id) || []).reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );
    if (!dateWindow.startDate) {
      return resolveTaskTrackedMinutes(t, sessionsByTaskAllTime);
    }
    const allSessionMins = (sessionsByTaskAllTime.get(t.id) || []).reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );
    // Any manually entered/legacy task.actualDuration not explained by sessions is attributed when refDate is in window
    const untrackedManualDelta = Math.max(0, (t.actualDuration || 0) - allSessionMins);
    return windowSessionMins + untrackedManualDelta;
  };

  // C. Task Estimation Accuracy (strictly on tasks with BOTH estimatedDuration > 0 and tracked duration > 0)
  const estimationPairs = filteredTasks
    .map((t) => ({
      estimated: t.estimatedDuration || 0,
      actual: getTaskWindowActualMinutes(t),
    }))
    .filter((p) => p.estimated > 0 && p.actual > 0);

  let estimationAccuracyPct: number | null = null;
  let estimationBiasPct: number | null = null;
  if (estimationPairs.length > 0) {
    const accuracyScores = estimationPairs.map((p) => {
      const errorRatio = Math.abs(p.actual - p.estimated) / Math.max(p.estimated, p.actual);
      return Math.max(0, (1 - errorRatio) * 100);
    });
    estimationAccuracyPct = round1(
      accuracyScores.reduce((a, b) => a + b, 0) / accuracyScores.length
    );
    const totalEst = estimationPairs.reduce((a, p) => a + p.estimated, 0);
    const totalAct = estimationPairs.reduce((a, p) => a + p.actual, 0);
    estimationBiasPct = totalEst > 0 ? round1(((totalAct - totalEst) / totalEst) * 100) : 0;
  }

  // D. Average Completion Time (only completed tasks with valid start & completedAt timestamps)
  const completionDurationsMins: number[] = [];
  for (const t of completedList) {
    if (!t.completedAt) continue;
    const endMs = new Date(t.completedAt).getTime();
    const startMs = t.startDate
      ? parseLocalDateStartMs(t.startDate)
      : t.createdAt
      ? new Date(t.createdAt).getTime()
      : NaN;
    if (!Number.isFinite(endMs) || !Number.isFinite(startMs) || endMs < startMs) continue;
    completionDurationsMins.push((endMs - startMs) / 60000);
  }
  const avgCompletionMinutes =
    completionDurationsMins.length > 0
      ? round1(
          completionDurationsMins.reduce((a, b) => a + b, 0) / completionDurationsMins.length
        )
      : null;
  const avgCompletionHours =
    avgCompletionMinutes !== null ? round1(avgCompletionMinutes / 60) : null;

  // E. Planned vs Actual Workload
  const plannedMinutes = filteredTasks.reduce((sum, t) => sum + Math.max(0, t.estimatedDuration || 0), 0);
  const actualMinutes = filteredTasks.reduce((sum, t) => sum + getTaskWindowActualMinutes(t), 0);
  const workloadVarianceMinutes = actualMinutes - plannedMinutes;

  // F. Priority-wise Completion & Distribution
  const priorityOrder: Priority[] = ['critical', 'high', 'medium', 'low'];
  const priorityBreakdown: PriorityBreakdownItem[] = priorityOrder.map((p) => {
    const group = filteredTasks.filter((t) => t.priority === p);
    const comp = group.filter((t) => t.isCompleted).length;
    const active = group.filter((t) => !t.isCompleted && !t.isArchived).length;
    const ov = group.filter((t) => isTaskOverdueAtDate(t, todayStr)).length;
    return {
      priority: p,
      label: PRIORITY_META[p].label,
      total: group.length,
      completed: comp,
      active,
      overdue: ov,
      completionRate: group.length > 0 ? round1((comp / group.length) * 100) : null,
      plannedMinutes: group.reduce((s, t) => s + (t.estimatedDuration || 0), 0),
      actualMinutes: group.reduce((s, t) => s + getTaskWindowActualMinutes(t), 0),
    };
  });

  const priorityDistribution = priorityBreakdown.map((item) => ({
    priority: item.priority,
    label: item.label,
    count: item.total,
    completedCount: item.completed,
    pct: totalTasks > 0 ? round1((item.total / totalTasks) * 100) : 0,
    color: PRIORITY_META[item.priority].color,
  }));

  // G. Project-wise Productivity
  const projectGroupMap = new Map<string, Task[]>();
  for (const t of filteredTasks) {
    const key = t.careerProjectId || 'unassigned';
    const arr = projectGroupMap.get(key) || [];
    arr.push(t);
    projectGroupMap.set(key, arr);
  }
  const projectBreakdown: ProjectProductivityItem[] = Array.from(projectGroupMap.entries())
    .map(([pid, group]) => {
      const comp = group.filter((t) => t.isCompleted).length;
      const active = group.filter((t) => !t.isCompleted && !t.isArchived).length;
      const ov = group.filter((t) => isTaskOverdueAtDate(t, todayStr)).length;
      const trackedSessions = group.reduce(
        (sum, t) => sum + (sessionsByTaskInWindow.get(t.id)?.length || 0),
        0
      );
      return {
        projectId: pid,
        projectTitle: pid === 'unassigned' ? 'Unassigned / General' : projectMap.get(pid) || 'Linked Project',
        total: group.length,
        completed: comp,
        active,
        overdue: ov,
        completionRate: group.length > 0 ? round1((comp / group.length) * 100) : null,
        plannedMinutes: group.reduce((s, t) => s + (t.estimatedDuration || 0), 0),
        actualMinutes: group.reduce((s, t) => s + getTaskWindowActualMinutes(t), 0),
        trackedSessions,
      };
    })
    .sort((a, b) => b.total - a.total || (b.completionRate ?? 0) - (a.completionRate ?? 0));

  // Charts: Planned vs Actual
  const plannedVsActualByPriority: PlannedVsActualPoint[] = priorityBreakdown.map((p) => ({
    key: p.priority,
    label: p.label,
    plannedMinutes: p.plannedMinutes,
    actualMinutes: p.actualMinutes,
    varianceMinutes: p.actualMinutes - p.plannedMinutes,
  }));

  const plannedVsActualByProject: PlannedVsActualPoint[] = projectBreakdown.slice(0, 8).map((p) => ({
    key: p.projectId,
    label: p.projectTitle,
    plannedMinutes: p.plannedMinutes,
    actualMinutes: p.actualMinutes,
    varianceMinutes: p.actualMinutes - p.plannedMinutes,
  }));

  // Daily series & Consistency analysis
  const completionByDate = new Map<string, number>();
  const createdByDate = new Map<string, number>();
  const minutesByDate = new Map<string, number>();

  for (const t of filteredTasks) {
    if (t.isCompleted && t.completedAt) {
      const d = toLocalDateString(t.completedAt);
      if (d) completionByDate.set(d, (completionByDate.get(d) || 0) + 1);
    }
    if (t.createdAt) {
      const cd = toLocalDateString(t.createdAt);
      if (cd) createdByDate.set(cd, (createdByDate.get(cd) || 0) + 1);
    }
  }
  for (const s of filteredSessions) {
    const d = s.localDate || toLocalDateString(s.sessionEnd || s.sessionStart);
    if (d) minutesByDate.set(d, (minutesByDate.get(d) || 0) + s.durationMinutes);
  }

  // Daily line chart span: use selected window (capped at last 30 days for readability unless <=35 days)
  const lineEnd = dateWindow.endDate;
  const defaultLineStart = addDays(lineEnd, -13);
  let lineStart = dateWindow.startDate || defaultLineStart;
  const maxSpanStart = addDays(lineEnd, -44);
  if (lineStart < maxSpanStart) lineStart = maxSpanStart;

  const dailySeries: DailyCompletionPoint[] = [];
  let cursor = lineStart;
  while (cursor <= lineEnd) {
    dailySeries.push({
      date: cursor,
      label: formatShortDate(cursor),
      completedCount: completionByDate.get(cursor) || 0,
      createdCount: createdByDate.get(cursor) || 0,
      trackedMinutes: minutesByDate.get(cursor) || 0,
    });
    cursor = addDays(cursor, 1);
  }

  // Weekly Productivity Bar Chart (last 8 weeks ending at dateWindow.endDate)
  const currentMon = getMondayOfWeek(dateWindow.endDate);
  const weeklySeries: WeeklyProductivityPoint[] = [];
  for (let w = -7; w <= 0; w++) {
    const wStart = addDays(currentMon, w * 7);
    const wEnd = addDays(wStart, 6);
    let comp = 0;
    let mins = 0;
    for (let d = 0; d < 7; d++) {
      const dayStr = addDays(wStart, d);
      comp += completionByDate.get(dayStr) || 0;
      mins += minutesByDate.get(dayStr) || 0;
    }
    const ov = filteredTasks.filter(
      (t) => isTaskOverdueAtDate(t, todayStr) && t.dueDate && t.dueDate >= wStart && t.dueDate <= wEnd
    ).length;
    weeklySeries.push({
      weekStart: wStart,
      weekEnd: wEnd,
      label: formatShortDate(wStart),
      completedCount: comp,
      overdueCount: ov,
      trackedMinutes: mins,
    });
  }

  // Consistency Calendar Heatmap (last 12 weeks = 84 days up to dateWindow.endDate, aligned to Monday start)
  const heatmapStartMon = addDays(currentMon, -11 * 7);
  const heatmapRawCounts: Array<{ date: string; completedCount: number; trackedMinutes: number; weekIndex: number; weekdayIndex: number }> = [];
  let maxActivityScore = 0;
  for (let wk = 0; wk < 12; wk++) {
    for (let wd = 0; wd < 7; wd++) {
      const dStr = addDays(heatmapStartMon, wk * 7 + wd);
      const c = completionByDate.get(dStr) || 0;
      const m = minutesByDate.get(dStr) || 0;
      const score = c * 2 + (m > 0 ? 1 : 0);
      if (score > maxActivityScore) maxActivityScore = score;
      heatmapRawCounts.push({
        date: dStr,
        completedCount: c,
        trackedMinutes: m,
        weekIndex: wk,
        weekdayIndex: wd,
      });
    }
  }
  const consistencyHeatmap: HeatmapCell[] = heatmapRawCounts.map((cell) => {
    const score = cell.completedCount * 2 + (cell.trackedMinutes > 0 ? 1 : 0);
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (score > 0 && maxActivityScore > 0) {
      const ratio = score / maxActivityScore;
      if (ratio >= 0.75) intensity = 4;
      else if (ratio >= 0.5) intensity = 3;
      else if (ratio >= 0.25) intensity = 2;
      else intensity = 1;
    }
    return {
      ...cell,
      label: formatShortDate(cell.date),
      intensity,
    };
  });

  // Consistency Metrics (H)
  let weekdayCompleted = 0;
  let weekendCompleted = 0;
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  for (const [dateStr, cnt] of completionByDate.entries()) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dayIdx = new Date(y, m - 1, d).getDay();
    weekdayTotals[dayIdx] += cnt;
    if (dayIdx === 0 || dayIdx === 6) weekendCompleted += cnt;
    else weekdayCompleted += cnt;
  }
  const totalCompDated = weekdayCompleted + weekendCompleted;
  const weekdaySharePct =
    totalCompDated > 0 ? round1((weekdayCompleted / totalCompDated) * 100) : null;

  let bestWeekday: string | null = null;
  if (totalCompDated > 0) {
    let bestIdx = 0;
    for (let i = 1; i < 7; i++) {
      if (weekdayTotals[i] > weekdayTotals[bestIdx]) bestIdx = i;
    }
    bestWeekday = WEEKDAY_NAMES[bestIdx];
  }

  const windowDaysCount = dailySeries.length;
  const activeDaysInSeries = dailySeries.filter(
    (d) => d.completedCount > 0 || d.trackedMinutes > 0
  ).length;
  const consistencyScorePct =
    totalTasks > 0 && windowDaysCount > 0
      ? round1((activeDaysInSeries / windowDaysCount) * 100)
      : null;

  // Streak ending at todayStr
  let currentStreakDays = 0;
  let streakCursor = todayStr;
  for (let i = 0; i < 90; i++) {
    const hasActivity =
      (completionByDate.get(streakCursor) || 0) > 0 ||
      (minutesByDate.get(streakCursor) || 0) > 0;
    if (hasActivity) {
      currentStreakDays++;
      streakCursor = addDays(streakCursor, -1);
    } else if (i === 0) {
      // Allow yesterday to continue active streak if today hasn't logged a completion yet
      streakCursor = addDays(streakCursor, -1);
    } else {
      break;
    }
  }

  const baseReport: Omit<TaskAnalyticsReport, 'insights'> = {
    dateWindow,
    totalTasks,
    completedTasks,
    activeTasks,
    overdueTasks,
    completionRate,
    overduePercentage,
    estimationAccuracyPct,
    estimationBiasPct,
    estimationSampleCount: estimationPairs.length,
    avgCompletionMinutes,
    avgCompletionHours,
    completionTimeSampleCount: completionDurationsMins.length,
    plannedMinutes,
    actualMinutes,
    workloadVarianceMinutes,
    sessionCount: filteredSessions.length,
    priorityBreakdown,
    projectBreakdown,
    consistency: {
      activeDays: activeDaysInSeries,
      windowDays: windowDaysCount,
      consistencyScorePct,
      weekdayCompleted,
      weekendCompleted,
      weekdaySharePct,
      bestWeekday,
      currentStreakDays,
    },
    dailySeries,
    weeklySeries,
    priorityDistribution,
    plannedVsActualByPriority,
    plannedVsActualByProject,
    consistencyHeatmap,
    filteredTasks,
    filteredSessions,
  };

  const weekComparison = computePeriodComparison(
    nonDeletedTasks,
    validSessionsAllDates,
    'week',
    todayStr
  );

  const insights = generateProductivityInsights(baseReport, weekComparison, todayStr);

  return {
    ...baseReport,
    insights,
  };
}

function buildPeriodBounds(
  mode: TrendComparisonMode,
  todayStr: string
): {
  currentStart: string;
  currentEnd: string;
  previousStart: string;
  previousEnd: string;
  currentLabel: string;
  previousLabel: string;
} {
  if (mode === 'week') {
    const currentStart = getMondayOfWeek(todayStr);
    const currentEnd = addDays(currentStart, 6);
    const previousStart = addDays(currentStart, -7);
    const previousEnd = addDays(currentStart, -1);
    return {
      currentStart,
      currentEnd,
      previousStart,
      previousEnd,
      currentLabel: `This Week (${formatShortDate(currentStart)}–${formatShortDate(currentEnd)})`,
      previousLabel: `Prev Week (${formatShortDate(previousStart)}–${formatShortDate(previousEnd)})`,
    };
  }

  const [y, m] = todayStr.split('-').map(Number);
  if (mode === 'month') {
    const currentStart = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDayCurr = new Date(y, m, 0).getDate();
    const currentEnd = `${y}-${String(m).padStart(2, '0')}-${String(lastDayCurr).padStart(2, '0')}`;
    const prevDate = new Date(y, m - 2, 1);
    const py = prevDate.getFullYear();
    const pm = prevDate.getMonth() + 1;
    const prevLastDay = new Date(py, pm, 0).getDate();
    const previousStart = `${py}-${String(pm).padStart(2, '0')}-01`;
    const previousEnd = `${py}-${String(pm).padStart(2, '0')}-${String(prevLastDay).padStart(2, '0')}`;
    return {
      currentStart,
      currentEnd,
      previousStart,
      previousEnd,
      currentLabel: new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      previousLabel: prevDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
    };
  }

  // Quarter
  const qIdx = Math.floor((m - 1) / 3); // 0..3
  const qStartMonth = qIdx * 3 + 1;
  const qEndMonth = qStartMonth + 2;
  const currentStart = `${y}-${String(qStartMonth).padStart(2, '0')}-01`;
  const qEndLastDay = new Date(y, qEndMonth, 0).getDate();
  const currentEnd = `${y}-${String(qEndMonth).padStart(2, '0')}-${String(qEndLastDay).padStart(2, '0')}`;

  const prevQIdx = qIdx === 0 ? 3 : qIdx - 1;
  const prevQYear = qIdx === 0 ? y - 1 : y;
  const prevQStartMonth = prevQIdx * 3 + 1;
  const prevQEndMonth = prevQStartMonth + 2;
  const previousStart = `${prevQYear}-${String(prevQStartMonth).padStart(2, '0')}-01`;
  const prevQEndLastDay = new Date(prevQYear, prevQEndMonth, 0).getDate();
  const previousEnd = `${prevQYear}-${String(prevQEndMonth).padStart(2, '0')}-${String(prevQEndLastDay).padStart(2, '0')}`;

  return {
    currentStart,
    currentEnd,
    previousStart,
    previousEnd,
    currentLabel: `Q${qIdx + 1} ${y}`,
    previousLabel: `Q${prevQIdx + 1} ${prevQYear}`,
  };
}

function summarizeSliceForPeriod(
  tasks: Task[],
  sessions: TaskTimeSession[],
  start: string,
  end: string,
  todayStr: string
) {
  const completedInPeriod = tasks.filter((t) => {
    if (!t.isCompleted || !t.completedAt) return false;
    const d = toLocalDateString(t.completedAt);
    return d >= start && d <= end;
  });

  const periodScopeTasks = tasks.filter((t) => {
    const ref = getTaskReferenceDate(t);
    return ref >= start && ref <= end;
  });

  const sessionsInPeriod = sessions.filter((s) => {
    const d = s.localDate || toLocalDateString(s.sessionEnd || s.sessionStart);
    return d >= start && d <= end;
  });

  const completionRate =
    periodScopeTasks.length > 0
      ? round1((completedInPeriod.length / periodScopeTasks.length) * 100)
      : null;

  const trackedMinutes = sessionsInPeriod.reduce((sum, s) => sum + s.durationMinutes, 0);
  const overdueCount = periodScopeTasks.filter((t) => isTaskOverdueAtDate(t, todayStr)).length;

  return {
    completedCount: completedInPeriod.length,
    scopeTotal: periodScopeTasks.length,
    completionRate,
    trackedMinutes,
    overdueCount,
  };
}

function createDeltaMetric(
  key: string,
  label: string,
  unit: 'tasks' | '%' | 'min',
  current: number | null,
  previous: number | null,
  higherIsBetter: boolean
): PeriodDeltaMetric {
  if (current === null && previous === null) {
    return {
      key,
      label,
      unit,
      current: null,
      previous: null,
      absoluteChange: null,
      percentageChange: null,
      direction: 'flat',
      higherIsBetter,
    };
  }
  const currVal = current ?? 0;
  const prevVal = previous ?? 0;
  const absoluteChange = round1(currVal - prevVal);
  const percentageChange =
    prevVal > 0 ? round1(((currVal - prevVal) / prevVal) * 100) : null;
  const direction: 'up' | 'down' | 'flat' =
    absoluteChange > 0 ? 'up' : absoluteChange < 0 ? 'down' : 'flat';

  return {
    key,
    label,
    unit,
    current,
    previous,
    absoluteChange,
    percentageChange,
    direction,
    higherIsBetter,
  };
}

/**
 * Compares Current vs Previous Week, Month, or Quarter strictly from real timestamps.
 * Handles zero baselines and missing historical periods gracefully (percentageChange = null).
 */
export function computePeriodComparison(
  tasks: Task[],
  sessions: TaskTimeSession[],
  mode: TrendComparisonMode,
  todayStr: string = todayLocal()
): PeriodComparisonResult {
  const activeTasks = tasks.filter((t) => !t.deletedAt);
  const activeSessions = sessions.filter((s) => !s.deletedAt && s.durationMinutes > 0);
  const bounds = buildPeriodBounds(mode, todayStr);

  const curr = summarizeSliceForPeriod(
    activeTasks,
    activeSessions,
    bounds.currentStart,
    bounds.currentEnd,
    todayStr
  );
  const prev = summarizeSliceForPeriod(
    activeTasks,
    activeSessions,
    bounds.previousStart,
    bounds.previousEnd,
    todayStr
  );

  const hasHistoricalData =
    prev.scopeTotal > 0 || prev.completedCount > 0 || prev.trackedMinutes > 0;

  return {
    mode,
    currentLabel: bounds.currentLabel,
    previousLabel: bounds.previousLabel,
    hasHistoricalData,
    metrics: [
      createDeltaMetric(
        'completedTasks',
        'Completed Tasks',
        'tasks',
        curr.completedCount,
        prev.completedCount,
        true
      ),
      createDeltaMetric(
        'completionRate',
        'Completion Rate',
        '%',
        curr.completionRate,
        prev.completionRate,
        true
      ),
      createDeltaMetric(
        'trackedMinutes',
        'Tracked Focus Time',
        'min',
        curr.trackedMinutes,
        prev.trackedMinutes,
        true
      ),
      createDeltaMetric(
        'overdueCount',
        'Overdue Tasks',
        'tasks',
        curr.overdueCount,
        prev.overdueCount,
        false
      ),
    ],
  };
}

/**
 * Generates contextual productivity observations ONLY when sufficient historical records support them.
 * Explicitly separates observed empirical facts from tentative, non-causal explanations.
 */
export function generateProductivityInsights(
  report: Omit<TaskAnalyticsReport, 'insights'>,
  weekComparison: PeriodComparisonResult,
  todayStr: string
): ProductivityInsight[] {
  const insights: ProductivityInsight[] = [];
  if (report.totalTasks < 3) {
    return insights;
  }

  // 1. Week-over-week completion movement
  const compDelta = weekComparison.metrics.find((m) => m.key === 'completedTasks');
  if (
    compDelta &&
    compDelta.previous !== null &&
    compDelta.previous > 0 &&
    compDelta.percentageChange !== null &&
    Math.abs(compDelta.percentageChange) >= 10
  ) {
    const dirWord = compDelta.percentageChange > 0 ? 'more' : 'fewer';
    insights.push({
      id: 'wow-completion',
      tone: compDelta.percentageChange > 0 ? 'positive' : 'warning',
      title:
        compDelta.percentageChange > 0
          ? 'Weekly Completion Volume Increased'
          : 'Weekly Completion Volume Declined',
      observedFact: `You completed ${Math.abs(compDelta.percentageChange)}% ${dirWord} tasks this week (${compDelta.current}) compared with last week (${compDelta.previous}).`,
      possibleExplanation:
        compDelta.percentageChange > 0
          ? 'Possible factors include smaller task scope, clearer daily prioritization, or fewer external interruptions.'
          : 'Possible factors include larger task complexity, shifted deadlines, or unlogged completed work.',
      metricBadge: `${compDelta.percentageChange > 0 ? '+' : ''}${compDelta.percentageChange}% WoW`,
    });
  }

  // 2. Estimation calibration observation (requires >= 2 tasks with both est & actual)
  if (report.estimationSampleCount >= 2 && report.estimationBiasPct !== null) {
    if (report.estimationBiasPct > 15) {
      insights.push({
        id: 'estimation-overrun',
        tone: 'warning',
        title: 'Actual Duration Exceeds Estimates',
        observedFact: `Across ${report.estimationSampleCount} time-tracked tasks, tracked duration was ${report.estimationBiasPct}% higher than your initial estimated duration.`,
        possibleExplanation:
          'Possible explanation: initial estimates may exclude setup overhead, dependency handoffs, or debugging time. Consider adding a 15–20% buffer on similar tasks.',
        metricBadge: `+${report.estimationBiasPct}% actual vs est`,
      });
    } else if (report.estimationAccuracyPct !== null && report.estimationAccuracyPct >= 80) {
      insights.push({
        id: 'estimation-calibrated',
        tone: 'positive',
        title: 'Strong Time Estimation Calibration',
        observedFact: `Across ${report.estimationSampleCount} tracked tasks, your average estimation accuracy is ${report.estimationAccuracyPct}%.`,
        possibleExplanation:
          'Possible explanation: task scopes are well bounded or similar to previously completed work.',
        metricBadge: `${report.estimationAccuracyPct}% accuracy`,
      });
    }
  }

  // 3. Overdue task concentration (dependencies / project bottlenecks)
  if (report.overdueTasks >= 2) {
    const overdueTasks = report.filteredTasks.filter((t) => isTaskOverdueAtDate(t, todayStr));
    const depLinkedOverdue = overdueTasks.filter((t) => (t.dependsOnTaskIds?.length || 0) > 0);
    if (depLinkedOverdue.length >= Math.ceil(overdueTasks.length / 2)) {
      insights.push({
        id: 'overdue-dependencies',
        tone: 'warning',
        title: 'Overdue Tasks Concentrated in Dependency Chains',
        observedFact: `${depLinkedOverdue.length} of ${overdueTasks.length} overdue tasks list prerequisite task dependencies.`,
        possibleExplanation:
          'Possible factor: upstream blocker delays may be cascading onto downstream due dates.',
        metricBadge: `${depLinkedOverdue.length}/${overdueTasks.length} dependency-linked`,
      });
    }
  }

  // 4. Weekday vs Weekend consistency (requires >= 4 dated completions)
  const totalDatedCompletions =
    report.consistency.weekdayCompleted + report.consistency.weekendCompleted;
  if (totalDatedCompletions >= 4 && report.consistency.weekdaySharePct !== null) {
    if (report.consistency.weekdaySharePct >= 75) {
      insights.push({
        id: 'weekday-consistency',
        tone: 'neutral',
        title: 'Completion Consistency Strongest on Weekdays',
        observedFact: `${report.consistency.weekdaySharePct}% of your completed tasks (${report.consistency.weekdayCompleted} of ${totalDatedCompletions}) were finished Monday–Friday${report.consistency.bestWeekday ? `, peaking on ${report.consistency.bestWeekday}` : ''}.`,
        possibleExplanation:
          'Possible explanation: structured weekday blocks align with higher execution cadence than weekends.',
        metricBadge: `${report.consistency.weekdaySharePct}% Mon–Fri`,
      });
    } else if (report.consistency.weekendCompleted > report.consistency.weekdayCompleted) {
      insights.push({
        id: 'weekend-consistency',
        tone: 'neutral',
        title: 'Higher Completion Share on Weekends',
        observedFact: `${100 - report.consistency.weekdaySharePct}% of your completed tasks occurred on Saturday or Sunday.`,
        possibleExplanation:
          'Possible explanation: deeper uninterrupted time blocks or catch-up sprints may happen outside weekday schedules.',
        metricBadge: `${100 - report.consistency.weekdaySharePct}% Sat–Sun`,
      });
    }
  }

  return insights;
}
