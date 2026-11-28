import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildRitMetricsSnapshot,
  buildRitWorkspaceContext,
  detectRitActionIntent,
  generateRitLocalResponse,
  type RitWorkspaceState,
} from '../src/lib/ritEngine';
import { todayLocal } from '../src/lib/dates';

function makeEmptyState(overrides: Partial<RitWorkspaceState> = {}): RitWorkspaceState {
  return {
    userName: 'Atharva',
    currency: '₹',
    isDemoMode: false,
    tasks: [],
    goals: [],
    habits: [],
    habitEntries: [],
    financeTransactions: [],
    financeBudgets: [],
    workoutSessions: [],
    fitnessGoals: [],
    academicSubjects: [],
    academicAssignments: [],
    academicExams: [],
    timetableSlots: [],
    careerProjects: [],
    careerApplications: [],
    careerSkills: [],
    eveningReviews: [],
    lifestyleItems: [],
    ritMemories: [],
    ...overrides,
  };
}

describe('RIT Intelligence Engine', () => {
  beforeEach(() => {
    // clean deterministic runs
  });

  it('isolates demo records when isDemoMode is false', () => {
    const todayStr = todayLocal();
    const state = makeEmptyState({
      tasks: [
        {
          id: 'demo-1',
          title: 'Demo task should be hidden',
          priority: 'high',
          dueDate: todayStr,
          status: 'todo',
          isCompleted: false,
          isOverdue: false,
          tags: [],
          subtasks: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isDemo: true,
        },
        {
          id: 'real-1',
          title: 'Real user task',
          priority: 'critical',
          dueDate: todayStr,
          status: 'todo',
          isCompleted: false,
          isOverdue: false,
          tags: [],
          subtasks: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isDemo: false,
        },
      ],
    });

    const snap = buildRitMetricsSnapshot(state);
    expect(snap.todayTasks).toHaveLength(1);
    expect(snap.todayTasks[0].title).toBe('Real user task');
  });

  it('gives honest zero metrics on clean-slate workspace without fabricated numbers', () => {
    const snap = buildRitMetricsSnapshot(makeEmptyState());
    const ctx = buildRitWorkspaceContext(makeEmptyState(), snap);

    expect(ctx.pendingTasksCount).toBe(0);
    expect(ctx.productivityScore).toBe(0);
    expect(ctx.monthlySpendFormatted).toBe('₹0');

    const reply = generateRitLocalResponse('Plan my day.', makeEmptyState());
    expect(reply.content).toContain('Daily Rhythm Plan');
  });

  it('prepares confirmation-gated create_task, create_goal, and create_transaction actions without mutating directly', () => {
    const state = makeEmptyState();

    const taskIntent = detectRitActionIntent('Add a task to revise OS notes at 6 PM.', state);
    expect(taskIntent?.pendingAction?.type).toBe('create_task');

    const goalIntent = detectRitActionIntent('Create goal finish DSA Sheet', state);
    expect(goalIntent?.pendingAction?.type).toBe('create_goal');

    const expenseIntent = detectRitActionIntent('Log expense 240 for metro pass', state);
    expect(expenseIntent?.pendingAction?.type).toBe('create_transaction');
    if (expenseIntent?.pendingAction?.type === 'create_transaction') {
      expect(expenseIntent.pendingAction.amount).toBe(240);
      expect(expenseIntent.pendingAction.category).toBe('Transport');
    }
  });
});
