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
  deadlineProximity: number; // 0-100
  importance: number;        // 0-100
  urgency: number;           // 0-100
  projectPriority: number;   // 0-100
  dependencies: number;      // 0-100
  effort: number;            // 0-100
}

export const DEFAULT_PRIORITY_WEIGHTS: PriorityWeightsConfig = {
  deadlineProximity: 30,
  importance: 20,
  urgency: 20,
  projectPriority: 12,
  dependencies: 10,
  effort: 8,
};

export interface SmartPriorityFactor {
  key: keyof PriorityWeightsConfig;
  label: string;
  rawScore: number; // 0-1
  weightedPoints: number;
  reason: string;
}

export interface SmartPriorityResult {
  taskId: string;
  score: number; // 0-100
  recommendedPriority: Priority;
  factors: SmartPriorityFactor[];
  explanation: string;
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

const PRIORITY_IMPORTANCE_MAP: Record<Priority, number> = {
  critical: 1,
  high: 0.78,
  medium: 0.5,
  low: 0.25,
};

export function loadPriorityWeights(): PriorityWeightsConfig {
  try {
    const raw = localStorage.getItem('lifeos_task_priority_weights');
    if (!raw) return DEFAULT_PRIORITY_WEIGHTS;
    return { ...DEFAULT_PRIORITY_WEIGHTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PRIORITY_WEIGHTS;
  }
}

export function savePriorityWeights(weights: PriorityWeightsConfig): void {
  try {
    localStorage.setItem('lifeos_task_priority_weights', JSON.stringify(weights));
  } catch {
    // ignore storage errors
  }
}

/**
 * Evaluates a single task across 6 configurable priority dimensions.
 */
export function computeSmartPriority(
  task: Task,
  ctx: TaskIntelligenceContext,
  todayStr: string,
  weights: PriorityWeightsConfig = DEFAULT_PRIORITY_WEIGHTS
): SmartPriorityResult {
  const totalWeight = Math.max(
    1,
    weights.deadlineProximity +
      weights.importance +
      weights.urgency +
      weights.projectPriority +
      weights.dependencies +
      weights.effort
  );

  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();

  // 1. Deadline Proximity
  let deadlineScore = 0.2;
  let deadlineReason = 'No due date set';
  if (task.dueDate) {
    const dueMs = new Date(`${task.dueDate}T00:00:00`).getTime();
    const daysDiff = Math.round((dueMs - todayMs) / 86400000);
    if (daysDiff < 0 || task.isOverdue) {
      deadlineScore = 1;
      deadlineReason = `${Math.abs(daysDiff || 1)}d overdue`;
    } else if (daysDiff === 0) {
      deadlineScore = 0.92;
      deadlineReason = 'Due today';
    } else if (daysDiff === 1) {
      deadlineScore = 0.78;
      deadlineReason = 'Due tomorrow';
    } else if (daysDiff <= 3) {
      deadlineScore = 0.62;
      deadlineReason = `Due in ${daysDiff} days`;
    } else if (daysDiff <= 7) {
      deadlineScore = 0.44;
      deadlineReason = `Due in ${daysDiff} days`;
    } else {
      deadlineScore = 0.22;
      deadlineReason = `Due ${task.dueDate}`;
    }
  }

  // 2. Importance (task priority + linked goal priority)
  const linkedGoal = task.goalId ? ctx.goals.find((g) => g.id === task.goalId) : undefined;
  const baseImportance = PRIORITY_IMPORTANCE_MAP[task.priority] ?? 0.5;
  const goalImportance = linkedGoal ? PRIORITY_IMPORTANCE_MAP[linkedGoal.priority] ?? 0.5 : 0;
  const importanceScore = Math.min(1, linkedGoal ? baseImportance * 0.65 + goalImportance * 0.35 : baseImportance);
  const importanceReason = linkedGoal
    ? `${task.priority} priority · linked to ${linkedGoal.priority} goal "${linkedGoal.title}"`
    : `${task.priority} priority`;

  // 3. Task Urgency (dueTime / status / effort vs remaining window)
  let urgencyScore = task.status === 'in_progress' || task.status === 'in-progress' ? 0.72 : 0.4;
  let urgencyReason = task.status === 'in_progress' || task.status === 'in-progress' ? 'Active in progress' : 'Standard queue';
  if (task.dueDate === todayStr && task.dueTime) {
    urgencyScore = 0.95;
    urgencyReason = `Time-boxed today at ${task.dueTime}`;
  } else if ((task.estimatedDuration || 0) >= 60 && task.dueDate && task.dueDate <= todayStr) {
    urgencyScore = 0.9;
    urgencyReason = `${task.estimatedDuration}m deep effort due immediately`;
  }

  // 4. Project Priority
  const linkedProject = task.careerProjectId
    ? ctx.careerProjects.find((p) => p.id === task.careerProjectId)
    : undefined;
  let projectScore = 0.25;
  let projectReason = 'Standalone task';
  if (linkedProject) {
    projectScore = linkedProject.featured ? 0.95 : linkedProject.status === 'in-progress' ? 0.78 : 0.45;
    projectReason = `${linkedProject.featured ? 'Featured' : linkedProject.status} project "${linkedProject.title}"`;
  } else if (linkedGoal) {
    projectScore = linkedGoal.status === 'at-risk' ? 0.92 : 0.65;
    projectReason = `Goal "${linkedGoal.title}" (${linkedGoal.progress}%)`;
  }

  // 5. Dependencies (unlocking downstream tasks vs blocked)
  const taskMap = new Map(ctx.tasks.map((t) => [t.id, t]));
  const openBlockers = (task.dependsOnTaskIds || []).filter((id) => {
    const dep = taskMap.get(id);
    return dep && !dep.isCompleted;
  });
  const unblocksCount = ctx.tasks.filter(
    (t) => !t.isCompleted && t.dependsOnTaskIds?.includes(task.id)
  ).length;

  let depScore = 0.45;
  let depReason = 'Unblocked';
  if (openBlockers.length > 0) {
    depScore = 0.12;
    depReason = `Blocked by ${openBlockers.length} unfinished task${openBlockers.length > 1 ? 's' : ''}`;
  } else if (unblocksCount > 0) {
    depScore = Math.min(1, 0.7 + unblocksCount * 0.15);
    depReason = `Unblocks ${unblocksCount} downstream task${unblocksCount > 1 ? 's' : ''}`;
  }

  // 6. Estimated Effort (quick-win / momentum efficiency)
  const mins = task.estimatedDuration || 30;
  let effortScore = 0.55;
  let effortReason = `${mins}m estimated`;
  if (mins <= 25) {
    effortScore = 0.82;
    effortReason = `${mins}m quick win`;
  } else if (mins >= 90) {
    effortScore = 0.65;
    effortReason = `${mins}m deep-work block`;
  }

  const factors: SmartPriorityFactor[] = [
    {
      key: 'deadlineProximity',
      label: 'Deadline',
      rawScore: deadlineScore,
      weightedPoints: (deadlineScore * weights.deadlineProximity * 100) / totalWeight,
      reason: deadlineReason,
    },
    {
      key: 'importance',
      label: 'Importance',
      rawScore: importanceScore,
      weightedPoints: (importanceScore * weights.importance * 100) / totalWeight,
      reason: importanceReason,
    },
    {
      key: 'urgency',
      label: 'Urgency',
      rawScore: urgencyScore,
      weightedPoints: (urgencyScore * weights.urgency * 100) / totalWeight,
      reason: urgencyReason,
    },
    {
      key: 'projectPriority',
      label: 'Project/Goal',
      rawScore: projectScore,
      weightedPoints: (projectScore * weights.projectPriority * 100) / totalWeight,
      reason: projectReason,
    },
    {
      key: 'dependencies',
      label: 'Dependencies',
      rawScore: depScore,
      weightedPoints: (depScore * weights.dependencies * 100) / totalWeight,
      reason: depReason,
    },
    {
      key: 'effort',
      label: 'Effort',
      rawScore: effortScore,
      weightedPoints: (effortScore * weights.effort * 100) / totalWeight,
      reason: effortReason,
    },
  ];

  const totalScore = Math.min(
    100,
    Math.max(0, Math.round(factors.reduce((sum, f) => sum + f.weightedPoints, 0)))
  );

  const recommendedPriority: Priority =
    totalScore >= 76 ? 'critical' : totalScore >= 58 ? 'high' : totalScore >= 38 ? 'medium' : 'low';

  const topReasons = [...factors]
    .sort((a, b) => b.weightedPoints - a.weightedPoints)
    .slice(0, 2)
    .map((f) => f.reason);

  return {
    taskId: task.id,
    score: totalScore,
    recommendedPriority,
    factors,
    explanation: topReasons.join(' · '),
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

    // Dependency inversion: task due before an unfinished blocker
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
        reason: `${Math.round(totalMins / 60 * 10) / 10}h of tasks scheduled on ${date} exceeds 6h capacity.`,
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
      const diff = (eh * 60 + em) - (sh * 60 + sm);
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
      reason: `Smart score ${smart.score} · ${chosenDay.label} has lowest load (${Math.round(currentMins / 60 * 10) / 10}h).`,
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

  // 1. Unblocked critical bottleneck task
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

  // 2. Low-attendance academic subject without open study/catchup task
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

  // 3. Evening Review tomorrowPriorities not converted into tasks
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

  // 4. High-priority Goal with 0 open tasks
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

/**
 * Generates actionable subtasks using connected Gemini API when configured,
 * or real structural decomposition grounded in task metadata + RAG notes.
 */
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

  // Connected AI path when user has configured a Gemini API key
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

  // Local structural breakdown grounded in actual task text, duration, and matched notes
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
