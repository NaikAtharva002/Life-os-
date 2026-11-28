import { formatCurrencyINR, toLocalDateString } from '../lib/dates';
import type {
  AcademicSubject,
  CausalInsight,
  EveningReview,
  FinanceBudget,
  FinanceTransaction,
  Goal,
  Habit,
  HabitEntry,
  PerformanceSnapshot,
  PredictiveInsight,
  RecommendationItem,
  Task,
  WorkoutSession,
} from '../types';

export interface IntelligenceSourceState {
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  habitEntries: HabitEntry[];
  financeTransactions: FinanceTransaction[];
  financeBudgets: FinanceBudget[];
  workoutSessions: WorkoutSession[];
  academicSubjects: AcademicSubject[];
  eveningReviews: EveningReview[];
}

export function computePerformanceSnapshot(
  state: IntelligenceSourceState,
  todayStr: string
): PerformanceSnapshot {
  const activeTasks = state.tasks.filter((t) => !t.isArchived);
  const completedTasks = activeTasks.filter((t) => t.isCompleted).length;
  const taskExecutionRate =
    activeTasks.length > 0 ? Math.round((completedTasks / activeTasks.length) * 100) : 0;

  const past14 = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(`${todayStr}T00:00:00`);
    d.setDate(d.getDate() - i);
    return toLocalDateString(d);
  });
  const expectedEntries = state.habits.length * 14;
  const actualEntries = state.habitEntries.filter(
    (e) => past14.includes(e.date) && e.completed
  ).length;
  const habitConsistencyRate =
    expectedEntries > 0 ? Math.min(100, Math.round((actualEntries / expectedEntries) * 100)) : 0;

  const activeGoals = state.goals.filter((g) => !g.isArchived);
  const goalVelocity =
    activeGoals.length > 0
      ? Math.round(activeGoals.reduce((acc, g) => acc + g.progress, 0) / activeGoals.length)
      : 0;

  const totalClasses = state.academicSubjects.reduce((s, sub) => s + sub.totalClasses, 0);
  const attendedClasses = state.academicSubjects.reduce((s, sub) => s + sub.attendedClasses, 0);
  const academicHealth = totalClasses > 0 ? Math.round((attendedClasses / totalClasses) * 100) : null;

  const monthPrefix = todayStr.slice(0, 7);
  const monthTx = state.financeTransactions.filter((t) => t.date.startsWith(monthPrefix));
  const inflow = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const outflow = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const financialSavingsRate =
    inflow > 0 ? Math.max(0, Math.round(((inflow - outflow) / inflow) * 100)) : 0;

  const focusMinutesLogged = activeTasks.reduce((s, t) => s + (t.actualDuration || 0), 0);
  const streakMomentum =
    state.habits.length > 0
      ? Math.round(state.habits.reduce((s, h) => s + (h.streak || 0), 0) / state.habits.length)
      : 0;

  const overallScore = Math.round(
    taskExecutionRate * 0.35 + habitConsistencyRate * 0.35 + goalVelocity * 0.3
  );

  return {
    overallScore,
    taskExecutionRate,
    habitConsistencyRate,
    goalVelocity,
    academicHealth,
    financialSavingsRate,
    focusMinutesLogged,
    streakMomentum,
  };
}

/**
 * Evaluates cross-domain causal patterns between workouts/habits/overdue load and output/wellbeing.
 */
