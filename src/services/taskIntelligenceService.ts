import { toLocalDateString } from '../lib/dates';
import type {
  AcademicSubject,
  CareerProject,
  EveningReview,
  Goal,
  Habit,
  ObsidianNote,
  Priority,
  Task,
  TimetableSlot,
} from '../types';
import { buildRagCorpus, retrieveRelevantContext } from './ragService';

export interface PriorityWeightsConfig {
  deadlineProximity: number; // default 25%
  importance: number;        // default 18%
  urgency: number;           // default 14%
  estimatedTime: number;     // default 8%
  projectImportance: number; // default 10%
  dependencies: number;      // default 10%
  overdueDuration: number;   // default 8%
  userPriority: number;      // default 7%
}

export const DEFAULT_PRIORITY_WEIGHTS: PriorityWeightsConfig = {
  deadlineProximity: 25,
  importance: 18,
  urgency: 14,
  estimatedTime: 8,
  projectImportance: 10,
  dependencies: 10,
  overdueDuration: 8,
  userPriority: 7,
};

export interface SmartPriorityFactor {
  key: keyof PriorityWeightsConfig;
  label: string;
  rawScore: number; // 0-100 normalized
  weightPct: number; // normalized weight summing to 100
  weightedPoints: number;
  reason: string;
}

export interface SmartPriorityResult {
  taskId: string;
  score: number; // 0-100
  recommendedPriority: Priority;
  effectivePriority: Priority;
  isOverridden: boolean;
  factors: SmartPriorityFactor[];
  explanation: string;
  blocksCount: number;
  blockedByCount: number;
  canPostponeSafely: boolean;
}

export interface SmartPriorityOverview {
  recommendedNext: { task: Task; smart: SmartPriorityResult } | null;
  topThree: Array<{ task: Task; smart: SmartPriorityResult }>;
  deadlineWarnings: Array<{ task: Task; smart: SmartPriorityResult; warning: string }>;
  completeBeforeOthers: Array<{ task: Task; smart: SmartPriorityResult; reason: string }>;
  safeToPostpone: Array<{ task: Task; smart: SmartPriorityResult; reason: string }>;
  distribution: Record<Priority, number> & { total: number };
}

export interface DeadlineRiskItem {
  id: string;
  taskId: string;
  taskTitle: string;
  severity: 'critical' | 'warning';
  kind: 'overdue' | 'dependency_inversion' | 'day_overload' | 'effort_squeeze';
  reason: string;
  dueDate?: string;
}

export interface SmartScheduleSuggestion {
  taskId: string;
  taskTitle: string;
  suggestedDate: string;
  suggestedTime: string;
  estimatedDuration: number;
  reason: string;
}

export interface WorkloadDayBucket {
  date: string;
  label: string;
  taskCount: number;
  taskMinutes: number;
  classMinutes: number;
  totalMinutes: number;
  capacityPct: number;
  overloaded: boolean;
}

export interface OverdueAnalysisResult {
  count: number;
  totalEstimatedMinutes: number;
  avgDaysOverdue: number;
  blockedCount: number;
  oldestTask?: Task;
  byCategory: Array<{ category: string; count: number }>;
}

export interface TaskRecommendation {
  id: string;
  title: string;
  rationale: string;
  sourceModule: 'goals' | 'academics' | 'review' | 'dependencies' | 'projects';
  actionType: 'focus_task' | 'create_task' | 'schedule_task';
  taskId?: string;
  suggestedTask?: {
    title: string;
    priority: Priority;
    category: string;
    dueDate: string;
    estimatedDuration?: number;
    academicSubjectId?: string;
    goalId?: string;
  };
}

export interface TaskIntelligenceContext {
  tasks: Task[];
  goals: Goal[];
  careerProjects: CareerProject[];
  academicSubjects: AcademicSubject[];
  timetableSlots: TimetableSlot[];
  eveningReviews: EveningReview[];
  obsidianNotes: ObsidianNote[];
  habits?: Habit[];
}

const USER_PRIORITY_SCALE: Record<Priority, number> = {
  critical: 100,
  high: 75,
  medium: 45,
  low: 15,
};

