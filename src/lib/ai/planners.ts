import * as chrono from 'chrono-node';
import { v4 as uuidv4 } from 'uuid';
import type {
  AcademicAssignment,
  AcademicExam,
  AcademicSubject,
  AppSettings,
  CareerProject,
  DailyPlanBlock,
  DailyPlanStructured,
  FinanceBudget,
  FinanceTransaction,
  Goal,
  GoalDecompositionStructured,
  Habit,
  HabitAnalysisStructured,
  HabitEntry,
  JobApplication,
  LifestyleItem,
  NoteIntelligenceStructured,
  ObsidianNote,
  Priority,
  RitMemoryItem,
  ScheduleAnalysisStructured,
  ScheduleFreeSlot,
  Task,
  TimetableSlot,
  WeeklyReviewStructured,
  WorkoutSession,
} from '../../types';
import { filterVisible, isSameLocalDate, todayLocal, toLocalDateString } from '../dates';
import { parseQuickTaskInput } from '../quickAddParser';

export interface AgentSnapshot {
  settings: AppSettings;
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  habitEntries: HabitEntry[];
  financeTransactions: FinanceTransaction[];
  financeBudgets: FinanceBudget[];
  academicSubjects: AcademicSubject[];
  academicAssignments: AcademicAssignment[];
  academicExams: AcademicExam[];
  timetableSlots?: TimetableSlot[];
  workoutSessions: WorkoutSession[];
  careerProjects: CareerProject[];
  careerApplications: JobApplication[];
  obsidianNotes: ObsidianNote[];
  lifestyleItems: LifestyleItem[];
  ritMemories: RitMemoryItem[];
}

const PRIORITY_SCORE: Record<Priority, number> = {
  critical: 100,
  high: 75,
  medium: 45,
  low: 20,
};

function addDays(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + offsetDays);
  return toLocalDateString(dt);
}

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function formatMinutes(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getIsoWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const raw = dt.getDay();
  return raw === 0 ? 7 : raw;
}

function getDayLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function mergeBusyIntervals(intervals: Array<{ start: number; end: number }>) {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function computeFreeIntervals(
  windowStart: number,
  windowEnd: number,
  busy: Array<{ start: number; end: number }>
): Array<{ start: number; end: number }> {
  if (windowEnd <= windowStart) return [];
  const clamped = busy
    .map((b) => ({ start: Math.max(windowStart, b.start), end: Math.min(windowEnd, b.end) }))
    .filter((b) => b.end > b.start);
  const merged = mergeBusyIntervals(clamped);

  const free: Array<{ start: number; end: number }> = [];
  let cursor = windowStart;
  for (const b of merged) {
    if (b.start > cursor) {
      free.push({ start: cursor, end: b.start });
    }
    cursor = Math.max(cursor, b.end);
  }
  if (cursor < windowEnd) {
    free.push({ start: cursor, end: windowEnd });
  }
  return free;
}

/**
 * Generates an honest, conflict-aware Smart Daily Plan using real tasks,
 * timetable slots, habits, and working hours.
 */
export function generateSmartDailyPlan(
  snapshot: AgentSnapshot,
  options?: {
    targetDate?: string;
    availableHours?: number;
    focusTopic?: string;
  }
): DailyPlanStructured {
  const isDemoMode = Boolean(snapshot.settings?.isDemoMode);
  const todayStr = options?.targetDate || todayLocal(snapshot.settings?.dayStartHour ?? 4);
  const workStartHour = snapshot.settings?.workStartHour ?? 8;
  const workEndHour = snapshot.settings?.workEndHour ?? 22;

  const tasks = filterVisible(snapshot.tasks, isDemoMode).filter((t) => !t.isCompleted && !t.isArchived);
  const slots = filterVisible(snapshot.timetableSlots || [], isDemoMode);
  const habits = filterVisible(snapshot.habits, isDemoMode);
  const habitEntries = filterVisible(snapshot.habitEntries, isDemoMode);
  const lifestyle = filterVisible(snapshot.lifestyleItems, isDemoMode);

  const dow = getIsoWeekday(todayStr);
  const commitments: DailyPlanBlock[] = [];
  const busyIntervals: Array<{ start: number; end: number; title: string }> = [];

  // 1. Collect fixed timetable commitments
  for (const slot of slots.filter((s) => s.dayOfWeek === dow)) {
    const start = parseMinutes(slot.startTime);
    const end = parseMinutes(slot.endTime);
    if (start !== null && end !== null && end > start) {
      const title = slot.subjectName || slot.courseCode || 'Scheduled Class/Block';
      commitments.push({
        id: `commit-slot-${slot.id}`,
        kind: 'commitment',
        title,
        startTime: formatMinutes(start),
        endTime: formatMinutes(end),
        durationMinutes: end - start,
        sourceDomain: 'timetable',
      });
      busyIntervals.push({ start, end, title });
    }
  }

  // 2. Collect fixed timed tasks for today
  const timedTasks = tasks.filter((t) => t.dueDate === todayStr && Boolean(parseMinutes(t.dueTime)));
  for (const t of timedTasks) {
    const start = parseMinutes(t.dueTime)!;
    const dur = Math.max(15, t.estimatedDuration || 45);
    const end = Math.min(23 * 60 + 59, start + dur);
    commitments.push({
      id: `commit-task-${t.id}`,
      kind: 'commitment',
      title: t.title,
      startTime: formatMinutes(start),
      endTime: formatMinutes(end),
      durationMinutes: end - start,
      priority: t.priority,
      sourceDomain: 'task',
      taskId: t.id,
      estimated: !t.estimatedDuration,
    });
    busyIntervals.push({ start, end, title: t.title });
  }

  // 3. Collect dated lifestyle commitments on todayStr (default 18:00-19:00 display block without inventing events)
  for (const item of lifestyle.filter((l) => l.date === todayStr && l.status !== 'completed')) {
    commitments.push({
      id: `commit-life-${item.id}`,
      kind: 'commitment',
      title: `${item.title} (${item.category})`,
      startTime: '18:00',
      endTime: '19:00',
      durationMinutes: 60,
      sourceDomain: 'lifestyle',
    });
    busyIntervals.push({ start: 18 * 60, end: 19 * 60, title: item.title });
  }

  commitments.sort((a, b) => a.startTime.localeCompare(b.startTime));

  // 4. Detect overlaps among commitments
  const conflicts: DailyPlanStructured['conflicts'] = [];
  const sortedBusy = [...busyIntervals].sort((a, b) => a.start - b.start);
  for (let i = 1; i < sortedBusy.length; i++) {
    if (sortedBusy[i].start < sortedBusy[i - 1].end) {
      conflicts.push({
        slotA: `${sortedBusy[i - 1].title} (${formatMinutes(sortedBusy[i - 1].start)}-${formatMinutes(sortedBusy[i - 1].end)})`,
        slotB: `${sortedBusy[i].title} (${formatMinutes(sortedBusy[i].start)}-${formatMinutes(sortedBusy[i].end)})`,
        description: `Overlapping fixed commitments between ${sortedBusy[i - 1].title} and ${sortedBusy[i].title}.`,
      });
    }
  }

  // 5. Compute free intervals inside working hours
  const windowStart = Math.max(0, workStartHour * 60);
  const windowEnd = Math.min(23 * 60 + 59, Math.max(windowStart + 60, workEndHour * 60));
  const freeIntervals = computeFreeIntervals(windowStart, windowEnd, busyIntervals);
  const totalFreeMinutes = freeIntervals.reduce((acc, s) => acc + (s.end - s.start), 0);

  const budgetCapMinutes =
    typeof options?.availableHours === 'number' && options.availableHours > 0
      ? Math.min(totalFreeMinutes, Math.round(options.availableHours * 60))
      : totalFreeMinutes;

  // 6. Score un-timed candidate tasks (overdue, due today, or high priority backlog)
  const untimedCandidates = tasks
    .filter((t) => !(t.dueDate === todayStr && Boolean(parseMinutes(t.dueTime))))
    .map((t) => {
      let score = PRIORITY_SCORE[t.priority] || 40;
      if (t.dueDate && t.dueDate < todayStr) score += 65; // overdue boost
      else if (t.dueDate === todayStr) score += 45;
      else if (t.dueDate && t.dueDate <= addDays(todayStr, 2)) score += 20;
      if (options?.focusTopic && t.title.toLowerCase().includes(options.focusTopic.toLowerCase())) {
        score += 35;
      }
      return { task: t, score };
    })
    .sort((a, b) => b.score - a.score);

  const suggestedBlocks: DailyPlanBlock[] = [];
  const postponeCandidates: DailyPlanStructured['postponeCandidates'] = [];
  let remainingBudget = budgetCapMinutes;
  let plannedMinutes = 0;

  let slotIdx = 0;
  let slotCursor = freeIntervals[0]?.start ?? windowStart;

  const advanceSlot = (neededMin: number): { start: number; end: number } | null => {
    while (slotIdx < freeIntervals.length) {
      const slot = freeIntervals[slotIdx];
      const start = Math.max(slotCursor, slot.start);
      if (slot.end - start >= neededMin) {
        slotCursor = start + neededMin;
        return { start, end: start + neededMin };
      }
      slotIdx++;
      slotCursor = freeIntervals[slotIdx]?.start ?? 0;
    }
    return null;
  };

  for (const { task } of untimedCandidates) {
    const isEstimated = !task.estimatedDuration;
    const duration = Math.max(15, Math.min(120, task.estimatedDuration || (task.priority === 'critical' || task.priority === 'high' ? 45 : 30)));

    if (remainingBudget < duration) {
      postponeCandidates.push({
        taskId: task.id,
        title: task.title,
        priority: task.priority,
        reason: `Exceeds remaining ${Math.round(budgetCapMinutes / 60 * 10) / 10}h capacity (${duration}m needed).`,
      });
      continue;
    }

    const placed = advanceSlot(duration);
    if (!placed) {
      postponeCandidates.push({
        taskId: task.id,
        title: task.title,
        priority: task.priority,
        reason: 'No contiguous open block left around fixed commitments.',
      });
      continue;
    }

    suggestedBlocks.push({
      id: `sug-task-${task.id}`,
      kind: 'suggested',
      title: task.title,
      startTime: formatMinutes(placed.start),
      endTime: formatMinutes(placed.end),
      durationMinutes: duration,
      priority: task.priority,
      sourceDomain: 'task',
      taskId: task.id,
      category: task.category,
      dueDate: todayStr,
      estimated: isEstimated,
      selected: true,
    });
    remainingBudget -= duration;
    plannedMinutes += duration;

    // Insert realistic 10-minute recovery break after blocks >= 45 minutes if space remains
    if (duration >= 45 && remainingBudget >= 25) {
      const breakPlaced = advanceSlot(10);
      if (breakPlaced) {
        suggestedBlocks.push({
          id: `break-${breakPlaced.start}`,
          kind: 'break',
          title: 'Short reset break (hydrate & step away)',
          startTime: formatMinutes(breakPlaced.start),
          endTime: formatMinutes(breakPlaced.end),
          durationMinutes: 10,
          sourceDomain: 'break',
          selected: true,
        });
        remainingBudget -= 10;
      }
    }
  }

  // Fit pending daily habit block if room remains
  const doneHabitIds = new Set(
    habitEntries.filter((e) => e.date === todayStr && (e.completed || e.status === 'completed')).map((e) => e.habitId)
  );
  const pendingHabits = habits.filter((h) => !doneHabitIds.has(h.id));
  if (pendingHabits.length > 0 && remainingBudget >= 20) {
    const habitSlot = advanceSlot(20);
    if (habitSlot) {
      suggestedBlocks.push({
        id: `sug-habits-${todayStr}`,
        kind: 'suggested',
        title: `Habit Check-in: ${pendingHabits.slice(0, 3).map((h) => h.name).join(', ')}`,
        startTime: formatMinutes(habitSlot.start),
        endTime: formatMinutes(habitSlot.end),
        durationMinutes: 20,
        sourceDomain: 'habit',
        selected: true,
      });
      plannedMinutes += 20;
    }
  }

  const totalOpenDemand = untimedCandidates.reduce(
    (sum, c) => sum + (c.task.estimatedDuration || 30),
    0
  );
  const overloadMinutes = Math.max(0, totalOpenDemand - budgetCapMinutes);

  const summaryNote =
    commitments.length === 0 && suggestedBlocks.length === 0
      ? `No open tasks or fixed events found for ${todayStr}. Add tasks or timetable classes to build a schedule.`
      : `Planned ${suggestedBlocks.filter((b) => b.kind === 'suggested').length} focus block(s) across ${Math.round((budgetCapMinutes / 60) * 10) / 10}h open capacity, keeping ${commitments.length} fixed commitment(s) untouched.${postponeCandidates.length > 0 ? ` ${postponeCandidates.length} lower-priority item(s) flagged to defer.` : ''}`;

  return {
    type: 'daily_plan',
    date: todayStr,
    availableMinutes: budgetCapMinutes,
    plannedMinutes,
    overloadMinutes,
    conflicts,
    commitments,
    suggestedBlocks,
    postponeCandidates: postponeCandidates.slice(0, 6),
    summaryNote,
  };
}

/**
 * Analyzes calendar free slots & conflicts for a request like
 * "Find 2 hours for my project this week" or "Create a study schedule".
 */
export function analyzeScheduleWindow(
  snapshot: AgentSnapshot,
  query: string
): ScheduleAnalysisStructured {
  const isDemoMode = Boolean(snapshot.settings?.isDemoMode);
  const todayStr = todayLocal(snapshot.settings?.dayStartHour ?? 4);
  const workStart = (snapshot.settings?.workStartHour ?? 8) * 60;
  const workEnd = (snapshot.settings?.workEndHour ?? 22) * 60;

  const q = query.toLowerCase();
  const hoursMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b/);
  const minsMatch = q.match(/(\d+)\s*(?:minutes?|mins?)\b/);
  const requestedMinutes = hoursMatch
    ? Math.max(30, Math.round(Number(hoursMatch[1]) * 60))
    : minsMatch
    ? Math.max(15, Number(minsMatch[1]))
    : 60;

  const isTomorrowOnly = q.includes('tomorrow');
  const horizonDays = isTomorrowOnly ? [addDays(todayStr, 1)] : Array.from({ length: 7 }, (_, i) => addDays(todayStr, i));

  const slots = filterVisible(snapshot.timetableSlots || [], isDemoMode);
  const tasks = filterVisible(snapshot.tasks, isDemoMode).filter((t) => !t.isCompleted && !t.isArchived);
  const exams = filterVisible(snapshot.academicExams, isDemoMode);

  const freeSlots: ScheduleFreeSlot[] = [];
  const conflicts: ScheduleAnalysisStructured['conflicts'] = [];
  const recommendedBlocks: ScheduleAnalysisStructured['recommendedBlocks'] = [];

  for (const dateStr of horizonDays) {
    const dow = getIsoWeekday(dateStr);
    const busy: Array<{ start: number; end: number; title: string }> = [];

    for (const s of slots.filter((sl) => sl.dayOfWeek === dow)) {
      const start = parseMinutes(s.startTime);
      const end = parseMinutes(s.endTime);
      if (start !== null && end !== null && end > start) {
        busy.push({ start, end, title: s.subjectName || s.courseCode || 'Class' });
      }
    }
    for (const t of tasks.filter((tk) => tk.dueDate === dateStr)) {
      const start = parseMinutes(t.dueTime);
      if (start !== null) {
        busy.push({ start, end: start + (t.estimatedDuration || 45), title: t.title });
      }
    }

    busy.sort((a, b) => a.start - b.start);
    for (let i = 1; i < busy.length; i++) {
      if (busy[i].start < busy[i - 1].end) {
        conflicts.push({
          date: dateStr,
          description: `Overlap on ${getDayLabel(dateStr)}: ${busy[i - 1].title} & ${busy[i].title}`,
        });
      }
    }

    const free = computeFreeIntervals(workStart, workEnd, busy);
    for (const interval of free) {
      const dur = interval.end - interval.start;
      if (dur >= Math.min(requestedMinutes, 60)) {
        freeSlots.push({
          date: dateStr,
          dayLabel: getDayLabel(dateStr),
          startTime: formatMinutes(interval.start),
          endTime: formatMinutes(interval.end),
          durationMinutes: dur,
        });
      }
    }
  }

  const isStudyPlan = q.includes('study') || q.includes('exam');
  const titleBase = isStudyPlan && exams[0]
    ? `Study Block: ${exams[0].title}`
    : q.includes('project')
    ? 'Deep Project Work Block'
    : 'Focused Work Block';

  const matchingSlots = freeSlots.filter((s) => s.durationMinutes >= requestedMinutes);
  const candidates = matchingSlots.length > 0 ? matchingSlots : freeSlots;

  candidates.slice(0, 3).forEach((fs, idx) => {
    const startMin = parseMinutes(fs.startTime)!;
    const blockDur = Math.min(requestedMinutes, fs.durationMinutes);
    recommendedBlocks.push({
      id: `rec-slot-${idx}-${fs.date}`,
      title: isStudyPlan && exams[idx] ? `Study Block: ${exams[idx].title}` : titleBase,
      date: fs.date,
      dayOfWeek: getIsoWeekday(fs.date),
      startTime: fs.startTime,
      endTime: formatMinutes(startMin + blockDur),
      subjectId: exams[0]?.subjectId || 'rit-scheduled',
      selected: idx === 0 || isStudyPlan,
    });
  });

  return {
    type: 'schedule_analysis',
    requestedMinutes,
    conflicts: conflicts.slice(0, 5),
    freeSlots: freeSlots.slice(0, 10),
    recommendedBlocks,
  };
}

