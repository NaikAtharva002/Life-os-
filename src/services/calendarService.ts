import { toLocalDateString } from '../lib/dates';
import type {
  AcademicAssignment,
  AcademicExam,
  AcademicSubject,
  CalendarEvent,
  Goal,
  JobApplication,
  Task,
  TimetableSlot,
  WorkoutSession,
} from '../types';

export interface CalendarSourceState {
  tasks: Task[];
  timetableSlots: TimetableSlot[];
  academicSubjects: AcademicSubject[];
  academicExams: AcademicExam[];
  academicAssignments: AcademicAssignment[];
  workoutSessions: WorkoutSession[];
  careerApplications: JobApplication[];
  goals: Goal[];
}

export interface CalendarBuildOptions {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
}

/**
 * Projects heterogeneous Life OS domain records into a unified CalendarEvent stream.
 */
export function buildUnifiedCalendarEvents(
  state: CalendarSourceState,
  options: CalendarBuildOptions = {}
): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const subjectMap = new Map(state.academicSubjects.map((s) => [s.id, s]));

  // 1. Tasks with due dates
  for (const task of state.tasks) {
    if (task.isArchived || !task.dueDate) continue;
    events.push({
      id: `cal-task-${task.id}`,
      title: task.title,
      date: task.dueDate,
      startTime: task.dueTime,
      kind: 'task',
      domain: 'life',
      priority: task.priority,
      status: task.isCompleted ? 'completed' : task.isOverdue ? 'overdue' : task.status,
      locationOrMeta: task.category || 'Task',
      targetView: 'tasks',
      sourceId: task.id,
      color: task.isCompleted ? 'var(--status-success)' : 'var(--accent-primary)',
    });
  }

  // 2. Academic Exams
  for (const exam of state.academicExams) {
    if (!exam.examDate) continue;
    const subject = subjectMap.get(exam.subjectId);
    events.push({
      id: `cal-exam-${exam.id}`,
      title: `${subject ? `${subject.code}: ` : ''}${exam.title}`,
      date: exam.examDate,
      kind: 'exam',
      domain: 'development',
      priority: 'critical',
      locationOrMeta: `Exam · ${exam.syllabusCoveragePercentage}% covered`,
      targetView: 'learning',
      sourceId: exam.id,
      color: 'var(--status-danger)',
    });
  }

  // 3. Academic Assignments
  for (const asg of state.academicAssignments) {
    if (!asg.dueDate) continue;
    const subject = subjectMap.get(asg.subjectId);
    events.push({
      id: `cal-asg-${asg.id}`,
      title: `${subject ? `${subject.code}: ` : ''}${asg.title}`,
      date: asg.dueDate,
      kind: 'assignment',
      domain: 'development',
      status: asg.isSubmitted ? 'submitted' : 'pending',
      locationOrMeta: asg.isSubmitted ? 'Submitted' : 'Assignment due',
      targetView: 'learning',
      sourceId: asg.id,
      color: asg.isSubmitted ? 'var(--status-success)' : 'var(--status-warning)',
    });
  }

  // 4. Workouts
  for (const session of state.workoutSessions) {
    if (!session.date) continue;
    events.push({
      id: `cal-workout-${session.id}`,
      title: `${session.title} (${session.splitType})`,
      date: session.date,
      kind: 'workout',
      domain: 'development',
      locationOrMeta: `${session.durationMinutes}m · ${session.totalVolumeKg} kg`,
      targetView: 'fitness',
      sourceId: session.id,
      color: 'var(--status-success)',
    });
  }

  // 5. Career Application Follow-ups
  for (const app of state.careerApplications) {
    if (!app.nextFollowUpDate) continue;
    events.push({
      id: `cal-followup-${app.id}`,
      title: `Follow up: ${app.company} (${app.role})`,
      date: app.nextFollowUpDate,
      kind: 'followup',
      domain: 'development',
      status: app.stage,
      locationOrMeta: `Stage: ${app.stage}`,
      targetView: 'career',
      sourceId: app.id,
      color: 'var(--accent-secondary)',
    });
  }

  // 6. Goal target deadlines
  for (const goal of state.goals) {
    if (goal.isArchived || !goal.targetDate) continue;
    events.push({
      id: `cal-goal-${goal.id}`,
      title: `Goal Target: ${goal.title}`,
      date: goal.targetDate,
      kind: 'goal',
      domain: 'life',
      priority: goal.priority,
      status: `${goal.progress}%`,
      locationOrMeta: `${goal.progress}% complete`,
      targetView: 'goals',
      sourceId: goal.id,
      color: 'var(--accent-light)',
    });
  }

  // 7. Weekly Timetable Slots expanded across date range (if provided, else current +/- 14d)
  if (state.timetableSlots.length > 0) {
    const start = options.startDate ? parseLocal(options.startDate) : addDays(new Date(), -7);
    const end = options.endDate ? parseLocal(options.endDate) : addDays(new Date(), 30);

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const iso = toLocalDateString(d);
      const dayOfWeek = d.getDay() === 0 ? 7 : d.getDay();
      const slotsForDay = state.timetableSlots.filter((s) => s.dayOfWeek === dayOfWeek);
      for (const slot of slotsForDay) {
        const subject = subjectMap.get(slot.subjectId);
        events.push({
          id: `cal-slot-${slot.id}-${iso}`,
          title: slot.subjectName || subject?.name || slot.courseCode || 'Class',
          date: iso,
          startTime: slot.startTime,
          endTime: slot.endTime,
          kind: 'class',
          domain: 'development',
          locationOrMeta: slot.room ? `Room ${slot.room}` : 'Scheduled class',
          targetView: 'learning',
          sourceId: slot.id,
          color: slot.color || subject?.color || 'var(--status-info)',
        });
      }
    }
  }

  return events
    .filter((ev) => {
      if (options.startDate && ev.date < options.startDate) return false;
      if (options.endDate && ev.date > options.endDate) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
    });
}

function parseLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Generates an RFC 5545 .ics calendar export string for upcoming Life OS events.
 */
export function exportEventsToICS(events: CalendarEvent[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LIFE OS//Personal Operating System//EN',
    'CALSCALE:GREGORIAN',
  ];

  for (const ev of events) {
    const compactDate = ev.date.replace(/-/g, '');
    const startClock = ev.startTime ? ev.startTime.replace(':', '') + '00' : '090000';
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@lifeos.local`);
    lines.push(`DTSTART:${compactDate}T${startClock}`);
    lines.push(`SUMMARY:${escapeICS(ev.title)}`);
    if (ev.locationOrMeta) {
      lines.push(`DESCRIPTION:${escapeICS(ev.locationOrMeta)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function escapeICS(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}