export function normalizeWeightsTo100(weights: PriorityWeightsConfig): PriorityWeightsConfig {
  const keys: Array<keyof PriorityWeightsConfig> = [
    'deadlineProximity',
    'importance',
    'urgency',
    'estimatedTime',
    'projectImportance',
    'dependencies',
    'overdueDuration',
    'userPriority',
  ];
  const rawSum = keys.reduce((s, k) => s + Math.max(0, weights[k] || 0), 0);
  if (rawSum <= 0) return { ...DEFAULT_PRIORITY_WEIGHTS };

  const scaled = keys.map((k) => Math.round((Math.max(0, weights[k] || 0) / rawSum) * 100));
  const diff = 100 - scaled.reduce((a, b) => a + b, 0);
  if (diff !== 0) {
    const maxIdx = scaled.indexOf(Math.max(...scaled));
    scaled[maxIdx] = Math.max(0, scaled[maxIdx] + diff);
  }

  return {
    deadlineProximity: scaled[0],
    importance: scaled[1],
    urgency: scaled[2],
    estimatedTime: scaled[3],
    projectImportance: scaled[4],
    dependencies: scaled[5],
    overdueDuration: scaled[6],
    userPriority: scaled[7],
  };
}

export function loadPriorityWeights(): PriorityWeightsConfig {
  try {
    const raw = localStorage.getItem('lifeos_task_priority_weights');
    if (!raw) return DEFAULT_PRIORITY_WEIGHTS;
    return normalizeWeightsTo100({ ...DEFAULT_PRIORITY_WEIGHTS, ...JSON.parse(raw) });
  } catch {
    return DEFAULT_PRIORITY_WEIGHTS;
  }
}

export function savePriorityWeights(weights: PriorityWeightsConfig): void {
  try {
    localStorage.setItem(
      'lifeos_task_priority_weights',
      JSON.stringify(normalizeWeightsTo100(weights))
    );
  } catch {
    // ignore storage errors
  }
}