/**
 * Decomposes a natural language goal ("Learn JavaScript in 60 days")
 * into structured milestones, tasks, and optional starter habit.
 */
export function generateGoalDecomposition(prompt: string, todayStr: string): GoalDecompositionStructured {
  const clean = prompt.trim();
  const daysMatch = clean.match(/in\s+(\d+)\s*days?/i);
  const weeksMatch = clean.match(/in\s+(\d+)\s*weeks?/i);
  const monthsMatch = clean.match(/in\s+(\d+)\s*months?/i);

  const timeframeDays = daysMatch
    ? Math.max(7, Math.min(365, Number(daysMatch[1])))
    : weeksMatch
    ? Math.max(7, Math.min(365, Number(weeksMatch[1]) * 7))
    : monthsMatch
    ? Math.max(14, Math.min(365, Number(monthsMatch[1]) * 30))
    : 42;

  const titleClean = clean
    .replace(/^(?:i\s+want\s+to\s+|help\s+me\s+|create\s+(?:a\s+)?goal\s+to\s+|break\s+down\s+)/i, '')
    .replace(/\s+in\s+\d+\s*(?:days?|weeks?|months?)/i, '')
    .trim();
  const goalTitle = titleClean
    ? titleClean.charAt(0).toUpperCase() + titleClean.slice(1)
    : 'Structured Personal Goal';

  const q = clean.toLowerCase();
  const category =
    q.includes('javascript') || q.includes('python') || q.includes('react') || q.includes('learn') || q.includes('dsa') || q.includes('ml')
      ? 'Learning'
      : q.includes('exam') || q.includes('grade') || q.includes('gpa')
      ? 'Academics'
      : q.includes('run') || q.includes('gym') || q.includes('weight') || q.includes('fitness')
      ? 'Health & Fitness'
      : q.includes('save') || q.includes('budget') || q.includes('income')
      ? 'Finance'
      : 'Personal';

  const totalWeeks = Math.max(2, Math.min(12, Math.round(timeframeDays / 7)));
  const milestoneCount = Math.min(6, Math.max(3, Math.ceil(totalWeeks / 2)));

  const stageNames = [
    'Foundations & Core Setup',
    'Guided Practice & Core Concepts',
    'Applied Mini-Build & Problem Solving',
    'Deep Dive & Edge Cases',
    'Capstone Build & Integration',
    'Review, Polish & Checkpoint Assessment',
  ];

  const milestones: GoalDecompositionStructured['milestones'] = [];
  const tasks: GoalDecompositionStructured['tasks'] = [];

  for (let i = 0; i < milestoneCount; i++) {
    const ratio = (i + 1) / milestoneCount;
    const dueOffset = Math.max(3, Math.round(timeframeDays * ratio));
    const weekNumber = Math.max(1, Math.round(dueOffset / 7));
    const dueDate = addDays(todayStr, dueOffset);
    const stageTitle = stageNames[i] || `Phase ${i + 1} Checkpoint`;

    milestones.push({
      id: `ms-plan-${i + 1}`,
      title: `Week ${weekNumber}: ${stageTitle}`,
      description: `Progress checkpoint toward "${goalTitle}" (${Math.round(ratio * 100)}% timeline marker).`,
      dueDate,
      weekNumber,
      selected: true,
    });

    tasks.push({
      id: `task-plan-${i + 1}`,
      title: `${goalTitle} — ${stageTitle}`,
      priority: i === 0 ? 'high' : 'medium',
      dueDate: i === 0 ? addDays(todayStr, 2) : addDays(todayStr, Math.max(2, dueOffset - 2)),
      estimatedDuration: 45,
      milestoneWeek: weekNumber,
      selected: true,
    });
  }

  return {
    type: 'goal_decomposition',
    title: goalTitle,
    description: `Structured ${timeframeDays}-day progression plan with ${milestones.length} review checkpoints.`,
    category,
    priority: 'high',
    timeframeDays,
    targetDate: addDays(todayStr, timeframeDays),
    milestones,
    tasks,
    suggestedHabit: {
      enabled: true,
      name: `Daily practice: ${goalTitle}`,
      frequency: 'daily',
      targetMinutes: 30,
    },
    disclaimer:
      'Timeline checkpoints are realistic pacing estimates, not guaranteed outcomes. Adjust weekly load based on your schedule.',
  };
}