export function computeCausalInsights(state: IntelligenceSourceState): CausalInsight[] {
  const insights: CausalInsight[] = [];

  // 1. Workout days vs. task completions
  const workoutDates = new Set(state.workoutSessions.map((w) => w.date));
  const completedByDate = new Map<string, number>();
  for (const t of state.tasks) {
    if (t.isCompleted && t.completedAt) {
      const day = t.completedAt.slice(0, 10);
      completedByDate.set(day, (completedByDate.get(day) || 0) + 1);
    }
  }

  if (workoutDates.size > 0 && completedByDate.size > 0) {
    let workoutDayTotal = 0;
    let nonWorkoutDayTotal = 0;
    let nonWorkoutDays = 0;
    for (const [date, count] of completedByDate.entries()) {
      if (workoutDates.has(date)) {
        workoutDayTotal += count;
      } else {
        nonWorkoutDayTotal += count;
        nonWorkoutDays += 1;
      }
    }
    const avgWorkout = workoutDayTotal / workoutDates.size;
    const avgRest = nonWorkoutDays > 0 ? nonWorkoutDayTotal / nonWorkoutDays : 0;
    const delta = avgWorkout - avgRest;
    const strength = Math.max(-1, Math.min(1, Number((delta / Math.max(1, avgRest + 1)).toFixed(2))));

    insights.push({
      id: 'causal-workout-execution',
      causeLabel: 'Workout Sessions',
      effectLabel: 'Daily Task Throughput',
      correlationStrength: strength,
      direction: strength >= 0 ? 'positive' : 'negative',
      confidence: workoutDates.size >= 5 ? 'high' : 'medium',
      sampleSize: workoutDates.size + nonWorkoutDays,
      explanation:
        delta >= 0
          ? `On days with logged workouts, average completed tasks are ${avgWorkout.toFixed(1)} vs ${avgRest.toFixed(1)} on non-workout days.`
          : `Heavy workout days currently coincide with slightly lower task throughput (${avgWorkout.toFixed(1)} vs ${avgRest.toFixed(1)}). Consider scheduling lighter admin tasks post-training.`,
      domains: ['development', 'life'],
    });
  }

  // 2. Habit completion vs. Evening Review rating
  if (state.eveningReviews.length >= 2) {
    const highRatingHabits: number[] = [];
    const lowRatingHabits: number[] = [];
    for (const rev of state.eveningReviews) {
      const count = rev.habitsCompleted?.length || 0;
      if (rev.rating >= 4) highRatingHabits.push(count);
      else lowRatingHabits.push(count);
    }
    const avgHigh = avg(highRatingHabits);
    const avgLow = avg(lowRatingHabits);
    const diff = avgHigh - avgLow;
    insights.push({
      id: 'causal-habit-wellbeing',
      causeLabel: 'Daily Habit Adherence',
      effectLabel: 'Evening Review Score',
      correlationStrength: Math.max(-1, Math.min(1, Number((diff / Math.max(1, avgHigh + 1)).toFixed(2)))),
      direction: diff >= 0 ? 'positive' : 'negative',
      confidence: state.eveningReviews.length >= 7 ? 'high' : 'medium',
      sampleSize: state.eveningReviews.length,
      explanation: `High-satisfaction days (4–5/5) average ${avgHigh.toFixed(1)} completed habits compared to ${avgLow.toFixed(1)} on lower-rated days.`,
      domains: ['life', 'command'],
    });
  }

  // 3. Overdue backlog vs. Goal velocity
  const overdueCount = state.tasks.filter((t) => !t.isCompleted && t.isOverdue).length;
  const activeGoals = state.goals.filter((g) => !g.isArchived);
  const linkedTasks = state.tasks.filter((t) => t.goalId && !t.isArchived);
  if (activeGoals.length > 0) {
    const linkedRate =
      linkedTasks.length > 0
        ? linkedTasks.filter((t) => t.isCompleted).length / linkedTasks.length
        : 0;
    insights.push({
      id: 'causal-goal-task-linkage',
      causeLabel: 'Goal-Linked Task Execution',
      effectLabel: 'Goal Velocity',
      correlationStrength: overdueCount > 3 ? -0.45 : Number((0.4 + linkedRate * 0.5).toFixed(2)),
      direction: overdueCount > 3 ? 'negative' : 'positive',
      confidence: linkedTasks.length >= 4 ? 'high' : 'low',
      sampleSize: linkedTasks.length + activeGoals.length,
      explanation:
        overdueCount > 3
          ? `${overdueCount} overdue tasks are creating execution drag on strategic goal milestones.`
          : `${linkedTasks.length} task(s) are explicitly tied to active goals (${Math.round(linkedRate * 100)}% completed).`,
      domains: ['life', 'intelligence'],
    });
  }

  return insights;
}