export function classifyPriorityScore(score: number): Priority {
  if (score >= 75) return 'critical';
  if (score >= 55) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

/**
 * Evaluates a single task across all 8 normalized (0-100) prioritization factors.
 * Missing metadata yields 0 rather than artificial inflation.
 */
export function computeSmartPriority(
  task: Task,
  ctx: TaskIntelligenceContext,
  todayStr: string,
  rawWeights: PriorityWeightsConfig = DEFAULT_PRIORITY_WEIGHTS
): SmartPriorityResult {
  const weights = normalizeWeightsTo100(rawWeights);
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();

  // 1. Deadline Proximity (0-100)
  let deadlineScore = 0;
  let deadlineReason = 'No deadline specified';
  let daysDiff: number | null = null;
  if (task.dueDate) {
    const dueMs = new Date(`${task.dueDate}T00:00:00`).getTime();
    daysDiff = Math.round((dueMs - todayMs) / 86400000);
    if (daysDiff < 0) {
      deadlineScore = 100;
      deadlineReason = `Deadline passed (${task.dueDate})`;
    } else if (daysDiff === 0) {
      deadlineScore = 94;
      deadlineReason = 'Due today';
    } else if (daysDiff === 1) {
      deadlineScore = 82;
      deadlineReason = 'Due tomorrow';
    } else if (daysDiff <= 3) {
      deadlineScore = 66;
      deadlineReason = `Due in ${daysDiff} days`;
    } else if (daysDiff <= 7) {
      deadlineScore = 45;
      deadlineReason = `Due in ${daysDiff} days`;
    } else if (daysDiff <= 14) {
      deadlineScore = 25;
      deadlineReason = `Due in ${daysDiff} days`;
    } else {
      deadlineScore = 10;
      deadlineReason = `Due ${task.dueDate}`;
    }
  }

  // 2. Task Importance (0-100) — Goal, Academic threshold, or milestone importance
  const linkedGoal = task.goalId ? ctx.goals.find((g) => g.id === task.goalId) : undefined;
  const linkedSub = task.academicSubjectId
    ? ctx.academicSubjects.find((s) => s.id === task.academicSubjectId)
    : undefined;
  let importanceScore = 0;
  let importanceReason = 'No linked goal or critical milestone';
  if (linkedGoal) {
    importanceScore = USER_PRIORITY_SCALE[linkedGoal.priority] ?? 45;
    if (linkedGoal.status === 'at-risk') importanceScore = Math.min(100, importanceScore + 15);
    if (task.milestoneId) importanceScore = Math.min(100, importanceScore + 10);
    importanceReason = `Supports ${linkedGoal.priority} goal "${linkedGoal.title}"`;
  } else if (linkedSub && linkedSub.totalClasses > 0) {
    const attPct = (linkedSub.attendedClasses / linkedSub.totalClasses) * 100;
    importanceScore = attPct < linkedSub.targetAttendancePercentage ? 85 : 45;
    importanceReason = `Linked to ${linkedSub.code} (${attPct.toFixed(0)}% attendance)`;
  } else if (task.description || (task.subtasks?.length || 0) > 0) {
    importanceScore = Math.min(60, 20 + (task.subtasks?.length || 0) * 10);
    importanceReason = `${task.subtasks?.length || 0} structured subtask(s)`;
  }

  // 3. Task Urgency (0-100) — Time-boxing, active work, or imminent effort window
  let urgencyScore = 0;
  let urgencyReason = 'No immediate time constraint';
  const isInProgress = task.status === 'in_progress' || task.status === 'in-progress';
  if (task.dueDate === todayStr && task.dueTime) {
    urgencyScore = 95;
    urgencyReason = `Time-boxed today at ${task.dueTime}`;
  } else if (task.dueDate === todayStr) {
    urgencyScore = isInProgress ? 85 : 75;
    urgencyReason = isInProgress ? 'In progress & due today' : 'Scheduled for today';
  } else if (daysDiff !== null && daysDiff < 0) {
    urgencyScore = 95;
    urgencyReason = 'Immediate overdue attention required';
  } else if (isInProgress) {
    urgencyScore = 60;
    urgencyReason = 'Currently in progress';
  } else if (daysDiff !== null && daysDiff <= 2) {
    urgencyScore = 52;
    urgencyReason = `Approaching window (${daysDiff}d left)`;
  }

  // 4. Estimated Completion Time (0-100) — Missing duration yields 0
  let estimatedTimeScore = 0;
  let estimatedTimeReason = 'No duration estimate';
  if (task.estimatedDuration && task.estimatedDuration > 0) {
    if (task.estimatedDuration <= 25) {
      estimatedTimeScore = 75;
      estimatedTimeReason = `${task.estimatedDuration}m quick win`;
    } else if (task.estimatedDuration <= 60) {
      estimatedTimeScore = 60;
      estimatedTimeReason = `${task.estimatedDuration}m focused block`;
    } else {
      estimatedTimeScore = daysDiff !== null && daysDiff <= 2 ? 88 : 42;
      estimatedTimeReason = `${task.estimatedDuration}m heavy effort`;
    }
  }

  // 5. Project Importance (0-100) — Missing project yields 0
  const linkedProject = task.careerProjectId
    ? ctx.careerProjects.find((p) => p.id === task.careerProjectId)
    : undefined;
  let projectScore = 0;
  let projectReason = 'No linked project';
  if (linkedProject) {
    if (linkedProject.featured) {
      projectScore = 100;
      projectReason = `Featured project "${linkedProject.title}"`;
    } else if (linkedProject.status === 'in-progress') {
      projectScore = 75;
      projectReason = `Active project "${linkedProject.title}"`;
    } else if (linkedProject.status === 'idea') {
      projectScore = 35;
      projectReason = `Early-stage project "${linkedProject.title}"`;
    } else {
      projectScore = 10;
      projectReason = `Completed project "${linkedProject.title}"`;
    }
  }

  // 6. Dependency Relationships (0-100)
  const taskMap = new Map(ctx.tasks.map((t) => [t.id, t]));
  const openBlockers = (task.dependsOnTaskIds || []).filter((id) => {
    const dep = taskMap.get(id);
    return dep && !dep.isCompleted;
  });
  const unblocksCount = ctx.tasks.filter(
    (t) => !t.isCompleted && !t.isArchived && t.dependsOnTaskIds?.includes(task.id)
  ).length;

  let depScore = 0;
  let depReason = 'No dependency links';
  if (openBlockers.length > 0 && unblocksCount === 0) {
    depScore = 10;
    depReason = `Blocked by ${openBlockers.length} unfinished task${openBlockers.length > 1 ? 's' : ''}`;
  } else if (openBlockers.length > 0 && unblocksCount > 0) {
    depScore = 35;
    depReason = `Unblocks ${unblocksCount}, but blocked by ${openBlockers.length}`;
  } else if (unblocksCount >= 2) {
    depScore = 100;
    depReason = `Blocks ${unblocksCount} other tasks`;
  } else if (unblocksCount === 1) {
    depScore = 75;
    depReason = 'Blocks 1 other task';
  }

  // 7. Overdue Duration (0-100)
  let overdueScore = 0;
  let overdueReason = 'Not overdue';
  if (daysDiff !== null && daysDiff < 0) {
    const lateDays = Math.abs(daysDiff);
    if (lateDays >= 7) overdueScore = 100;
    else if (lateDays >= 4) overdueScore = 90;
    else if (lateDays >= 2) overdueScore = 75;
    else overdueScore = 55;
    overdueReason = `${lateDays} day${lateDays > 1 ? 's' : ''} overdue`;
  } else if (task.isOverdue) {
    overdueScore = 65;
    overdueReason = 'Marked overdue';
  }

  // 8. User-Defined Priority (0-100)
  const userBase = task.isPriorityOverridden && task.priorityOverride
    ? USER_PRIORITY_SCALE[task.priorityOverride]
    : USER_PRIORITY_SCALE[task.priority] ?? 45;
  const userScore = task.isPriorityOverridden ? Math.min(100, userBase + 5) : userBase;
  const userReason = task.isPriorityOverridden
    ? `Manual override: ${task.priorityOverride || task.priority}`
    : `User priority: ${task.priority}`;

  const rawFactors: Array<{
    key: keyof PriorityWeightsConfig;
    label: string;
    rawScore: number;
    weightPct: number;
    reason: string;
  }> = [
    { key: 'deadlineProximity', label: 'Deadline Proximity', rawScore: deadlineScore, weightPct: weights.deadlineProximity, reason: deadlineReason },
    { key: 'importance', label: 'Task Importance', rawScore: importanceScore, weightPct: weights.importance, reason: importanceReason },
    { key: 'urgency', label: 'Task Urgency', rawScore: urgencyScore, weightPct: weights.urgency, reason: urgencyReason },
    { key: 'estimatedTime', label: 'Estimated Time', rawScore: estimatedTimeScore, weightPct: weights.estimatedTime, reason: estimatedTimeReason },
    { key: 'projectImportance', label: 'Project Importance', rawScore: projectScore, weightPct: weights.projectImportance, reason: projectReason },
    { key: 'dependencies', label: 'Dependencies', rawScore: depScore, weightPct: weights.dependencies, reason: depReason },
    { key: 'overdueDuration', label: 'Overdue Duration', rawScore: overdueScore, weightPct: weights.overdueDuration, reason: overdueReason },
    { key: 'userPriority', label: 'User Priority', rawScore: userScore, weightPct: weights.userPriority, reason: userReason },
  ];

  const factors: SmartPriorityFactor[] = rawFactors.map((f) => ({
    ...f,
    weightedPoints: Number(((f.rawScore * f.weightPct) / 100).toFixed(2)),
  }));

  const rawTotal = Math.min(
    100,
    Math.max(0, Math.round(factors.reduce((sum, f) => sum + f.weightedPoints, 0)))
  );

  // Blocked tasks cannot outrank ready critical tasks unless manually overridden
  const score = openBlockers.length > 0 && !task.isPriorityOverridden
    ? Math.min(rawTotal, 64)
    : rawTotal;

  const recommendedPriority = classifyPriorityScore(score);
  const isOverridden = Boolean(task.isPriorityOverridden);
  const effectivePriority = isOverridden && task.priorityOverride ? task.priorityOverride : task.priority;

  const activeReasons = [...factors]
    .filter((f) => f.rawScore > 0)
    .sort((a, b) => b.weightedPoints - a.weightedPoints)
    .slice(0, 2)
    .map((f) => f.reason);

  const explanation =
    activeReasons.length > 0
      ? activeReasons.join(' · ')
      : 'Low urgency — no deadline, project, or dependency pressure';

  const canPostponeSafely =
    score < 30 &&
    unblocksCount === 0 &&
    overdueScore === 0 &&
    (daysDiff === null || daysDiff > 7);

  return {
    taskId: task.id,
    score,
    recommendedPriority,
    effectivePriority,
    isOverridden,
    factors,
    explanation,
    blocksCount: unblocksCount,
    blockedByCount: openBlockers.length,
    canPostponeSafely,
  };
}

/**
 * Generates Top 3 tasks, deadline warnings, dependency-first advice, and safe-to-postpone items.
 */
export function generateSmartPriorityOverview(
  ctx: TaskIntelligenceContext,
  todayStr: string,
  weights: PriorityWeightsConfig = DEFAULT_PRIORITY_WEIGHTS
): SmartPriorityOverview {
  const openTasks = ctx.tasks.filter((t) => !t.isCompleted && !t.isArchived);
  const scored = openTasks
    .map((task) => ({
      task,
      smart: computeSmartPriority(task, ctx, todayStr, weights),
    }))
    .sort((a, b) => {
      // Unblocked tasks precede blocked tasks on tie
      if (a.smart.blockedByCount === 0 && b.smart.blockedByCount > 0 && Math.abs(a.smart.score - b.smart.score) < 12) {
        return -1;
      }
      if (b.smart.blockedByCount === 0 && a.smart.blockedByCount > 0 && Math.abs(a.smart.score - b.smart.score) < 12) {
        return 1;
      }
      return b.smart.score - a.smart.score;
    });

  const readyOrTop = scored.filter((x) => x.smart.blockedByCount === 0);
  const topThree = (readyOrTop.length >= 3 ? readyOrTop : scored).slice(0, 3);

  const distribution: SmartPriorityOverview['distribution'] = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    total: scored.length,
  };
  for (const item of scored) {
    distribution[item.smart.recommendedPriority] += 1;
  }

  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const deadlineWarnings = scored
    .filter(({ task }) => {
      if (task.isOverdue) return true;
      if (!task.dueDate) return false;
      const diff = Math.round((new Date(`${task.dueDate}T00:00:00`).getTime() - todayMs) / 86400000);
      return diff <= 2;
    })
    .slice(0, 5)
    .map(({ task, smart }) => {
      const diff = task.dueDate
        ? Math.round((new Date(`${task.dueDate}T00:00:00`).getTime() - todayMs) / 86400000)
        : -1;
      const warning =
        diff < 0 || task.isOverdue
          ? `Overdue (${task.dueDate || 'past due'})`
          : diff === 0
          ? `Due today${task.dueTime ? ` at ${task.dueTime}` : ''}`
          : `Due in ${diff} day${diff > 1 ? 's' : ''}`;
      return { task, smart, warning };
    });

  const completeBeforeOthers = scored
    .filter(({ smart }) => smart.blocksCount > 0 && smart.blockedByCount === 0)
    .slice(0, 4)
    .map(({ task, smart }) => ({
      task,
      smart,
      reason: `Complete "${task.title}" first because it blocks ${smart.blocksCount} other task${smart.blocksCount > 1 ? 's' : ''}${
        task.dueDate ? ` and is due ${task.dueDate === todayStr ? 'today' : task.dueDate}` : ''
      }.`,
    }));

  const safeToPostpone = scored
    .filter(({ smart }) => smart.canPostponeSafely)
    .slice(0, 4)
    .map(({ task, smart }) => ({
      task,
      smart,
      reason: `Score ${smart.score}/100 · No urgent deadline and blocks 0 tasks.`,
    }));

  return {
    recommendedNext: topThree[0] || null,
    topThree,
    deadlineWarnings,
    completeBeforeOthers,
    safeToPostpone,
    distribution,
  };
}

