import { formatCurrencyINR } from '../lib/dates';
import type {
  AcademicExam,
  AcademicSubject,
  EveningReview,
  FinanceBudget,
  FinanceTransaction,
  Goal,
  Habit,
  SystemNotification,
  Task,
} from '../types';

export interface NotificationSourceState {
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  academicSubjects: AcademicSubject[];
  academicExams: AcademicExam[];
  financeBudgets: FinanceBudget[];
  financeTransactions: FinanceTransaction[];
  eveningReviews: EveningReview[];
  readNotificationIds?: string[];
  dismissedNotificationIds?: string[];
}

/**
 * Derives structured cross-domain OS notifications from current local state.
 */
export function deriveSystemNotifications(
  state: NotificationSourceState,
  todayStr: string
): SystemNotification[] {
  const readSet = new Set(state.readNotificationIds || []);
  const dismissedSet = new Set(state.dismissedNotificationIds || []);
  const items: SystemNotification[] = [];
  const nowIso = new Date().toISOString();

  // 1. Overdue tasks
  const overdueTasks = state.tasks.filter(
    (t) => !t.isCompleted && !t.isArchived && (t.isOverdue || (t.dueDate && t.dueDate < todayStr))
  );
  if (overdueTasks.length > 0) {
    items.push({
      id: `notif-overdue-${todayStr}-${overdueTasks.length}`,
      title: `${overdueTasks.length} Overdue Task${overdueTasks.length > 1 ? 's' : ''}`,
      message: `Top item "${overdueTasks[0].title}" was due ${overdueTasks[0].dueDate || 'earlier'}.`,
      severity: 'critical',
      domain: 'life',
      sourceType: 'task',
      sourceId: overdueTasks[0].id,
      targetView: 'tasks',
      createdAt: nowIso,
      isRead: false,
    });
  }

  // 2. Academic attendance thresholds
  for (const subject of state.academicSubjects) {
    if (subject.totalClasses <= 0) continue;
    const pct = (subject.attendedClasses / subject.totalClasses) * 100;
    if (pct < subject.targetAttendancePercentage) {
      items.push({
        id: `notif-attendance-${subject.id}`,
        title: `Attendance Below Target: ${subject.code}`,
        message: `${subject.name} is at ${pct.toFixed(1)}% (target ${subject.targetAttendancePercentage}%).`,
        severity: 'critical',
        domain: 'development',
        sourceType: 'academics',
        sourceId: subject.id,
        targetView: 'learning',
        createdAt: nowIso,
        isRead: false,
      });
    }
  }

  // 3. Upcoming exams within 7 days
  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  for (const exam of state.academicExams) {
    if (!exam.examDate) continue;
    const diffDays = Math.ceil((new Date(`${exam.examDate}T00:00:00`).getTime() - todayMs) / 86400000);
    if (diffDays >= 0 && diffDays <= 7) {
      items.push({
        id: `notif-exam-${exam.id}`,
        title: `Exam in ${diffDays === 0 ? 'Today' : `${diffDays}d`}: ${exam.title}`,
        message: `Syllabus coverage is at ${exam.syllabusCoveragePercentage}%.`,
        severity: diffDays <= 2 ? 'critical' : 'warning',
        domain: 'development',
        sourceType: 'academics',
        sourceId: exam.id,
        targetView: 'learning',
        createdAt: nowIso,
        isRead: false,
      });
    }
  }

  // 4. Budget alerts for current month
  const currentMonth = todayStr.slice(0, 7);
  for (const budget of state.financeBudgets) {
    if (budget.month !== currentMonth || budget.monthlyLimit <= 0) continue;
    const spent = state.financeTransactions
      .filter((t) => t.type === 'expense' && t.category === budget.category && t.date.startsWith(currentMonth))
      .reduce((sum, t) => sum + t.amount, 0);
    const ratio = spent / budget.monthlyLimit;
    if (ratio >= 0.9) {
      items.push({
        id: `notif-budget-${budget.id}-${currentMonth}`,
        title: ratio >= 1 ? `Budget Exceeded: ${budget.category}` : `Budget Near Limit: ${budget.category}`,
        message: `${formatCurrencyINR(spent)} spent of ${formatCurrencyINR(budget.monthlyLimit)} monthly cap.`,
        severity: ratio >= 1 ? 'critical' : 'warning',
        domain: 'development',
        sourceType: 'finance',
        sourceId: budget.id,
        targetView: 'finance',
        createdAt: nowIso,
        isRead: false,
      });
    }
  }

  // 5. At-risk or critical deadlines on goals
  for (const goal of state.goals) {
    if (goal.isArchived || goal.status === 'completed' || !goal.targetDate) continue;
    const daysLeft = Math.ceil((new Date(`${goal.targetDate}T00:00:00`).getTime() - todayMs) / 86400000);
    if ((goal.status === 'at-risk' || (daysLeft >= 0 && daysLeft <= 7 && goal.progress < 75))) {
      items.push({
        id: `notif-goal-${goal.id}`,
        title: `Goal Attention: ${goal.title}`,
        message: `${goal.progress}% complete with ${Math.max(0, daysLeft)} day(s) remaining.`,
        severity: 'warning',
        domain: 'life',
        sourceType: 'goal',
        sourceId: goal.id,
        targetView: 'goals',
        createdAt: nowIso,
        isRead: false,
      });
    }
  }

  // 6. Evening review reminder prompt
  const hasReviewedToday = state.eveningReviews.some((r) => r.date === todayStr);
  if (!hasReviewedToday && new Date().getHours() >= 19) {
    items.push({
      id: `notif-review-${todayStr}`,
      title: 'Evening Shutdown Ready',
      message: 'Log today’s reflection and lock tomorrow’s top 3 priorities.',
      severity: 'info',
      domain: 'command',
      sourceType: 'review',
      targetView: 'cadence',
      createdAt: nowIso,
      isRead: false,
    });
  }

  const severityOrder: Record<SystemNotification['severity'], number> = {
    critical: 0,
    warning: 1,
    info: 2,
    success: 3,
  };

  return items
    .filter((item) => !dismissedSet.has(item.id))
    .map((item) => ({
      ...item,
      isRead: readSet.has(item.id),
    }))
    .sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}