/**
 * Generates an actionable AI Project Plan (hackathon or engineering project)
 * with milestones, ordered dependency tasks, risks, and resources.
 */
export function generateProjectPlan(prompt: string, todayStr: string): GoalDecompositionStructured {
  const clean = prompt.trim();
  const q = clean.toLowerCase();
  const isHackathon = q.includes('hackathon') || q.includes('sprint');
  const timeframeDays = isHackathon ? 10 : 28;

  const projectTitle = clean
    .replace(/^(?:i\s+need\s+to\s+build\s+|help\s+me\s+(?:plan|build)\s+|create\s+(?:a\s+)?project\s+(?:for|on)?\s*)/i, '')
    .trim();
  const title = projectTitle
    ? projectTitle.charAt(0).toUpperCase() + projectTitle.slice(1)
    : 'Structured Project Execution Plan';

  const phases = isHackathon
    ? [
        { name: 'Scope, Schema & Architecture Spec', offset: 2, task: 'Define MVP scope, data schema, and API contracts', dur: 60 },
        { name: 'Core Engine & Backend Workflows', offset: 5, task: 'Build primary logic, validation, and data pipeline', dur: 90 },
        { name: 'Interactive UI & End-to-End Integration', offset: 8, task: 'Connect frontend state, interactive flows, and error states', dur: 90 },
        { name: 'QA Pass, Edge Cases & Demo Readiness', offset: 10, task: 'Run end-to-end verification tests and prepare demo script', dur: 60 },
      ]
    : [
        { name: 'Phase 1: Requirements & System Design', offset: 7, task: 'Document user flows, schema, and tech architecture', dur: 60 },
        { name: 'Phase 2: Core Feature Build', offset: 14, task: 'Implement core domain modules and persistence', dur: 90 },
        { name: 'Phase 3: UI Integration & Edge Cases', offset: 21, task: 'Wire UI workflows, empty states, and validation', dur: 75 },
        { name: 'Phase 4: Testing & Release Check', offset: 28, task: 'Write automated regression tests and verify production build', dur: 60 },
      ];

  const milestones: GoalDecompositionStructured['milestones'] = phases.map((p, idx) => ({
    id: `proj-ms-${idx + 1}`,
    title: p.name,
    description: p.task,
    dueDate: addDays(todayStr, p.offset),
    weekNumber: Math.max(1, Math.ceil(p.offset / 7)),
    selected: true,
  }));

  const tasks: GoalDecompositionStructured['tasks'] = phases.map((p, idx) => ({
    id: `proj-t-${idx + 1}`,
    title: `${title}: ${p.task}`,
    priority: idx < 2 ? 'high' : 'medium',
    dueDate: addDays(todayStr, Math.max(1, p.offset - 1)),
    estimatedDuration: p.dur,
    milestoneWeek: Math.max(1, Math.ceil(p.offset / 7)),
    dependsOnTitle: idx > 0 ? `${title}: ${phases[idx - 1].task}` : undefined,
    selected: true,
  }));

  return {
    type: 'project_plan',
    title,
    overview: `${isHackathon ? '10-day hackathon' : '4-week structured'} delivery plan sequenced with explicit task dependencies.`,
    description: `${isHackathon ? 'Focused sprint' : 'Multi-phase engineering'} breakdown for ${title}.`,
    category: 'Career & Work',
    priority: 'high',
    timeframeDays,
    targetDate: addDays(todayStr, timeframeDays),
    risks: [
      'Scope creep delaying core working prototype',
      'Leaving integration and test verification until the final day',
    ],
    resources: ['Version-controlled repo & issue checklist', 'Focused 60-90m uninterrupted build blocks'],
    milestones,
    tasks,
    disclaimer: 'Dependencies and estimates are realistic starting templates; edit tasks or deadlines before committing.',
  };
}