/**
 * Detects real deadline, dependency-inversion, and daily overload risks.
 */
export function detectDeadlineRisks(
  tasks: Task[],
  todayStr: string
): DeadlineRiskItem[] {
  const risks: DeadlineRiskItem[] = [];
  const openTasks = tasks.filter((t) => !t.isCompleted && !t.isArchived);
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const minutesByDate = new Map<string, Task[]>();

  for (const t of openTasks) {
    if (t.dueDate) {
      const list = minutesByDate.get(t.dueDate) || [];
      list.push(t);
      minutesByDate.set(t.dueDate, list);
    }

    if (t.isOverdue || (t.dueDate && t.dueDate < todayStr)) {
      risks.push({
        id: `risk-overdue-${t.id}`,
        taskId: t.id,
        taskTitle: t.title,
        severity: 'critical',
        kind: 'overdue',
        dueDate: t.dueDate,
        reason: `Past due (${t.dueDate || 'overdue flag'}) — reschedule or execute immediately.`,
      });
    }

    if (t.dueDate && t.dependsOnTaskIds?.length) {
      for (const depId of t.dependsOnTaskIds) {
        const blocker = taskMap.get(depId);
        if (blocker && !blocker.isCompleted && blocker.dueDate && blocker.dueDate > t.dueDate) {
          risks.push({
            id: `risk-dep-${t.id}-${blocker.id}`,
            taskId: t.id,
            taskTitle: t.title,
            severity: 'warning',
            kind: 'dependency_inversion',
            dueDate: t.dueDate,
            reason: `Due ${t.dueDate}, but blocker "${blocker.title}" isn't due until ${blocker.dueDate}.`,
          });
        }
      }
    }
  }

  for (const [date, dayTasks] of minutesByDate.entries()) {
    const totalMins = dayTasks.reduce((sum, t) => sum + (t.estimatedDuration || 30), 0);
    if (totalMins > 360) {
      risks.push({
        id: `risk-overload-${date}`,
        taskId: dayTasks[0].id,
        taskTitle: `${dayTasks.length} tasks on ${date}`,
        severity: totalMins > 480 ? 'critical' : 'warning',
        kind: 'day_overload',
        dueDate: date,
        reason: `${Math.round((totalMins / 60) * 10) / 10}h of tasks scheduled on ${date} exceeds 6h capacity.`,
      });
    }
  }

  return risks;
}

