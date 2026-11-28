import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../src/db';
import { LifeOSRepository } from '../src/db/repository';
import useStore from '../src/store/useStore';
import { buildDashboardViewModel } from '../src/lib/dashboardSelectors';
import { buildRitContext } from '../src/lib/ritEngine';
import { filterVisible, isSameLocalDate, toLocalDateString } from '../src/lib/dates';
import { renderSafeMarkdownPreview } from '../src/pages/ObsidianPage';

describe('QA & Reliability Audit Regression Tests', () => {
  beforeEach(async () => {
    await db.goals.clear();
    await db.tasks.clear();
    await db.habits.clear();
    await db.habitEntries.clear();
    await db.financeTransactions.clear();
    await db.financeBudgets.clear();
    await db.savingsGoals.clear();
    await db.exercises.clear();
    await db.workoutSessions.clear();
    await db.bodyMetrics.clear();
    await db.fitnessGoals.clear();
    await db.academicSemesters.clear();
    await db.academicSubjects.clear();
    await db.academicAssignments.clear();
    await db.academicExams.clear();
    await db.timetableSlots.clear();
    await db.careerGoals.clear();
    await db.careerSkills.clear();
    await db.careerProjects.clear();
    await db.careerApplications.clear();
    await db.careerDocuments.clear();
    await db.eveningReviews.clear();
    await db.obsidianNotes.clear();
    await db.graphNodes.clear();
    await db.graphEdges.clear();
    await db.lifestyleItems.clear();
    await db.ritMemories.clear();
    await db.appMeta.clear();
    await db.appMeta.put({ key: 'initialized', value: true });

    useStore.setState({
      goals: [],
      tasks: [],
      habits: [],
      habitEntries: [],
      habitRoutines: [],
      financeTransactions: [],
      financeBudgets: [],
      savingsGoals: [],
      exercises: [],
      workoutSessions: [],
      bodyMetrics: [],
      fitnessGoals: [],
      academicSemesters: [],
      academicSubjects: [],
      academicAssignments: [],
      academicExams: [],
      timetableSlots: [],
      careerGoals: [],
      careerSkills: [],
      careerProjects: [],
      careerApplications: [],
      careerDocuments: [],
      eveningReviews: [],
      obsidianNotes: [],
      graphNodes: [],
      graphEdges: [],
      lifestyleItems: [],
      ritMemories: [],
      toasts: [],
    });
  });

  it('strips geminiApiKey from exported JSON backups', async () => {
    await LifeOSRepository.saveSettings({
      ...useStore.getState().settings,
      userName: 'Atharva',
      geminiApiKey: 'AIzaSySecretTestKey12345',
    });

    const exported = await LifeOSRepository.exportEntireDatabaseJSON();
    expect(exported).not.toContain('AIzaSySecretTestKey12345');

    const parsed = JSON.parse(exported);
    expect(parsed.version).toBe(2);
    expect(parsed.appVersion).toBe('3.0.0');
    expect(parsed.settings?.userName).toBe('Atharva');
    expect(parsed.settings?.geminiApiKey).toBeUndefined();
  });

  it('matches completedAt timestamps against local calendar dates instead of UTC prefixes', () => {
    // Pick a timestamp whose local date is derived accurately by Date methods
    const lateLocal = new Date(2026, 10, 28, 1, 30, 0);
    const localStr = toLocalDateString(lateLocal);
    const utcIso = lateLocal.toISOString();

    expect(isSameLocalDate(utcIso, localStr)).toBe(true);

    const vm = buildDashboardViewModel({
      isDemoMode: false,
      todayStr: localStr,
      tasks: [
        {
          id: 't-local',
          title: 'Late night study',
          priority: 'high',
          category: 'Academics',
          status: 'completed',
          isCompleted: true,
          completedAt: utcIso,
          subtasks: [],
          createdAt: utcIso,
          updatedAt: utcIso,
        },
      ],
      goals: [],
      habits: [],
      habitEntries: [],
      financeTransactions: [],
      academicSubjects: [],
      academicAssignments: [],
      academicExams: [],
      timetableSlots: [],
      workoutSessions: [],
      eveningReviews: [],
      lifestyleItems: [],
    });

    expect(vm.completedTodayCount).toBe(1);

    const ritSummary = buildRitContext(
      {
        settings: useStore.getState().settings,
        tasks: [
          {
            id: 't-local',
            title: 'Late night study',
            priority: 'high',
            category: 'Academics',
            status: 'completed',
            isCompleted: true,
            completedAt: utcIso,
            subtasks: [],
            createdAt: utcIso,
            updatedAt: utcIso,
          },
        ],
        goals: [],
        habits: [],
        habitEntries: [],
        financeTransactions: [],
        financeBudgets: [],
        academicSubjects: [],
        academicAssignments: [],
        academicExams: [],
        workoutSessions: [],
        careerProjects: [],
        careerApplications: [],
        obsidianNotes: [],
        lifestyleItems: [],
        ritMemories: [],
      },
      localStr
    );

    expect(ritSummary.completedLast7Days).toBe(1);
  });

  it('prevents duplicate habitEntries per (habitId, date) across concurrent toggles and progress logs', async () => {
    const habit = {
      id: 'h-water',
      name: 'Hydration',
      category: 'Health',
      type: 'boolean' as const,
      scheduleType: 'daily' as const,
      streak: 0,
      longestStreak: 0,
      totalCompletions: 0,
      entries: [],
      createdAt: '2026-11-28T00:00:00.000Z',
    };

    useStore.setState({ habits: [habit], habitEntries: [] });
    await LifeOSRepository.saveHabit(habit);

    // Seed two stale duplicate entries for the same habit + date
    await LifeOSRepository.saveHabitEntry({
      id: 'dup-1',
      habitId: 'h-water',
      date: '2026-11-28',
      completed: false,
      status: 'partial',
      value: 1,
    });
    await LifeOSRepository.saveHabitEntry({
      id: 'dup-2',
      habitId: 'h-water',
      date: '2026-11-28',
      completed: true,
      status: 'completed',
      value: 2,
    });

    useStore.setState({
      habitEntries: await db.habitEntries.toArray(),
    });

    await useStore.getState().recordHabitProgress('h-water', '2026-11-28', 1);
    const dbEntriesAfterProgress = await db.habitEntries.toArray();
    expect(dbEntriesAfterProgress.filter((e) => e.habitId === 'h-water' && e.date === '2026-11-28').length).toBe(1);

    await useStore.getState().toggleHabitEntry('h-water', '2026-11-28');
    await Promise.all([
      useStore.getState().toggleHabitEntry('h-water', '2026-11-29'),
      useStore.getState().toggleHabitEntry('h-water', '2026-11-29'),
    ]);

    const allEntries = await db.habitEntries.toArray();
    expect(allEntries.filter((e) => e.habitId === 'h-water' && e.date === '2026-11-29').length).toBeLessThanOrEqual(1);
  });

  it('resets every domain slice and assistant chat during resetToFreshSlate()', async () => {
    useStore.setState({
      academicExams: [
        {
          id: 'ex-1',
          subjectId: 'sub-1',
          title: 'Midsem',
          date: '2026-12-01',
        },
      ],
      financeBudgets: [{ id: 'b-1', category: 'Food', monthlyLimit: 5000 }],
      eveningReviews: [
        {
          id: 'rev-1',
          date: '2026-11-28',
          reflection: 'Solid progress',
          rating: 5,
          tasksCompleted: [],
          tasksPending: [],
          habitsCompleted: [],
          habitsMissed: [],
          tomorrowPriorities: ['Ship tests'],
          createdAt: '2026-11-28T20:00:00.000Z',
        },
      ],
    });
    useStore.getState().addAssistantMessage({
      role: 'user',
      content: 'Plan my week',
      provider: 'local',
    });

    await useStore.getState().resetToFreshSlate();

    const state = useStore.getState();
    expect(state.academicExams).toEqual([]);
    expect(state.financeBudgets).toEqual([]);
    expect(state.eveningReviews).toEqual([]);
    expect(state.assistantMessages.length).toBe(1);
    expect(state.settings.isDemoMode).toBe(false);
    expect(state.settings.onboardingCompleted).toBe(false);
  });

  it('persists and rehydrates RIT assistantMessages across initializeFromDB()', async () => {
    // First, verify initialized DB with no saved ritMessages preserves default greeting array
    await useStore.getState().initializeFromDB();
    expect(Array.isArray(useStore.getState().assistantMessages)).toBe(true);
    expect(useStore.getState().assistantMessages.length).toBeGreaterThan(0);

    const id = useStore.getState().addAssistantMessage({
      role: 'user',
      content: 'Remember my ML exam is next Friday',
      provider: 'local',
    });
    useStore.getState().updateAssistantMessage(id, { content: 'Updated prompt text' });

    // Wait briefly for fire-and-forget DB write
    await new Promise((r) => setTimeout(r, 30));

    // Clear in-memory messages and rehydrate from IndexedDB
    useStore.setState({ assistantMessages: [] });
    await useStore.getState().initializeFromDB();

    const hydrated = useStore.getState().assistantMessages;
    expect(hydrated.some((m) => m.id === id && m.content === 'Updated prompt text')).toBe(true);
  });

  it('escapes HTML injection payloads in Obsidian Markdown preview and respects heading hierarchy', () => {
    const unsafeInput =
      '### Subheading\n<img src=x onerror="alert(1)"><script>window.__xss=1</script>\n[[Raft Paper]] and `code`';
    const html = renderSafeMarkdownPreview(unsafeInput);

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    expect(html).toContain('<h3');
    expect(html).toContain('[[Raft Paper]]');
    expect(html).toContain('<code');
  });

  it('filters demo and soft-deleted records uniformly via filterVisible()', () => {
    const sample = [
      { id: '1', isDemo: false, deletedAt: null },
      { id: '2', isDemo: true, deletedAt: null },
      { id: '3', isDemo: false, deletedAt: '2026-11-28T00:00:00.000Z' },
    ];
    expect(filterVisible(sample, false).map((i) => i.id)).toEqual(['1']);
    expect(filterVisible(sample, true).map((i) => i.id)).toEqual(['1', '2']);
  });
});
