import { useMemo } from 'react';
import useStore from '../store/useStore';
import { todayLocal } from '../lib/dates';
import { buildUnifiedCalendarEvents } from '../services/calendarService';
import { deriveSystemNotifications } from '../services/notificationService';
import { buildRagCorpus } from '../services/ragService';
import {
  computeCausalInsights,
  computePerformanceSnapshot,
  computePredictiveInsights,
  computeRecommendations,
} from '../services/intelligenceService';

/**
 * Unified OS intelligence selector hook connecting Store data to Command Center & Intelligence Center.
 */
export function useOSIntelligence() {
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const habits = useStore((s) => s.habits);
  const habitEntries = useStore((s) => s.habitEntries);
  const financeTransactions = useStore((s) => s.financeTransactions);
  const financeBudgets = useStore((s) => s.financeBudgets);
  const workoutSessions = useStore((s) => s.workoutSessions);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const academicExams = useStore((s) => s.academicExams);
  const academicAssignments = useStore((s) => s.academicAssignments);
  const timetableSlots = useStore((s) => s.timetableSlots);
  const careerProjects = useStore((s) => s.careerProjects);
  const careerApplications = useStore((s) => s.careerApplications);
  const eveningReviews = useStore((s) => s.eveningReviews);
  const obsidianNotes = useStore((s) => s.obsidianNotes);
  const settings = useStore((s) => s.settings);

  const todayStr = todayLocal(settings.dayStartHour);

  const notifications = useMemo(
    () =>
      deriveSystemNotifications(
        {
          tasks,
          goals,
          habits,
          academicSubjects,
          academicExams,
          financeBudgets,
          financeTransactions,
          eveningReviews,
          readNotificationIds: settings.readNotificationIds,
          dismissedNotificationIds: settings.dismissedNotificationIds,
        },
        todayStr
      ),
    [
      tasks,
      goals,
      habits,
      academicSubjects,
      academicExams,
      financeBudgets,
      financeTransactions,
      eveningReviews,
      settings.readNotificationIds,
      settings.dismissedNotificationIds,
      todayStr,
    ]
  );

  const performance = useMemo(
    () =>
      computePerformanceSnapshot(
        {
          tasks,
          goals,
          habits,
          habitEntries,
          financeTransactions,
          financeBudgets,
          workoutSessions,
          academicSubjects,
          eveningReviews,
        },
        todayStr
      ),
    [
      tasks,
      goals,
      habits,
      habitEntries,
      financeTransactions,
      financeBudgets,
      workoutSessions,
      academicSubjects,
      eveningReviews,
      todayStr,
    ]
  );

  const calendarEvents = useMemo(
    () =>
      buildUnifiedCalendarEvents({
        tasks,
        timetableSlots,
        academicSubjects,
        academicExams,
        academicAssignments,
        workoutSessions,
        careerApplications,
        goals,
      }),
    [
      tasks,
      timetableSlots,
      academicSubjects,
      academicExams,
      academicAssignments,
      workoutSessions,
      careerApplications,
      goals,
    ]
  );

  const ragCorpus = useMemo(
    () =>
      buildRagCorpus({
        obsidianNotes,
        tasks,
        goals,
        academicSubjects,
        careerProjects,
        eveningReviews,
      }),
    [obsidianNotes, tasks, goals, academicSubjects, careerProjects, eveningReviews]
  );

  const causalInsights = useMemo(
    () =>
      computeCausalInsights({
        tasks,
        goals,
        habits,
        habitEntries,
        financeTransactions,
        financeBudgets,
        workoutSessions,
        academicSubjects,
        eveningReviews,
      }),
    [
      tasks,
      goals,
      habits,
      habitEntries,
      financeTransactions,
      financeBudgets,
      workoutSessions,
      academicSubjects,
      eveningReviews,
    ]
  );

  const predictiveInsights = useMemo(
    () =>
      computePredictiveInsights(
        {
          tasks,
          goals,
          habits,
          habitEntries,
          financeTransactions,
          financeBudgets,
          workoutSessions,
          academicSubjects,
          eveningReviews,
        },
        todayStr
      ),
    [
      tasks,
      goals,
      habits,
      habitEntries,
      financeTransactions,
      financeBudgets,
      workoutSessions,
      academicSubjects,
      eveningReviews,
      todayStr,
    ]
  );

  const recommendations = useMemo(
    () =>
      computeRecommendations(
        {
          tasks,
          goals,
          habits,
          habitEntries,
          financeTransactions,
          financeBudgets,
          workoutSessions,
          academicSubjects,
          eveningReviews,
        },
        todayStr
      ),
    [
      tasks,
      goals,
      habits,
      habitEntries,
      financeTransactions,
      financeBudgets,
      workoutSessions,
      academicSubjects,
      eveningReviews,
      todayStr,
    ]
  );

  return {
    todayStr,
    notifications,
    unreadNotificationCount: notifications.filter((n) => !n.isRead).length,
    performance,
    calendarEvents,
    ragCorpus,
    causalInsights,
    predictiveInsights,
    recommendations,
  };
}