/**
 * Computes 7-day workload capacity combining tasks and academic timetable slots.
 */
export function analyzeWorkload(
  tasks: Task[],
  timetableSlots: TimetableSlot[],
  todayStr: string,
  dailyCapacityMinutes = 360
): WorkloadDayBucket[] {
  const base = new Date(`${todayStr}T00:00:00`);
  const buckets: WorkloadDayBucket[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(d.getDate() + i);
    const iso = toLocalDateString(d);
    const dayOfWeek = d.getDay() === 0 ? 7 : d.getDay();

    const dayTasks = tasks.filter((t) => !t.isCompleted && !t.isArchived && t.dueDate === iso);
    const taskMinutes = dayTasks.reduce((sum, t) => sum + (t.estimatedDuration || 30), 0);

    const dayClasses = timetableSlots.filter((s) => s.dayOfWeek === dayOfWeek);
    const classMinutes = dayClasses.reduce((sum, slot) => {
      const [sh, sm] = slot.startTime.split(':').map(Number);
      const [eh, em] = slot.endTime.split(':').map(Number);
      const diff = eh * 60 + em - (sh * 60 + sm);
      return sum + (diff > 0 ? diff : 60);
    }, 0);

    const totalMinutes = taskMinutes + classMinutes;
    const capacityPct = Math.round((totalMinutes / dailyCapacityMinutes) * 100);

    buckets.push({
      date: iso,
      label: i === 0 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }),
      taskCount: dayTasks.length,
      taskMinutes,
      classMinutes,
      totalMinutes,
      capacityPct,
      overloaded: totalMinutes > dailyCapacityMinutes,
    });
  }

  return buckets;
}

