import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { APP_ROUTES, OS_DOMAIN_META, pathToViewMeta, viewIdToPath } from '../src/lib/routes';
import { buildUnifiedCalendarEvents, exportEventsToICS } from '../src/services/calendarService';
import { deriveSystemNotifications } from '../src/services/notificationService';
import { buildRagCorpus, retrieveRelevantContext } from '../src/services/ragService';
import {
  computeCausalInsights,
  computePerformanceSnapshot,
  computePredictiveInsights,
  computeRecommendations,
} from '../src/services/intelligenceService';
import Sidebar from '../src/components/Sidebar';
import InsightsPage from '../src/pages/InsightsPage';
import CalendarPage from '../src/pages/CalendarPage';
import useStore from '../src/store/useStore';

describe('Unified Personal OS Architecture', () => {
  beforeEach(() => {
    useStore.setState({
      tasks: [
        {
          id: 't-1',
          title: 'Distributed Systems Lab',
          priority: 'critical',
          category: 'Academics',
          status: 'todo',
          dueDate: '2026-11-27',
          isCompleted: false,
          isOverdue: true,
          subtasks: [],
          createdAt: '2026-11-25T10:00:00.000Z',
          updatedAt: '2026-11-25T10:00:00.000Z',
        },
        {
          id: 't-2',
          title: 'Ship RAG Retrieval Module',
          priority: 'high',
          category: 'Career',
          status: 'completed',
          dueDate: '2026-11-28',
          isCompleted: true,
          completedAt: '2026-11-28T11:00:00.000Z',
          isOverdue: false,
          actualDuration: 45,
          goalId: 'g-1',
          subtasks: [],
          createdAt: '2026-11-26T10:00:00.000Z',
          updatedAt: '2026-11-28T11:00:00.000Z',
        },
      ],
      goals: [
        {
          id: 'g-1',
          title: 'Master Distributed Systems',
          description: 'Build Raft consensus and pass exams',
          priority: 'critical',
          type: 'medium-term',
          category: 'Academic',
          targetDate: '2026-12-05',
          progress: 40,
          milestones: [],
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-20T00:00:00.000Z',
          isArchived: false,
        },
      ],
      habits: [
        {
          id: 'h-1',
          name: 'Deep Work Block',
          category: 'Focus',
          frequency: 'daily',
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          color: '#6366F1',
          icon: 'zap',
          streak: 0,
          longestStreak: 4,
          createdAt: '2026-11-01T00:00:00.000Z',
        },
      ],
      habitEntries: [],
      academicSubjects: [
        {
          id: 'sub-1',
          semesterId: 'sem-1',
          name: 'Distributed Systems',
          code: 'CS401',
          credits: 4,
          color: '#38BDF8',
          targetAttendancePercentage: 75,
          totalClasses: 20,
          attendedClasses: 13,
        },
      ],
      academicExams: [
        {
          id: 'ex-1',
          subjectId: 'sub-1',
          title: 'Midterm',
          examDate: '2026-11-30',
          syllabusCoveragePercentage: 65,
          weightagePercentage: 30,
        },
      ],
      academicAssignments: [],
      timetableSlots: [],
      workoutSessions: [
        {
          id: 'w-1',
          date: '2026-11-28',
          splitType: 'Push',
          title: 'Upper Body Strength',
          durationMinutes: 55,
          exercises: [],
          totalVolumeKg: 2400,
          createdAt: '2026-11-28T07:00:00.000Z',
        },
      ],
      financeTransactions: [
        {
          id: 'tx-1',
          type: 'expense',
          amount: 4800,
          category: 'Food',
          date: '2026-11-15',
          description: 'Groceries',
          paymentMethod: 'UPI',
          createdAt: '2026-11-15T12:00:00.000Z',
        },
      ],
      financeBudgets: [
        {
          id: 'b-1',
          category: 'Food',
          monthlyLimit: 5000,
          month: '2026-11',
        },
      ],
      careerProjects: [],
      careerApplications: [],
      eveningReviews: [
        {
          id: 'rev-1',
          date: '2026-11-27',
          tasksCompleted: ['t-2'],
          tasksPending: ['t-1'],
          habitsCompleted: ['h-1'],
          habitsMissed: [],
          goalProgress: [],
          reflection: 'Focused well after morning training session.',
          rating: 5,
          tomorrowPriorities: ['Finish Raft notes'],
          createdAt: '2026-11-27T21:30:00.000Z',
          updatedAt: '2026-11-27T21:30:00.000Z',
        },
        {
          id: 'rev-2',
          date: '2026-11-26',
          tasksCompleted: [],
          tasksPending: ['t-1'],
          habitsCompleted: [],
          habitsMissed: ['h-1'],
          goalProgress: [],
          reflection: 'Too many context switches.',
          rating: 2,
          tomorrowPriorities: [],
          createdAt: '2026-11-26T21:30:00.000Z',
          updatedAt: '2026-11-26T21:30:00.000Z',
        },
      ],
      obsidianNotes: [
        {
          id: 'n-1',
          title: 'Raft Consensus Study Guide',
          folder: 'Academics',
          content: 'Leader election, log replication, and safety invariants for CS401.',
          tags: ['raft', 'distributed-systems'],
          createdAt: '2026-11-20T00:00:00.000Z',
          updatedAt: '2026-11-25T00:00:00.000Z',
        },
      ],
    });
  });

  it('defines all 5 Personal OS domains and resolves routes & aliases cleanly', () => {
    expect(OS_DOMAIN_META.map((d) => d.section)).toEqual([
      'Command Center',
      'Life Management',
      'Intelligence Center',
      'Personal Development',
      'System Management',
    ]);
    expect(pathToViewMeta('/system').id).toBe('settings');
    expect(pathToViewMeta('/calendar').domainId).toBe('life');
    expect(pathToViewMeta('/insights').domainId).toBe('intelligence');
    expect(viewIdToPath('system')).toBe('/settings');
    expect(APP_ROUTES.some((r) => r.id === 'cadence' && r.inSidebar)).toBe(true);
  });

  it('aggregates unified calendar events and generates valid ICS output', () => {
    const state = useStore.getState();
    const events = buildUnifiedCalendarEvents(state);
    expect(events.some((e) => e.kind === 'task' && e.title === 'Distributed Systems Lab')).toBe(true);
    expect(events.some((e) => e.kind === 'exam' && e.title.includes('CS401'))).toBe(true);
    expect(events.some((e) => e.kind === 'workout')).toBe(true);
    expect(events.some((e) => e.kind === 'goal')).toBe(true);

    const ics = exportEventsToICS(events);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('derives cross-domain system notifications for overdue tasks, attendance, exams, and budgets', () => {
    const state = useStore.getState();
    const notifications = deriveSystemNotifications(state, '2026-11-28');
    expect(notifications.some((n) => n.sourceType === 'task')).toBe(true);
    expect(notifications.some((n) => n.sourceType === 'academics')).toBe(true);
    expect(notifications.some((n) => n.sourceType === 'finance')).toBe(true);
  });

  it('indexes OS records into a RAG corpus and ranks matching snippets accurately', () => {
    const state = useStore.getState();
    const corpus = buildRagCorpus(state);
    const hits = retrieveRelevantContext('Raft leader election CS401', corpus, 3);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].document.sourceId).toBe('n-1');
    expect(hits[0].matchedTerms).toContain('raft');
  });

  it('computes performance snapshot, causal insights, predictive forecasts, and recommendations', () => {
    const state = useStore.getState();
    const perf = computePerformanceSnapshot(state, '2026-11-28');
    expect(perf.focusMinutesLogged).toBe(45);
    expect(perf.academicHealth).toBe(65);

    const causal = computeCausalInsights(state);
    expect(causal.length).toBeGreaterThanOrEqual(2);

    const predictions = computePredictiveInsights(state, '2026-11-28');
    expect(predictions.some((p) => p.title.includes('CS401') && p.riskLevel === 'critical')).toBe(true);

    const recs = computeRecommendations(state, '2026-11-28');
    expect(recs.some((r) => r.impact === 'high')).toBe(true);
  });

  it('renders Sidebar with all 5 primary OS domains and renders CalendarPage and InsightsPage', () => {
    render(
      <Sidebar collapsed={false} setCollapsed={vi.fn()} mobileOpen={false} setMobileOpen={vi.fn()} />
    );
    expect(screen.getAllByText('Command Center').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Life Management')).toBeInTheDocument();
    expect(screen.getByText('Intelligence Center')).toBeInTheDocument();
    expect(screen.getByText('Personal Development')).toBeInTheDocument();
    expect(screen.getByText('System Management')).toBeInTheDocument();

    render(<CalendarPage />);
    expect(screen.getByText('Calendar & Unified Schedule')).toBeInTheDocument();

    render(<InsightsPage />);
    expect(screen.getByText('Causal, Predictive & Recommendation Engine')).toBeInTheDocument();
  });
});
