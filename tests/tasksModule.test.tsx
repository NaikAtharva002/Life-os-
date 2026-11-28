import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import TasksPage from '../src/pages/TasksPage';
import useStore from '../src/store/useStore';
import { LifeOSRepository } from '../src/db/repository';
import { db } from '../src/db';
import { todayLocal } from '../src/lib/dates';
import {
  DEFAULT_PRIORITY_WEIGHTS,
  computeSmartPriority,
  detectDeadlineRisks,
  generateSmartPriorityOverview,
  generateSmartScheduleSlots,
  analyzeWorkload,
  analyzeOverdueTasks,
  generateTaskRecommendations,
  generateTaskBreakdown,
  normalizeWeightsTo100,
} from '../src/services/taskIntelligenceService';
import { buildUnifiedCalendarEvents } from '../src/services/calendarService';

describe('Tasks Module Redesign — CRUD, Persistence, Views, Intelligence & Integrations', () => {
  const todayStr = todayLocal();

  beforeEach(async () => {
    await db.delete();
    await db.open();
    await useStore.getState().initializeFromDB();

    useStore.setState({
      isLoaded: true,
      tasks: [],
      goals: [
        {
          id: 'g-proj',
          title: 'Launch Life OS 4.0',
          description: 'Ship unified tasks module',
          priority: 'critical',
          type: 'short-term',
          category: 'Projects',
          measurementType: 'completion',
          progress: 0,
          milestones: [],
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          isArchived: false,
        },
      ],
      careerProjects: [
        {
          id: 'proj-1',
          title: 'Life OS Core',
          description: 'Personal Operating System',
          techStack: ['React', 'TypeScript'],
          status: 'in-progress',
          featured: true,
        },
      ],
      academicSubjects: [
        {
          id: 'sub-1',
          semesterId: 'sem-1',
          name: 'Operating Systems',
          code: 'CS301',
          credits: 4,
          color: '#38BDF8',
          targetAttendancePercentage: 75,
          totalClasses: 20,
          attendedClasses: 12,
        },
      ],
      timetableSlots: [],
      eveningReviews: [],
      obsidianNotes: [
        {
          id: 'note-1',
          title: 'Task Architecture Spec',
          folder: 'Projects',
          content: 'Define schema; Build smart engine; Verify IndexedDB persistence.',
          tags: ['tasks', 'architecture'],
          createdAt: '2026-11-20T00:00:00.000Z',
          updatedAt: '2026-11-20T00:00:00.000Z',
        },
      ],
    });
    await LifeOSRepository.saveGoal(useStore.getState().goals[0]);
    await LifeOSRepository.saveCareerProject(useStore.getState().careerProjects[0]);
  });

  it('supports full Task CRUD with startDate, attachments, project/goal linkage, and IndexedDB persistence on reload', async () => {
    await useStore.getState().addTask({
      title: 'Implement Task Timeline',
      description: 'Render Gantt bars across 14 days',
      priority: 'high',
      category: 'Projects',
      status: 'todo',
      startDate: todayStr,
      dueDate: todayStr,
      estimatedDuration: 60,
      goalId: 'g-proj',
      careerProjectId: 'proj-1',
      tags: ['timeline'],
      subtasks: [{ id: 'st-1', title: 'Build day grid', isCompleted: false }],
      attachments: [
        {
          id: 'att-1',
          name: 'Task Architecture Spec',
          type: 'note',
          urlOrRef: 'note-1',
          addedAt: new Date().toISOString(),
        },
      ],
      isCompleted: false,
      isOverdue: false,
    });

    const created = useStore.getState().tasks[0];
    expect(created.title).toBe('Implement Task Timeline');
    expect(created.startDate).toBe(todayStr);
    expect(created.attachments).toHaveLength(1);

    await useStore.getState().updateTask(created.id, { title: 'Implement Task Timeline v2', actualDuration: 30 });
    await useStore.getState().completeTask(created.id);

    // Goal & Project integration on completion
    expect(useStore.getState().goals.find((g) => g.id === 'g-proj')?.progress).toBe(100);
    expect(useStore.getState().careerProjects.find((p) => p.id === 'proj-1')?.status).toBe('completed');

    // Calendar integration
    const calEvents = buildUnifiedCalendarEvents(useStore.getState());
    expect(calEvents.some((e) => e.kind === 'task' && e.title === 'Implement Task Timeline v2')).toBe(true);

    // Simulate page refresh from IndexedDB
    const hydrated = await LifeOSRepository.initialize();
    const persistedTask = hydrated.tasks.find((t) => t.id === created.id);
    expect(persistedTask?.title).toBe('Implement Task Timeline v2');
    expect(persistedTask?.actualDuration).toBe(30);
    expect(persistedTask?.isCompleted).toBe(true);
    expect(hydrated.careerProjects.find((p) => p.id === 'proj-1')?.status).toBe('completed');
  });

  it('cleans dependent task links when deleting a blocker task and supports bulk + reorder operations', async () => {
    await useStore.getState().addTask({
      title: 'Blocker Task',
      priority: 'high',
      category: 'Work',
      status: 'todo',
      dueDate: todayStr,
      subtasks: [],
      isCompleted: false,
      isOverdue: false,
    });
    const blockerId = useStore.getState().tasks[0].id;

    await useStore.getState().addTask({
      title: 'Downstream Task',
      priority: 'medium',
      category: 'Work',
      status: 'todo',
      dueDate: todayStr,
      dependsOnTaskIds: [blockerId],
      subtasks: [],
      isCompleted: false,
      isOverdue: false,
    });
    const downstreamId = useStore.getState().tasks[0].id;

    await useStore.getState().reorderTasks([downstreamId, blockerId]);
    expect(useStore.getState().tasks.find((t) => t.id === downstreamId)?.order).toBe(0);

    await useStore.getState().deleteTask(blockerId);
    expect(useStore.getState().tasks.find((t) => t.id === downstreamId)?.dependsOnTaskIds).toEqual([]);

    await useStore.getState().bulkUpdateTasks([downstreamId], { priority: 'critical' });
    expect(useStore.getState().tasks.find((t) => t.id === downstreamId)?.priority).toBe('critical');

    await useStore.getState().bulkCompleteTasks([downstreamId]);
    expect(useStore.getState().tasks.find((t) => t.id === downstreamId)?.isCompleted).toBe(true);

    await useStore.getState().bulkDeleteTasks([downstreamId]);
    expect(useStore.getState().tasks).toHaveLength(0);
  });

  it('computes configurable Smart Priority scores, risks, workload, smart schedules, recommendations, and structural AI breakdown', async () => {
    await useStore.getState().addTask({
      title: 'Critical Overdue Blocker',
      priority: 'critical',
      category: 'Projects',
      status: 'todo',
      dueDate: '2026-11-20',
      estimatedDuration: 90,
      goalId: 'g-proj',
      careerProjectId: 'proj-1',
      subtasks: [],
      isCompleted: false,
      isOverdue: true,
    });
    await useStore.getState().addTask({
      title: 'Undated Inbox Item',
      priority: 'low',
      category: 'General',
      status: 'backlog',
      estimatedDuration: 20,
      subtasks: [],
      isCompleted: false,
      isOverdue: false,
    });

    const state = useStore.getState();
    const ctx = {
      tasks: state.tasks,
      goals: state.goals,
      careerProjects: state.careerProjects,
      academicSubjects: state.academicSubjects,
      timetableSlots: state.timetableSlots,
      eveningReviews: state.eveningReviews,
      obsidianNotes: state.obsidianNotes,
    };

    const overdueTask = state.tasks.find((t) => t.title === 'Critical Overdue Blocker')!;
    const inboxTask = state.tasks.find((t) => t.title === 'Undated Inbox Item')!;

    const overdueScore = computeSmartPriority(overdueTask, ctx, todayStr);
    const inboxScore = computeSmartPriority(inboxTask, ctx, todayStr);
    expect(overdueScore.score).toBeGreaterThan(inboxScore.score);
    expect(overdueScore.explanation.length).toBeGreaterThan(0);

    const risks = detectDeadlineRisks(state.tasks, todayStr);
    expect(risks.some((r) => r.kind === 'overdue')).toBe(true);

    const overdueSummary = analyzeOverdueTasks(state.tasks, todayStr);
    expect(overdueSummary.count).toBe(1);

    const workload = analyzeWorkload(state.tasks, state.timetableSlots, todayStr);
    expect(workload).toHaveLength(7);

    const suggestions = generateSmartScheduleSlots(ctx, todayStr);
    expect(suggestions.length).toBeGreaterThan(0);

    const recs = generateTaskRecommendations(ctx, todayStr);
    expect(recs.some((r) => r.sourceModule === 'academics')).toBe(true);

    const breakdown = await generateTaskBreakdown(
      { title: 'Task Architecture Spec', description: 'Define schema; Build smart engine; Verify IndexedDB persistence.' },
      ctx
    );
    expect(breakdown.source).toBe('local-engine');
    expect(breakdown.steps.length).toBeGreaterThanOrEqual(3);
  });

  it('renders all 6 IA tabs, preserves search/filters across List, Kanban, Calendar, and Timeline views, and opens Intelligence panel', async () => {
    await useStore.getState().addTask({
      title: 'Alpha Sprint Task',
      priority: 'high',
      category: 'Projects',
      status: 'todo',
      startDate: todayStr,
      dueDate: todayStr,
      careerProjectId: 'proj-1',
      subtasks: [],
      isCompleted: false,
      isOverdue: false,
    });
    await useStore.getState().addTask({
      title: 'Beta Inbox Task',
      priority: 'low',
      category: 'General',
      status: 'backlog',
      subtasks: [],
      isCompleted: false,
      isOverdue: false,
    });

    render(<TasksPage />);

    expect(screen.getByRole('tab', { name: /Inbox/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /My Day/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Upcoming/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /All Tasks/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Projects/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Completed/i })).toBeInTheDocument();

    // Switch to All Tasks and filter by "Alpha"
    fireEvent.click(screen.getByRole('tab', { name: /All Tasks/i }));
    const searchInput = screen.getByPlaceholderText(/Search tasks/i);
    fireEvent.change(searchInput, { target: { value: 'Alpha' } });

    const workspace = () => within(screen.getByRole('region', { name: /Task view workspace/i }));
    expect(workspace().getByText('Alpha Sprint Task')).toBeInTheDocument();
    expect(workspace().queryByText('Beta Inbox Task')).not.toBeInTheDocument();

    // Switch to Kanban — filter context preserved
    fireEvent.click(screen.getByRole('button', { name: /^Kanban$/i }));
    expect(workspace().getByText('Alpha Sprint Task')).toBeInTheDocument();
    expect(workspace().queryByText('Beta Inbox Task')).not.toBeInTheDocument();

    // Switch to Timeline — filter context preserved
    fireEvent.click(screen.getByRole('button', { name: /^Timeline$/i }));
    expect(workspace().getAllByText('Alpha Sprint Task').length).toBeGreaterThanOrEqual(1);
    expect(workspace().queryByText('Beta Inbox Task')).not.toBeInTheDocument();

    // Switch to Calendar — filter context preserved
    fireEvent.click(screen.getByRole('button', { name: /^Calendar$/i }));
    expect(workspace().getByText('Alpha Sprint Task')).toBeInTheDocument();

    // Toggle Intelligence panel
    fireEvent.click(screen.getByRole('button', { name: /Intelligence/i }));
    await waitFor(() => {
      expect(screen.getByText(/Task Intelligence & Scoring Weights/i)).toBeInTheDocument();
    });
  }, 20000);

  it('validates 8-factor Smart Prioritization across approaching deadlines, overdue tasks, missing metadata, dependencies, importance, and manual overrides with DB persistence', async () => {
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrowStr = tomorrowDate.toISOString().slice(0, 10);

    // 1. Task without deadline or links (missing metadata must stay low, not high)
    await useStore.getState().addTask({
      title: 'No Deadline Someday Idea',
      priority: 'low',
      category: 'General',
      status: 'backlog',
      subtasks: [],
      isCompleted: false,
      isOverdue: false,
    });

    // 2. Approaching deadline task linked to critical goal + featured project
    await useStore.getState().addTask({
      title: 'API Integration Blocker',
      priority: 'high',
      category: 'Projects',
      status: 'todo',
      dueDate: tomorrowStr,
      estimatedDuration: 45,
      goalId: 'g-proj',
      careerProjectId: 'proj-1',
      subtasks: [{ id: 's-1', title: 'Auth handshake', isCompleted: false }],
      isCompleted: false,
      isOverdue: false,
    });
    const blockerId = useStore.getState().tasks.find((t) => t.title === 'API Integration Blocker')!.id;

    // 3. Downstream blocked task
    await useStore.getState().addTask({
      title: 'Downstream QA',
      priority: 'high',
      category: 'Projects',
      status: 'todo',
      dueDate: tomorrowStr,
      dependsOnTaskIds: [blockerId],
      subtasks: [],
      isCompleted: false,
      isOverdue: false,
    });

    // 4. Overdue critical task
    await useStore.getState().addTask({
      title: 'Overdue Security Patch',
      priority: 'critical',
      category: 'Work',
      status: 'todo',
      dueDate: '2026-11-20',
      estimatedDuration: 25,
      subtasks: [],
      isCompleted: false,
      isOverdue: true,
    });

    // Weights always normalize to 100%
    const customWeights = normalizeWeightsTo100({
      ...DEFAULT_PRIORITY_WEIGHTS,
      deadlineProximity: 40,
      dependencies: 30,
    });
    const weightSum = Object.values(customWeights).reduce((a, b) => a + b, 0);
    expect(weightSum).toBe(100);

    const state = useStore.getState();
    const ctx = {
      tasks: state.tasks,
      goals: state.goals,
      careerProjects: state.careerProjects,
      academicSubjects: state.academicSubjects,
      timetableSlots: state.timetableSlots,
      eveningReviews: state.eveningReviews,
      obsidianNotes: state.obsidianNotes,
    };

    const undated = state.tasks.find((t) => t.title === 'No Deadline Someday Idea')!;
    const blocker = state.tasks.find((t) => t.title === 'API Integration Blocker')!;
    const blocked = state.tasks.find((t) => t.title === 'Downstream QA')!;
    const overdue = state.tasks.find((t) => t.title === 'Overdue Security Patch')!;

    // Missing metadata stays low (< 30)
    expect(undated.smartPriorityScore).toBeLessThan(30);
    expect(undated.smartPriorityLevel).toBe('low');

    // Blocker outscores blocked downstream task & has 8 factors summing to 100% weight
    const blockerSmart = computeSmartPriority(blocker, ctx, todayStr);
    expect(blockerSmart.factors).toHaveLength(8);
    expect(blockerSmart.factors.reduce((s, f) => s + f.weightPct, 0)).toBe(100);
    expect(blockerSmart.score).toBeGreaterThan(blocked.smartPriorityScore || 0);
    expect(blockerSmart.blocksCount).toBe(1);

    // Overdue task scores high/critical
    expect(overdue.smartPriorityScore).toBeGreaterThanOrEqual(55);

    // Manual override persists across reload and can be cleared back to AI classification
    await useStore.getState().setTaskPriorityOverride(undated.id, 'critical');
    let hydrated = await LifeOSRepository.initialize();
    let persistedUndated = hydrated.tasks.find((t) => t.id === undated.id)!;
    expect(persistedUndated.isPriorityOverridden).toBe(true);
    expect(persistedUndated.priorityOverride).toBe('critical');
    expect(persistedUndated.smartPriorityUpdatedAt).toBeTruthy();

    await useStore.getState().setTaskPriorityOverride(undated.id, null);
    hydrated = await LifeOSRepository.initialize();
    persistedUndated = hydrated.tasks.find((t) => t.id === undated.id)!;
    expect(persistedUndated.isPriorityOverridden).toBe(false);
    expect(persistedUndated.priority).toBe(persistedUndated.smartPriorityLevel);

    // Overview classifies Recommended Next, Top 3, Deadline Warnings, Complete First, Safe to Postpone
    const overview = generateSmartPriorityOverview(useStore.getState(), todayStr);
    expect(overview.recommendedNext).not.toBeNull();
    expect(overview.topThree.length).toBeGreaterThanOrEqual(3);
    expect(overview.completeBeforeOthers.some((x) => x.task.id === blocker.id)).toBe(true);
    expect(overview.safeToPostpone.some((x) => x.task.id === undated.id)).toBe(true);
    expect(overview.deadlineWarnings.length).toBeGreaterThanOrEqual(1);

    // UI Verification: Smart Priority section, Distribution Chart, and Explain Priority modal
    render(<TasksPage />);
    expect(screen.getByRole('region', { name: /Smart Priority Engine/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Priority distribution chart/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Explain Priority$/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Explain Smart Priority/i })).toBeInTheDocument();
    });
  });
});