/**
 * Generates forward-looking risk & trajectory forecasts across domains.
 */
export function computePredictiveInsights(
  state: IntelligenceSourceState,
  todayStr: string
): PredictiveInsight[] {
  const forecasts: PredictiveInsight[] = [];
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();

  // 1. Academic Attendance Forecast
  for (const sub of state.academicSubjects) {
    if (sub.totalClasses <= 0) continue;
    const pct = (sub.attendedClasses / sub.totalClasses) * 100;
    const target = sub.targetAttendancePercentage || 75;
    if (pct < target) {
      const classesNeeded = Math.max(
        1,
        Math.ceil((target * sub.totalClasses - 100 * sub.attendedClasses) / (100 - target))
      );
      forecasts.push({
        id: `pred-att-${sub.id}`,
        title: `${sub.code} Eligibility Risk`,
        domain: 'development',
        riskLevel: pct < target - 5 ? 'critical' : 'warning',
        horizonDays: 14,
        projectedOutcome: `Attend next ${classesNeeded} consecutive class${classesNeeded > 1 ? 'es' : ''} to recover above ${target}%.`,
        metricValue: `${pct.toFixed(1)}%`,
        targetView: 'learning',
      });
    } else {
      const skipBuffer = Math.floor((100 * sub.attendedClasses - target * sub.totalClasses) / target);
      forecasts.push({
        id: `pred-att-ok-${sub.id}`,
        title: `${sub.code} Attendance Margin`,
        domain: 'development',
        riskLevel: 'healthy',
        horizonDays: 14,
        projectedOutcome: `Safe buffer of ${Math.max(0, skipBuffer)} class${skipBuffer === 1 ? '' : 'es'} above ${target}% minimum.`,
        metricValue: `${pct.toFixed(1)}%`,
        targetView: 'learning',
      });
    }
  }

  // 2. Goal Deadline Trajectory
  for (const goal of state.goals) {
    if (goal.isArchived || goal.status === 'completed' || !goal.targetDate) continue;
    const daysLeft = Math.ceil((new Date(`${goal.targetDate}T00:00:00`).getTime() - todayMs) / 86400000);
    if (daysLeft <= 21) {
      const remaining = 100 - goal.progress;
      const risk: PredictiveInsight['riskLevel'] =
        daysLeft <= 5 && remaining > 30 ? 'critical' : remaining > daysLeft * 4 ? 'warning' : 'healthy';
      forecasts.push({
        id: `pred-goal-${goal.id}`,
        title: `Goal Horizon: ${goal.title}`,
        domain: 'life',
        riskLevel: risk,
        horizonDays: Math.max(1, daysLeft),
        projectedOutcome:
          risk === 'healthy'
            ? `On pace (${goal.progress}% done) for ${goal.targetDate}.`
            : `Needs ${(remaining / Math.max(1, daysLeft)).toFixed(1)}% daily progress to hit ${goal.targetDate}.`,
        metricValue: `${goal.progress}%`,
        targetView: 'goals',
      });
    }
  }

  // 3. Monthly Spend Burn Rate Forecast
  const monthPrefix = todayStr.slice(0, 7);
  const dayOfMonth = Math.max(1, Number(todayStr.slice(8, 10)));
  const monthExpenses = state.financeTransactions
    .filter((t) => t.type === 'expense' && t.date.startsWith(monthPrefix))
    .reduce((sum, t) => sum + t.amount, 0);
  const totalBudget = state.financeBudgets
    .filter((b) => b.month === monthPrefix)
    .reduce((sum, b) => sum + b.monthlyLimit, 0);

  if (monthExpenses > 0) {
    const projectedMonthSpend = Math.round((monthExpenses / dayOfMonth) * 30);
    const overBudget = totalBudget > 0 && projectedMonthSpend > totalBudget;
    forecasts.push({
      id: `pred-finance-${monthPrefix}`,
      title: 'Monthly Cashflow Projection',
      domain: 'development',
      riskLevel: overBudget ? 'warning' : 'healthy',
      horizonDays: 30 - dayOfMonth,
      projectedOutcome:
        totalBudget > 0
          ? `Projected ${formatCurrencyINR(projectedMonthSpend)} vs ${formatCurrencyINR(totalBudget)} budgeted.`
          : `Current burn pace projects ${formatCurrencyINR(projectedMonthSpend)} this month.`,
      metricValue: formatCurrencyINR(projectedMonthSpend),
      targetView: 'finance',
    });
  }

  return forecasts;
}