/**
 * Analyzes real habit data non-judgmentally and surfaces adherence trends
 * without fabricating correlations on insufficient entries.
 */
export function analyzeHabitHealth(snapshot: AgentSnapshot): HabitAnalysisStructured {
  const isDemoMode = Boolean(snapshot.settings?.isDemoMode);
  const todayStr = todayLocal(snapshot.settings?.dayStartHour ?? 4);
  const habits = filterVisible(snapshot.habits, isDemoMode).filter((h) => !h.isArchived);
  const entries = filterVisible(snapshot.habitEntries, isDemoMode);
  const periodDays = 14;
  const startDate = addDays(todayStr, -(periodDays - 1));

  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const observations: HabitAnalysisStructured['observations'] = [];

  for (const h of habits) {
    const recent = entries.filter(
      (e) => e.habitId === h.id && e.date >= startDate && e.date <= todayStr && (e.completed || e.status === 'completed')
    );
    const loggedCount = recent.length;
    const expectedDenominator =
      h.scheduleType === 'weekdays' ? 10 : h.scheduleType === 'weekly_target' ? Math.max(2, (h.weeklyTargetCount || 3) * 2) : periodDays;
    const adherencePct = Math.min(100, Math.round((loggedCount / Math.max(1, expectedDenominator)) * 100));

    let weakestDay: string | undefined;
    if (loggedCount >= 5 && periodDays >= 14) {
      const countsByDow = [0, 0, 0, 0, 0, 0, 0];
      for (const e of recent) {
        const [y, m, d] = e.date.split('-').map(Number);
        const dt = new Date(y, (m || 1) - 1, d || 1);
        countsByDow[dt.getDay()] += 1;
      }
      const minVal = Math.min(...countsByDow);
      const minIdx = countsByDow.indexOf(minVal);
      if (minIdx >= 0) weakestDay = weekdayNames[minIdx];
    }

    let recommendation = 'Maintain your current pace; consistency looks steady.';
    let suggestedTargetValue: number | undefined;

    if (loggedCount === 0) {
      recommendation =
        'No completions logged in the past 14 days. Consider lowering the starting threshold to 5-10 minutes to make starting frictionless.';
      if (h.targetValue && h.targetValue > 1) {
        suggestedTargetValue = Math.max(1, Math.ceil(h.targetValue * 0.5));
      }
    } else if (adherencePct < 45) {
      recommendation =
        h.targetValue && h.targetValue > 1
          ? `Adherence is ${adherencePct}% (${loggedCount}/${expectedDenominator} in 14d). Scaling target from ${h.targetValue} to ${Math.max(1, Math.ceil(h.targetValue * 0.6))} ${h.unit || ''} can help rebuild momentum.`
          : `Adherence is ${adherencePct}% (${loggedCount}/${expectedDenominator} in 14d). Anchoring it right after an existing daily routine makes check-ins easier.`;
      if (h.targetValue && h.targetValue > 1) {
        suggestedTargetValue = Math.max(1, Math.ceil(h.targetValue * 0.6));
      }
    } else if (adherencePct >= 75) {
      recommendation = `Strong consistency at ${adherencePct}% (${loggedCount}/${expectedDenominator}) with a ${h.streak}d current streak.`;
    }

    observations.push({
      habitId: h.id,
      name: h.name,
      adherencePct,
      loggedCount,
      streak: h.streak || 0,
      weakestDay,
      recommendation,
      suggestedTargetValue,
    });
  }

  const totalRecentLogs = observations.reduce((acc, o) => acc + o.loggedCount, 0);
  const insufficientData = habits.length === 0 || totalRecentLogs < 5;

  const summary =
    habits.length === 0
      ? 'No active habits configured yet. Create one starter habit with a small, sustainable daily anchor.'
      : insufficientData
      ? `Analyzed ${habits.length} habit(s), but fewer than 5 check-ins were logged in the past 14 days — insufficient data to infer weekday correlations.`
      : `Evaluated ${habits.length} active habit(s) across ${periodDays} days (${totalRecentLogs} completed check-ins). Focusing on lower-friction adjustments rather than perfection.`;

  return {
    type: 'habit_analysis',
    periodDays,
    habitsAnalyzed: habits.length,
    insufficientData,
    observations: observations.sort((a, b) => a.adherencePct - b.adherencePct),
    summary,
  };
}

