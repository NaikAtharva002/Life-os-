import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TasksPage from '../src/pages/TasksPage';
import useStore from '../src/store/useStore';
import { LifeOSRepository } from '../src/db/repository';
import { db } from '../src/db';
import { toLocalDateString } from '../src/lib/dates';
import {
  computePeriodComparison,
  computeTaskAnalytics,
  type TaskAnalyticsFilter,
} from '../src/services/taskAnalyticsService';
import type { CareerProject, Task, TaskTimeSession } from '../src/types';

function makeDateOffset(baseDateStr: string, offsetDays: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offsetDays);
  return toLocalDateString(dt);
}

describe('Advanced Task Analytics & Time-Tracking System', () => {
  const todayStr = '2026-11-26'; // Thursday
  const projects: CareerProject[] = [
    {
      id: 'proj-alpha',
      title: 'Alpha Platform',
      description: 'Core infra',
      techStack: ['TS'],
      status: 'in-progress',
      featured: true,
    },
    {
      id: 'proj-beta',
      title: 'Beta Growth',
      description: 'Docs & onboarding',
      techStack: ['React'],
      status: 'in-progress',
      featured: false,
    },
  ];

  const baseFilter: TaskAnalyticsFilter = {
    range: 'all',
    projectId: 'all',
    priority: 'all',
    status: 'all',
    category: 'all',
  };

  beforeEach(async () => {
    localStorage.clear();
    await db.delete();
    await db.open();
    await useStore.getState().initializeFromDB();
    useStore.setState({
      isLoaded: true,
      tasks: [],
      taskTimeSessions: [],
      activeTaskTimer: null,
      careerProjects: projects,
    });
    for (const p of projects) {
      await LifeOSRepository.saveCareerProject(p);
    }
  });

  it('computes accurate metrics from historical tasks & sessions and handles missing/empty records without fabrication', () => {
    // Empty history must report nulls instead of fabricated sample percentages
    const emptyReport = computeTaskAnalytics([], [], projects, baseFilter, { todayStr });
    expect(emptyReport.totalTasks).toBe(0);
    expect(emptyReport.completionRate).toBeNull();
    expect(emptyReport.overduePercentage).toBeNull();
    expect(emptyReport.estimationAccuracyPct).toBeNull();
    expect(emptyReport.avgCompletionMinutes).toBeNull();
    expect(emptyReport.insights).toHaveLength(0);

    const tasks: Task[] = [
      {
        id: 't1',
        title: 'Design Auth API',
        priority: 'critical',
        category: 'Engineering',
        status: 'completed',
        careerProjectId: 'proj-alpha',
        estimatedDuration: 60,
        actualDuration: 90,
        subtasks: [],
        isCompleted: true,
        isOverdue: false,
        startDate: '2026-11-24',
        completedAt: '2026-11-24T10:00:00',
        createdAt: '2026-11-24T08:00:00',
        updatedAt: '2026-11-24T10:00:00',
      },
      {
        id: 't2',
        title: 'Write Docs',
        priority: 'high',
        category: 'Docs',
        status: 'completed',
        careerProjectId: 'proj-beta',
        estimatedDuration: 40,
        actualDuration: 40,
        subtasks: [],
        isCompleted: true,
        isOverdue: false,
        startDate: '2026-11-25',
        completedAt: '2026-11-25T06:00:00',
        createdAt: '2026-11-25T04:00:00',
        updatedAt: '2026-11-25T06:00:00',
      },
      {
        id: 't3',
        title: 'Blocked Release Step',
        priority: 'high',
        category: 'Engineering',
        status: 'todo',
        careerProjectId: 'proj-alpha',
        dependsOnTaskIds: ['t1'],
        estimatedDuration: 50,
        actualDuration: 0,
        dueDate: '2026-11-23',
        subtasks: [],
        isCompleted: false,
        isOverdue: true,
        createdAt: '2026-11-20T09:00:00',
        updatedAt: '2026-11-20T09:00:00',
      },
      {
        id: 't4',
        title: 'Future Refactor',
        priority: 'low',
        category: 'Engineering',
        status: 'todo',
        careerProjectId: 'proj-alpha',
        dependsOnTaskIds: ['t3'],
        estimatedDuration: 30,
        dueDate: '2026-11-22', // overdue incomplete (< todayStr)
        subtasks: [],
        isCompleted: false,
        isOverdue: false,
        createdAt: '2026-11-20T09:00:00',
        updatedAt: '2026-11-20T09:00:00',
      },
      {
        id: 't5',
        title: 'Clean Upcoming Task',
        priority: 'medium',
        category: 'Ops',
        status: 'in_progress',
        dueDate: '2026-11-29',
        subtasks: [],
        isCompleted: false,
        isOverdue: false,
        createdAt: '2026-11-26T09:00:00',
        updatedAt: '2026-11-26T09:00:00',
      },
    ];

    const sessions: TaskTimeSession[] = [
      {
        id: 's1',
        taskId: 't1',
        userId: 'workspace-default',
        sessionStart: '2026-11-24T08:00:00',
        sessionEnd: '2026-11-24T09:30:00',
        durationMinutes: 90,
        timezone: 'Asia/Kolkata',
        localDate: '2026-11-24',
        source: 'inline_timer',
        createdAt: '2026-11-24T09:30:00',
        updatedAt: '2026-11-24T09:30:00',
      },
      {
        id: 's2',
        taskId: 't2',
        userId: 'workspace-default',
        sessionStart: '2026-11-25T05:00:00',
        sessionEnd: '2026-11-25T05:40:00',
        durationMinutes: 40,
        timezone: 'Asia/Kolkata',
        localDate: '2026-11-25',
        source: 'focus_timer',
        createdAt: '2026-11-25T05:40:00',
        updatedAt: '2026-11-25T05:40:00',
      },
    ];

    const report = computeTaskAnalytics(tasks, sessions, projects, baseFilter, { todayStr });

    // A. Completion Rate: 2 / 5 = 40%
    expect(report.completedTasks).toBe(2);
    expect(report.totalTasks).toBe(5);
    expect(report.completionRate).toBe(40);

    // B. Overdue Rate: 2 overdue (t3, t4) / 3 incomplete = 66.7%
    expect(report.activeTasks).toBe(3);
    expect(report.overdueTasks).toBe(2);
    expect(report.overduePercentage).toBe(66.7);

    // C. Estimation Accuracy (t1: 60 vs 90 -> 66.7%, t2: 40 vs 40 -> 100%; mean = 83.3%, bias = +30%)
    expect(report.estimationSampleCount).toBe(2);
    expect(report.estimationAccuracyPct).toBe(83.3);
    expect(report.estimationBiasPct).toBe(30);

    // D. Average Completion Time: t1 (00:00->10:00 = 600m), t2 (00:00->06:00 = 360m) -> avg 480m (8h)
    expect(report.completionTimeSampleCount).toBe(2);
    expect(report.avgCompletionMinutes).toBe(480);
    expect(report.avgCompletionHours).toBe(8);

    // E. Planned vs Actual
    expect(report.plannedMinutes).toBe(180); // 60+40+50+30
    expect(report.actualMinutes).toBe(130); // 90+40

    // F & G. Priority & Project Breakdown
    const highPriority = report.priorityBreakdown.find((p) => p.priority === 'high')!;
    expect(highPriority.total).toBe(2);
    expect(highPriority.completed).toBe(1);
    expect(highPriority.completionRate).toBe(50);

    const alphaProj = report.projectBreakdown.find((p) => p.projectId === 'proj-alpha')!;
    expect(alphaProj.total).toBe(3);
    expect(alphaProj.completed).toBe(1);

    // Contextual observation for dependency-linked overdue tasks
    expect(report.insights.some((i) => i.id === 'overdue-dependencies')).toBe(true);

    // Project & Custom Date Filtering
    const betaFiltered = computeTaskAnalytics(
      tasks,
      sessions,
      projects,
      { ...baseFilter, projectId: 'proj-beta' },
      { todayStr }
    );
    expect(betaFiltered.totalTasks).toBe(1);
    expect(betaFiltered.completionRate).toBe(100);

    const customDateFiltered = computeTaskAnalytics(
      tasks,
      sessions,
      projects,
      { ...baseFilter, range: 'custom', customStart: '2026-11-25', customEnd: '2026-11-26' },
      { todayStr }
    );
    expect(customDateFiltered.completedTasks).toBe(1); // Only t2 completed in window
  });

  it('computes week/month/quarter comparisons accurately and handles zero historical baselines', () => {
    const currWeekTask: Task = {
      id: 'cw-1',
      title: 'This Week Task',
      priority: 'high',
      category: 'Work',
      status: 'completed',
      isCompleted: true,
      isOverdue: false,
      subtasks: [],
      completedAt: `${todayStr}T11:00:00`,
      createdAt: `${todayStr}T09:00:00`,
      updatedAt: `${todayStr}T11:00:00`,
    };
    const zeroBaseline = computePeriodComparison([currWeekTask], [], 'week', todayStr);
    expect(zeroBaseline.hasHistoricalData).toBe(false);
    const completedMetric = zeroBaseline.metrics.find((m) => m.key === 'completedTasks')!;
    expect(completedMetric.current).toBe(1);
    expect(completedMetric.previous).toBe(0);
    expect(completedMetric.percentageChange).toBeNull(); // Never Infinity/NaN

    // With previous week data -> accurate positive WoW %
    const prevWeekDay = makeDateOffset(todayStr, -7);
    const prevMonthDay = '2026-10-15';
    const prevQuarterDay = '2026-08-10';
    const tasksWithHistory: Task[] = [
      currWeekTask,
      { ...currWeekTask, id: 'cw-2', title: 'This Week 2' },
      {
        ...currWeekTask,
        id: 'pw-1',
        completedAt: `${prevWeekDay}T11:00:00`,
        createdAt: `${prevWeekDay}T09:00:00`,
        updatedAt: `${prevWeekDay}T11:00:00`,
      },
      {
        ...currWeekTask,
        id: 'pm-1',
        completedAt: `${prevMonthDay}T11:00:00`,
        createdAt: `${prevMonthDay}T09:00:00`,
        updatedAt: `${prevMonthDay}T11:00:00`,
      },
      {
        ...currWeekTask,
        id: 'pq-1',
        completedAt: `${prevQuarterDay}T11:00:00`,
        createdAt: `${prevQuarterDay}T09:00:00`,
        updatedAt: `${prevQuarterDay}T11:00:00`,
      },
    ];

    const weekCmp = computePeriodComparison(tasksWithHistory, [], 'week', todayStr);
    const weekDelta = weekCmp.metrics.find((m) => m.key === 'completedTasks')!;
    expect(weekDelta.current).toBe(2);
    expect(weekDelta.previous).toBe(1);
    expect(weekDelta.absoluteChange).toBe(1);
    expect(weekDelta.percentageChange).toBe(100);

    const monthCmp = computePeriodComparison(tasksWithHistory, [], 'month', todayStr);
    expect(monthCmp.metrics.find((m) => m.key === 'completedTasks')?.current).toBe(3);
    expect(monthCmp.metrics.find((m) => m.key === 'completedTasks')?.previous).toBe(1);

    const quarterCmp = computePeriodComparison(tasksWithHistory, [], 'quarter', todayStr);
    expect(quarterCmp.metrics.find((m) => m.key === 'completedTasks')?.current).toBe(4);
    expect(quarterCmp.metrics.find((m) => m.key === 'completedTasks')?.previous).toBe(1);
  });

  it('persists live/focus/manual time sessions to IndexedDB and renders interactive charts + pagination in /tasks Analytics', async () => {
    // Create 10 tasks so pagination (page size = 8 -> 2 pages) is active
    for (let i = 1; i <= 10; i++) {
      await useStore.getState().addTask({
        title: `Analytics Seed Task ${i}`,
        priority: i % 2 === 0 ? 'high' : 'medium',
        category: i <= 5 ? 'Engineering' : 'Design',
        status: i <= 6 ? 'completed' : 'todo',
        careerProjectId: i <= 6 ? 'proj-alpha' : 'proj-beta',
        estimatedDuration: 30,
        dueDate: toLocalDateString(new Date()),
        subtasks: [],
        isCompleted: i <= 6,
        isOverdue: false,
      });
    }

    const firstTask = useStore.getState().tasks.find((t) => !t.isCompleted)!;

    // 1. Live timer start/stop
    await useStore.getState().startTaskTimer(firstTask.id);
    expect(useStore.getState().activeTaskTimer?.taskId).toBe(firstTask.id);
    const stoppedSession = await useStore.getState().stopTaskTimer('Live timer sprint');
    expect(stoppedSession).not.toBeNull();
    expect(stoppedSession!.durationMinutes).toBeGreaterThanOrEqual(1);

    // 2. Focus sprint session
    await useStore.getState().recordTaskFocusDuration(firstTask.id, 25);

    // Verify persistence across simulated DB reload
    const hydrated = await LifeOSRepository.initialize();
    expect(hydrated.taskTimeSessions).toHaveLength(2);
    const hydratedTask = hydrated.tasks.find((t) => t.id === firstTask.id)!;
    expect(hydratedTask.actualDuration).toBeGreaterThanOrEqual(26);

    render(<TasksPage />);

    fireEvent.click(screen.getByRole('tab', { name: /Analytics/i }));

    await waitFor(() => {
      expect(screen.getByRole('region', { name: /Task analytics workspace/i })).toBeInTheDocument();
    });

    // Verify all 6 interactive charts render
    expect(screen.getByRole('img', { name: /Daily task completion line chart/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Weekly productivity bar chart/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Priority distribution donut chart/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Planned versus actual duration comparison chart/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Project completion horizontal bar chart/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Task completion consistency calendar heatmap/i })).toBeInTheDocument();

    // Verify pagination works (10 tasks / 8 per page = 2 pages)
    expect(screen.getByText(/Page 1 of 2/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Next$/i }));
    expect(screen.getByText(/Page 2 of 2/i)).toBeInTheDocument();

    // Log a manual work session directly from Analytics dashboard
    fireEvent.click(screen.getByRole('button', { name: /Log Work Session/i }));
    fireEvent.change(screen.getByLabelText('Session start time'), { target: { value: '10:00' } });
    fireEvent.change(screen.getByLabelText('Session end time'), { target: { value: '10:45' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Session/i }));

    await waitFor(() => {
      expect(useStore.getState().taskTimeSessions).toHaveLength(3);
    });

    // Interactive filter -> empty state shows honest zero-data notice (no fabricated metrics)
    fireEvent.change(screen.getByLabelText('Analytics priority filter'), {
      target: { value: 'critical' },
    });
    expect(screen.getByText(/Insufficient task analytics data for this selection/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Reset Filters/i })[0]);
    expect(screen.getByRole('img', { name: /Daily task completion line chart/i })).toBeInTheDocument();
  }, 15000);
});