/**
 * Generates ranked, actionable recommendations across all Personal OS domains.
 */
export function computeRecommendations(
  state: IntelligenceSourceState,
  todayStr: string
): RecommendationItem[] {
  const recs: RecommendationItem[] = [];

  const overdue = state.tasks.filter((t) => !t.isCompleted && !t.isArchived && t.isOverdue);
  if (overdue.length > 0) {
    recs.push({
      id: 'rec-reschedule-overdue',
      title: `Triage ${overdue.length} Overdue Task${overdue.length > 1 ? 's' : ''}`,
      rationale: `"${overdue[0].title}" is overdue. Reschedule or run a 25-minute focus sprint to clear mental friction.`,
      impact: 'high',
      domain: 'life',
      actionLabel: 'Focus Top Overdue',
      targetView: 'cadence',
      actionPayload: { type: 'focus_task', id: overdue[0].id },
    });
  }

  const lowAtt = state.academicSubjects.find(
    (s) => s.totalClasses > 0 && (s.attendedClasses / s.totalClasses) * 100 < s.targetAttendancePercentage
  );
  if (lowAtt) {
    recs.push({
      id: `rec-att-${lowAtt.id}`,
      title: `Protect ${lowAtt.code} Attendance`,
      rationale: `Attendance is currently below ${lowAtt.targetAttendancePercentage}%. Lock upcoming timetable slots on your calendar.`,
      impact: 'high',
      domain: 'development',
      actionLabel: 'Open Learning',
      targetView: 'learning',
      actionPayload: { type: 'navigate' },
    });
  }

  const staleHabits = state.habits.filter((h) => !h.isArchived && h.streak === 0);
  if (staleHabits.length > 0) {
    recs.push({
      id: 'rec-habit-restart',
      title: `Restart "${staleHabits[0].name}" with a 5m Baseline`,
      rationale: `${staleHabits.length} habit${staleHabits.length > 1 ? 's' : ''} currently have a 0-day streak. Anchor a minimal version today.`,
      impact: 'medium',
      domain: 'life',
      actionLabel: 'Open Habits',
      targetView: 'habits',
      actionPayload: { type: 'navigate' },
    });
  }

  const unlinkedGoals = state.goals.filter(
    (g) => !g.isArchived && g.status !== 'completed' && !state.tasks.some((t) => t.goalId === g.id && !t.isCompleted)
  );
  if (unlinkedGoals.length > 0) {
    recs.push({
      id: `rec-goal-action-${unlinkedGoals[0].id}`,
      title: `Define Next Action for "${unlinkedGoals[0].title}"`,
      rationale: 'This active goal has no open linked tasks. Adding a concrete next step boosts completion odds.',
      impact: 'medium',
      domain: 'life',
      actionLabel: 'Open Goals',
      targetView: 'goals',
      actionPayload: { type: 'navigate' },
    });
  }

  if (!state.eveningReviews.some((r) => r.date === todayStr)) {
    recs.push({
      id: 'rec-evening-review',
      title: 'Schedule Evening Shutdown',
      rationale: 'Close the daily loop by logging today’s reflection and tomorrow’s top 3 priorities.',
      impact: 'low',
      domain: 'command',
      actionLabel: 'Open Focus & Review',
      targetView: 'cadence',
      actionPayload: { type: 'navigate' },
    });
  }

  return recs;
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}