/**
 * Computes an evidence-backed Weekly Life Review with selectable carryover tasks.
 */
export function generateWeeklyLifeReview(snapshot: AgentSnapshot): WeeklyReviewStructured {
  const isDemoMode = Boolean(snapshot.settings?.isDemoMode);
  const todayStr = todayLocal(snapshot.settings?.dayStartHour ?? 4);
  const startDate = addDays(todayStr, -6);

  const tasks = filterVisible(snapshot.tasks, isDemoMode).filter((t) => !t.isArchived);
  const habits = filterVisible(snapshot.habits, isDemoMode).filter((h) => !h.isArchived);
  const entries = filterVisible(snapshot.habitEntries, isDemoMode);
  const goals = filterVisible(snapshot.goals, isDemoMode).filter((g) => !g.isArchived);
  const workouts = filterVisible(snapshot.workoutSessions, isDemoMode);
  const subjects = filterVisible(snapshot.academicSubjects, isDemoMode);

  const completedTasks = tasks.filter(
    (t) => t.isCompleted && t.completedAt && toLocalDateString(t.completedAt) >= startDate && toLocalDateString(t.completedAt) <= todayStr
  );
  const openTasks = tasks.filter((t) => !t.isCompleted);
  const overdueTasks = openTasks.filter((t) => t.dueDate && t.dueDate < todayStr);
  const focusMinutes = tasks.reduce((sum, t) => sum + (t.actualDuration || 0), 0);

  const weekHabitEntries = entries.filter(
    (e) => e.date >= startDate && e.date <= todayStr && (e.completed || e.status === 'completed')
  );
  const habitTargetOpportunities = habits.length * 7;
  const habitConsistencyPct =
    habitTargetOpportunities > 0
      ? Math.min(100, Math.round((weekHabitEntries.length / habitTargetOpportunities) * 100))
      : 0;

  const weekWorkouts = workouts.filter((w) => w.date >= startDate && w.date <= todayStr);

  const accomplishments: string[] = [];
  if (completedTasks.length > 0) {
    accomplishments.push(`Completed ${completedTasks.length} task(s): ${completedTasks.slice(0, 3).map((t) => t.title).join(', ')}`);
  }
  if (weekHabitEntries.length > 0) {
    accomplishments.push(`Logged ${weekHabitEntries.length} habit completion(s) (${habitConsistencyPct}% weekly rate across ${habits.length} habit(s))`);
  }
  if (weekWorkouts.length > 0) {
    accomplishments.push(`Completed ${weekWorkouts.length} workout session(s)`);
  }
  const activeGoals = goals.filter((g) => g.status !== 'completed');
  if (activeGoals.some((g) => g.progress > 0)) {
    const top = [...activeGoals].sort((a, b) => b.progress - a.progress)[0];
    accomplishments.push(`Leading goal momentum: ${top.title} (${top.progress}%)`);
  }
  if (accomplishments.length === 0) {
    accomplishments.push('No completed tasks, workouts, or habit check-ins recorded in the past 7 days yet.');
  }

  const bottlenecks: string[] = [];
  if (overdueTasks.length > 0) {
    bottlenecks.push(`${overdueTasks.length} overdue task(s) carrying over from prior dates.`);
  }
  const atRiskSubs = subjects.filter(
    (s) => s.totalClasses > 0 && (s.attendedClasses / s.totalClasses) * 100 < s.targetAttendancePercentage
  );
  if (atRiskSubs.length > 0) {
    bottlenecks.push(`Attendance below target in ${atRiskSubs.map((s) => s.code).join(', ')}.`);
  }
  if (habits.length > 0 && habitConsistencyPct < 50) {
    bottlenecks.push(`Habit adherence dipped to ${habitConsistencyPct}% — consider shrinking daily scope.`);
  }
  if (bottlenecks.length === 0) {
    bottlenecks.push('No major overdue backlog or attendance deficits detected this week.');
  }

  const carryoverTasks = overdueTasks.slice(0, 8).map((t) => ({
    id: t.id,
    title: t.title,
    dueDate: t.dueDate,
    priority: t.priority,
    selected: true,
  }));

  return {
    type: 'weekly_review',
    startDate,
    endDate: todayStr,
    completedTasksCount: completedTasks.length,
    openTasksCount: openTasks.length,
    overdueTasksCount: overdueTasks.length,
    habitCompletionsCount: weekHabitEntries.length,
    habitTargetOpportunities,
    habitConsistencyPct,
    workoutsCount: weekWorkouts.length,
    focusMinutes,
    accomplishments,
    bottlenecks,
    carryoverTasks,
  };
}