export function analyzeOverdueTasks(tasks: Task[], todayStr: string): OverdueAnalysisResult {
  const overdue = tasks.filter(
    (t) => !t.isCompleted && !t.isArchived && (t.isOverdue || (t.dueDate && t.dueDate < todayStr))
  );
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  let totalDays = 0;
  let totalMinutes = 0;
  let blockedCount = 0;
  const catCounts = new Map<string, number>();

  for (const t of overdue) {
    totalMinutes += t.estimatedDuration || 30;
    if (t.dueDate) {
      const diff = Math.max(1, Math.round((todayMs - new Date(`${t.dueDate}T00:00:00`).getTime()) / 86400000));
      totalDays += diff;
    } else {
      totalDays += 1;
    }
    const hasOpenBlocker = (t.dependsOnTaskIds || []).some((id) => {
      const b = taskMap.get(id);
      return b && !b.isCompleted;
    });
    if (hasOpenBlocker) blockedCount += 1;

    const cat = t.category || 'General';
    catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
  }

  const oldestTask = [...overdue].sort((a, b) =>
    (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99')
  )[0];

  return {
    count: overdue.length,
    totalEstimatedMinutes: totalMinutes,
    avgDaysOverdue: overdue.length > 0 ? Number((totalDays / overdue.length).toFixed(1)) : 0,
    blockedCount,
    oldestTask,
    byCategory: Array.from(catCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count),
  };
}

/**
 * Proposes concrete schedule slots for unscheduled or overdue tasks based on lowest-load days.
 */
export function generateSmartScheduleSlots(
  ctx: TaskIntelligenceContext,
  todayStr: string,
  weights: PriorityWeightsConfig = DEFAULT_PRIORITY_WEIGHTS
): SmartScheduleSuggestion[] {
  const candidates = ctx.tasks
    .filter(
      (t) =>
        !t.isCompleted &&
        !t.isArchived &&
        (!t.dueDate || t.isOverdue || t.dueDate < todayStr)
    )
    .map((t) => ({ task: t, smart: computeSmartPriority(t, ctx, todayStr, weights) }))
    .sort((a, b) => b.smart.score - a.smart.score)
    .slice(0, 6);

  if (candidates.length === 0) return [];

  const buckets = analyzeWorkload(ctx.tasks, ctx.timetableSlots, todayStr);
  const simulatedMinutes = new Map(buckets.map((b) => [b.date, b.totalMinutes]));
  const suggestions: SmartScheduleSuggestion[] = [];

  for (const { task, smart } of candidates) {
    const sortedDays = [...buckets].sort(
      (a, b) => (simulatedMinutes.get(a.date) || 0) - (simulatedMinutes.get(b.date) || 0)
    );
    const chosenDay = sortedDays[0];
    const currentMins = simulatedMinutes.get(chosenDay.date) || 0;
    const dur = task.estimatedDuration || 30;
    simulatedMinutes.set(chosenDay.date, currentMins + dur);

    const existingTimes = new Set(
      ctx.tasks
        .filter((t) => t.dueDate === chosenDay.date && t.dueTime)
        .map((t) => t.dueTime!)
    );
    const slotHours = ['09:00', '11:00', '14:00', '16:30', '19:00'];
    const suggestedTime = slotHours.find((h) => !existingTimes.has(h)) || '10:00';

    suggestions.push({
      taskId: task.id,
      taskTitle: task.title,
      suggestedDate: chosenDay.date,
      suggestedTime,
      estimatedDuration: dur,
      reason: `Smart score ${smart.score} · ${chosenDay.label} has lowest load (${Math.round((currentMins / 60) * 10) / 10}h).`,
    });
  }

  return suggestions;
}

/**
 * Generates cross-module task recommendations from live Goals, Academics, Reviews, and Dependencies.
 */
export function generateTaskRecommendations(
  ctx: TaskIntelligenceContext,
  todayStr: string
): TaskRecommendation[] {
  const recs: TaskRecommendation[] = [];
  const activeTitlesLower = new Set(
    ctx.tasks.filter((t) => !t.isCompleted && !t.isArchived).map((t) => t.title.toLowerCase())
  );

  const unblocking = ctx.tasks
    .filter((t) => !t.isCompleted && !t.isArchived)
    .map((t) => ({
      task: t,
      unblocks: ctx.tasks.filter((d) => !d.isCompleted && d.dependsOnTaskIds?.includes(t.id)).length,
    }))
    .filter((x) => x.unblocks > 0)
    .sort((a, b) => b.unblocks - a.unblocks)[0];

  if (unblocking) {
    recs.push({
      id: `rec-unblock-${unblocking.task.id}`,
      title: `Unblock ${unblocking.unblocks} downstream task(s): "${unblocking.task.title}"`,
      rationale: 'Completing this blocker removes friction for dependent tasks.',
      sourceModule: 'dependencies',
      actionType: 'focus_task',
      taskId: unblocking.task.id,
    });
  }

  const lowSub = ctx.academicSubjects.find(
    (s) =>
      s.totalClasses > 0 &&
      (s.attendedClasses / s.totalClasses) * 100 < s.targetAttendancePercentage &&
      !ctx.tasks.some((t) => !t.isCompleted && t.academicSubjectId === s.id)
  );
  if (lowSub) {
    const pct = ((lowSub.attendedClasses / lowSub.totalClasses) * 100).toFixed(1);
    recs.push({
      id: `rec-sub-${lowSub.id}`,
      title: `Create recovery session for ${lowSub.code} (${pct}% attendance)`,
      rationale: `${lowSub.name} is below the ${lowSub.targetAttendancePercentage}% target and has no active tasks.`,
      sourceModule: 'academics',
      actionType: 'create_task',
      suggestedTask: {
        title: `Review ${lowSub.code} lecture notes & attend next class`,
        priority: 'high',
        category: 'Academics',
        dueDate: todayStr,
        estimatedDuration: 45,
        academicSubjectId: lowSub.id,
      },
    });
  }

  const latestReview = [...ctx.eveningReviews].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (latestReview) {
    const missingPriority = latestReview.tomorrowPriorities.find(
      (p) => p.trim() && !activeTitlesLower.has(p.trim().toLowerCase())
    );
    if (missingPriority) {
      recs.push({
        id: `rec-rev-${latestReview.id}`,
        title: `Import review priority: "${missingPriority.trim()}"`,
        rationale: `Captured in your ${latestReview.date} Evening Review but not yet in your active task queue.`,
        sourceModule: 'review',
        actionType: 'create_task',
        suggestedTask: {
          title: missingPriority.trim(),
          priority: 'high',
          category: 'General',
          dueDate: todayStr,
          estimatedDuration: 45,
        },
      });
    }
  }

  const orphanGoal = ctx.goals.find(
    (g) =>
      !g.isArchived &&
      g.status !== 'completed' &&
      (g.priority === 'critical' || g.priority === 'high') &&
      !ctx.tasks.some((t) => !t.isCompleted && t.goalId === g.id)
  );
  if (orphanGoal) {
    const nextMilestone = orphanGoal.milestones.find((m) => !m.isCompleted);
    recs.push({
      id: `rec-goal-${orphanGoal.id}`,
      title: `Add next action for goal "${orphanGoal.title}"`,
      rationale: `Your ${orphanGoal.priority} goal (${orphanGoal.progress}%) currently has no open tasks.`,
      sourceModule: 'goals',
      actionType: 'create_task',
      suggestedTask: {
        title: nextMilestone ? nextMilestone.title : `Advance ${orphanGoal.title}`,
        priority: orphanGoal.priority,
        category: orphanGoal.category || 'Personal',
        dueDate: todayStr,
        estimatedDuration: 45,
        goalId: orphanGoal.id,
      },
    });
  }

  return recs;
}

export interface TaskBreakdownResult {
  steps: string[];
  source: 'gemini' | 'local-engine';
  explanation: string;
}

export async function generateTaskBreakdown(
  taskInput: {
    title: string;
    description?: string;
    notes?: string;
    category?: string;
    estimatedDuration?: number;
  },
  ctx: TaskIntelligenceContext,
  geminiApiKey?: string
): Promise<TaskBreakdownResult> {
  const corpus = buildRagCorpus({
    obsidianNotes: ctx.obsidianNotes,
    tasks: ctx.tasks,
    goals: ctx.goals,
    academicSubjects: ctx.academicSubjects,
    careerProjects: ctx.careerProjects,
    eveningReviews: ctx.eveningReviews,
  });
  const related = retrieveRelevantContext(
    `${taskInput.title} ${taskInput.description || ''} ${taskInput.category || ''}`,
    corpus,
    3
  );

  if (geminiApiKey && geminiApiKey.trim()) {
    try {
      const contextLines = related
        .map((r) => `- [${r.document.sourceType}] ${r.document.title}: ${r.snippet}`)
        .join('\n');
      const prompt = [
        `Break down the following task into 3 to 5 concise, concrete, actionable subtasks.`,
        `Return ONLY a JSON array of strings, with no markdown fences.`,
        `Task: ${taskInput.title}`,
        taskInput.description ? `Description: ${taskInput.description}` : '',
        taskInput.notes ? `Notes: ${taskInput.notes}` : '',
        taskInput.estimatedDuration ? `Estimated Duration: ${taskInput.estimatedDuration} minutes` : '',
        contextLines ? `Related Personal OS Context:\n${contextLines}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          geminiApiKey.trim()
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const rawText: string =
          data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
        const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        if (Array.isArray(parsed)) {
          const steps = parsed
            .map((s) => String(s).trim())
            .filter(Boolean)
            .slice(0, 6);
          if (steps.length > 0) {
            return {
              steps,
              source: 'gemini',
              explanation: 'Generated via connected Gemini API grounded in your task & RAG context.',
            };
          }
        }
      }
    } catch {
      // Fall through cleanly to local structural decomposition
    }
  }

  const steps: string[] = [];
  const rawDetails = [taskInput.description, taskInput.notes].filter(Boolean).join('\n');
  const extractedLines = rawDetails
    .split(/[\n.;]+/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter((l) => l.length >= 6 && l.length <= 90);

  for (const line of extractedLines.slice(0, 3)) {
    steps.push(line);
  }

  if (steps.length === 0) {
    steps.push(`Scope deliverables & acceptance criteria for "${taskInput.title}"`);
    if (related.length > 0) {
      steps.push(`Review linked context: ${related[0].document.title}`);
    }
    const mins = taskInput.estimatedDuration || 45;
    if (mins >= 45) {
      steps.push(`Execute core implementation block (${Math.round(mins * 0.6)}m)`);
    } else {
      steps.push(`Complete core action (${mins}m sprint)`);
    }
    steps.push(`Verify output and mark complete`);
  }

  return {
    steps: steps.slice(0, 5),
    source: 'local-engine',
    explanation: geminiApiKey?.trim()
      ? 'Gemini API unavailable; decomposed locally from task context & RAG matches.'
      : 'Local structural breakdown from task metadata & RAG matches (add Gemini API key in System Integrations for LLM generation).',
  };
}