/**
 * Extracts summary bullets, decisions, deadlines, tags, and task drafts
 * from a note or pasted text WITHOUT modifying or deleting the original note.
 */
export function analyzeNoteIntelligence(
  rawText: string,
  todayStr: string,
  sourceNote?: Pick<ObsidianNote, 'id' | 'title'>
): NoteIntelligenceStructured {
  const cleanText = (rawText || '').trim();
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const summaryPoints: string[] = [];
  const decisions: string[] = [];
  const deadlines: Array<{ label: string; date: string }> = [];
  const extractedTasks: NoteIntelligenceStructured['extractedTasks'] = [];
  const seenTitles = new Set<string>();

  const actionVerbRx = /^(?:[-*•]\s*(?:\[\s*\]\s*)?|\d+\.\s*|todo[:\s-]+|action[:\s-]+)?((?:build|create|finish|submit|complete|write|fix|review|prepare|email|call|schedule|implement|test|deploy|study|revise|read|update|send|draft)\b.+)$/i;
  const checkboxRx = /^[-*•]\s*\[\s*\]\s+(.+)$/;
  const decisionRx = /\b(?:decided|decision|agreed|approved|finalize[sd]?|we will use|chosen)\b/i;

  for (const line of lines) {
    const cleanLine = line.replace(/^#+\s*/, '').trim();
    if (!cleanLine) continue;

    // Extract deadlines mentioned on line
    const chronoParsed = chrono.parse(cleanLine, new Date());
    let lineDueDate: string | undefined;
    if (chronoParsed.length > 0) {
      const dt = chronoParsed[0].start.date();
      lineDueDate = toLocalDateString(dt);
      deadlines.push({
        label: cleanLine.slice(0, 72),
        date: lineDueDate,
      });
    }

    if (decisionRx.test(cleanLine) && decisions.length < 4) {
      decisions.push(cleanLine);
    }

    // Extract explicit tasks (- [ ], TODO:, Action:, or imperative verbs)
    const cb = line.match(checkboxRx);
    const av = cleanLine.match(actionVerbRx);
    if ((cb || av) && extractedTasks.length < 8) {
      const candidateRaw = (cb ? cb[1] : av![1]).trim();
      const parsed = parseQuickTaskInput(candidateRaw);
      const taskTitle = (parsed.title || candidateRaw).replace(/^[Tt]odo[:\s]+/, '').trim();
      const key = taskTitle.toLowerCase();
      if (taskTitle && !seenTitles.has(key)) {
        seenTitles.add(key);
        extractedTasks.push({
          id: `nt-${uuidv4().slice(0, 8)}`,
          title: taskTitle.charAt(0).toUpperCase() + taskTitle.slice(1),
          priority:
            cleanLine.toLowerCase().includes('urgent') || cleanLine.toLowerCase().includes('asap') || parsed.priority === 'critical'
              ? 'high'
              : parsed.priority,
          dueDate: parsed.dueDate || lineDueDate || todayStr,
          category: parsed.category !== 'General' ? parsed.category : 'General',
          selected: true,
        });
      }
    } else if (!line.startsWith('#') && summaryPoints.length < 4 && cleanLine.length > 14) {
      summaryPoints.push(cleanLine.slice(0, 140));
    }
  }

  if (summaryPoints.length === 0 && lines.length > 0) {
    summaryPoints.push(...lines.slice(0, 3).map((l) => l.replace(/^#+\s*/, '').slice(0, 140)));
  }

  const lower = cleanText.toLowerCase();
  const tagRules: Array<[RegExp, string]> = [
    [/\b(exam|assignment|lecture|professor|course|syllabus|dbms|ml)\b/, 'academics'],
    [/\b(api|code|react|bug|deploy|architecture|database|repo)\b/, 'engineering'],
    [/\b(meeting|sync|team|deadline|milestone|roadmap)\b/, 'project'],
    [/\b(interview|resume|application|offer|portfolio)\b/, 'career'],
    [/\b(budget|expense|invoice|rent|upi|salary)\b/, 'finance'],
  ];
  const suggestedTags = tagRules.filter(([rx]) => rx.test(lower)).map(([, tag]) => tag);

  return {
    type: 'note_intelligence',
    sourceNoteId: sourceNote?.id,
    sourceNoteTitle: sourceNote?.title || 'Pasted Notes',
    summaryPoints: summaryPoints.slice(0, 4),
    decisions,
    deadlines: deadlines.slice(0, 5),
    extractedTasks,
    suggestedTags: suggestedTags.length > 0 ? suggestedTags : ['notes'],
  };
}

export interface DailyBriefingDigest {
  date: string;
  headline: string;
  highlights: string[];
  conflictsCount: number;
  overloadMinutes: number;
  overdueCount: number;
  dueTodayCount: number;
  pendingHabitsCount: number;
  suggestedActionPrompt: string;
}

/**
 * Generates a concise cached Daily Briefing digest for the Dashboard.
 */
export function generateDailyBriefing(snapshot: AgentSnapshot): DailyBriefingDigest {
  const plan = generateSmartDailyPlan(snapshot);
  const isDemoMode = Boolean(snapshot.settings?.isDemoMode);
  const tasks = filterVisible(snapshot.tasks, isDemoMode).filter((t) => !t.isCompleted && !t.isArchived);
  const overdue = tasks.filter((t) => t.dueDate && t.dueDate < plan.date);
  const dueToday = tasks.filter((t) => t.dueDate === plan.date);
  const habits = filterVisible(snapshot.habits, isDemoMode).filter((h) => !h.isArchived);
  const entries = filterVisible(snapshot.habitEntries, isDemoMode);
  const doneHabitIds = new Set(
    entries.filter((e) => e.date === plan.date && (e.completed || e.status === 'completed')).map((e) => e.habitId)
  );
  const pendingHabits = habits.filter((h) => !doneHabitIds.has(h.id));
  const upcomingExams = filterVisible(snapshot.academicExams, isDemoMode).filter(
    (e) => e.examDate >= plan.date && e.examDate <= addDays(plan.date, 7)
  );

  const highlights: string[] = [];
  if (plan.commitments.length > 0) {
    highlights.push(
      `${plan.commitments.length} scheduled block(s) today; next: ${plan.commitments[0].title} at ${plan.commitments[0].startTime}.`
    );
  }
  if (overdue.length > 0) {
    highlights.push(`${overdue.length} overdue item(s) need triage or rescheduling.`);
  }
  if (dueToday.length > 0) {
    const top = [...dueToday].sort((a, b) => (PRIORITY_SCORE[b.priority] || 0) - (PRIORITY_SCORE[a.priority] || 0))[0];
    highlights.push(`Top priority today: "${top.title}" [${top.priority}].`);
  }
  if (plan.conflicts.length > 0) {
    highlights.push(`Conflict alert: ${plan.conflicts[0].description}`);
  }
  if (plan.overloadMinutes > 0) {
    highlights.push(`Workload exceeds open hours by ~${Math.round(plan.overloadMinutes / 60 * 10) / 10}h; consider deferring lower-priority tasks.`);
  }
  if (upcomingExams.length > 0) {
    highlights.push(`Upcoming exam within 7d: ${upcomingExams[0].title} (${upcomingExams[0].examDate}).`);
  }
  if (highlights.length === 0) {
    highlights.push('Clear runway today. Add tasks, timetable classes, or habits to let RIT structure your day.');
  }

  const headline =
    plan.conflicts.length > 0
      ? 'Schedule conflict detected today'
      : overdue.length > 0
      ? `${overdue.length} overdue task${overdue.length > 1 ? 's' : ''} + ${dueToday.length} due today`
      : dueToday.length > 0
      ? `${dueToday.length} priority item${dueToday.length > 1 ? 's' : ''} queued`
      : 'Open runway for deep work';

  const suggestedActionPrompt =
    overdue.length > 0
      ? 'Plan my day and reschedule overdue tasks'
      : 'Plan my day';

  return {
    date: plan.date,
    headline,
    highlights: highlights.slice(0, 4),
    conflictsCount: plan.conflicts.length,
    overloadMinutes: plan.overloadMinutes,
    overdueCount: overdue.length,
    dueTodayCount: dueToday.length,
    pendingHabitsCount: pendingHabits.length,
    suggestedActionPrompt,
  };
}

export function isTaskCompletedOnLocalDate(task: Task, targetDate: string): boolean {
  return Boolean(task.isCompleted && isSameLocalDate(task.completedAt, targetDate));
}
