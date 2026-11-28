import { v4 as uuidv4 } from 'uuid';
import type {
  DailyPlanBlock,
  FinanceTransaction,
  Goal,
  Habit,
  LifestyleCategory,
  LifestyleItem,
  Milestone,
  ObsidianNote,
  Priority,
  RitActionImpact,
  RitActionLogEntry,
  RitActionProposal,
  RitActionType,
  RitMemoryItem,
  Task,
  TimetableSlot,
} from '../../types';
import { filterVisible, todayLocal } from '../dates';
import {
  generateSmartDailyPlan,
  generateWeeklyLifeReview,
  type AgentSnapshot,
} from './planners';
import { containsSensitiveSecret } from './promptSafety';

export interface FullAgentExecutor {
  quickAddTask: (
    title: string,
    priority?: Priority,
    dueDate?: string,
    category?: string,
    estimatedDuration?: number,
    tags?: string[]
  ) => Promise<Task>;
  addTask?: (
    task: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'isCompleted' | 'isOverdue'> &
      Partial<Pick<Task, 'category' | 'status' | 'isCompleted' | 'isOverdue' | 'subtasks'>>
  ) => Promise<void>;
  updateTask?: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask?: (id: string) => Promise<void>;
  completeTask: (id: string) => Promise<void>;
  rescheduleTask: (id: string, newDate: string) => Promise<void>;
  addGoal: (goal: Partial<Goal> & { title: string; priority: Priority }) => Promise<Goal>;
  updateGoal?: (id: string, updates: Partial<Goal>) => Promise<void>;
  addMilestone?: (goalId: string, milestone: Partial<Milestone> & { title: string }) => Promise<void>;
  addHabit: (habit: Partial<Habit> & { name: string; category?: string }) => Promise<Habit>;
  updateHabit?: (id: string, updates: Partial<Habit>) => Promise<void>;
  addTimetableSlot?: (slot: Omit<TimetableSlot, 'id'>) => Promise<void>;
  updateTimetableSlot?: (id: string, updates: Partial<TimetableSlot>) => Promise<void>;
  deleteTimetableSlot?: (id: string) => Promise<void>;
  addTransaction: (tx: Omit<FinanceTransaction, 'id' | 'createdAt'>) => Promise<void>;
  saveNote: (
    note: Omit<ObsidianNote, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  saveRitMemory: (
    memory: Omit<RitMemoryItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<RitMemoryItem>;
  saveLifestyleItem: (
    item: Omit<LifestyleItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<LifestyleItem>;
  setActiveView: (view: string) => void;
  logRitAction?: (entry: Omit<RitActionLogEntry, 'id' | 'timestamp'>) => RitActionLogEntry;
}

export type AgentToolName =
  | 'get_tasks'
  | 'create_task'
  | 'update_task'
  | 'delete_task'
  | 'create_subtasks'
  | 'get_calendar_events'
  | 'create_calendar_event'
  | 'update_calendar_event'
  | 'delete_calendar_event'
  | 'get_habits'
  | 'create_habit'
  | 'update_habit'
  | 'get_goals'
  | 'create_goal'
  | 'update_goal'
  | 'create_milestone'
  | 'get_notes'
  | 'create_note'
  | 'update_note'
  | 'get_analytics'
  | 'generate_daily_plan'
  | 'generate_weekly_review';

export const REGISTERED_AGENT_TOOLS: Array<{
  name: AgentToolName;
  impact: RitActionImpact;
  description: string;
}> = [
  { name: 'get_tasks', impact: 'read', description: 'Read visible non-deleted user tasks' },
  { name: 'create_task', impact: 'write', description: 'Create a validated task in Life OS' },
  { name: 'update_task', impact: 'write', description: 'Update task fields or move date' },
  { name: 'delete_task', impact: 'destructive', description: 'Permanently delete a task (confirmation required)' },
  { name: 'create_subtasks', impact: 'write', description: 'Attach actionable subtasks onto an existing task' },
  { name: 'get_calendar_events', impact: 'read', description: 'Read timetable slots and dated commitments' },
  { name: 'create_calendar_event', impact: 'write', description: 'Schedule a non-conflicting timetable slot' },
  { name: 'update_calendar_event', impact: 'write', description: 'Update an existing timetable slot' },
  { name: 'delete_calendar_event', impact: 'destructive', description: 'Delete a timetable slot (confirmation required)' },
  { name: 'get_habits', impact: 'read', description: 'Read visible habits and recent check-ins' },
  { name: 'create_habit', impact: 'write', description: 'Create a realistic tracked habit' },
  { name: 'update_habit', impact: 'write', description: 'Adjust habit frequency or target' },
  { name: 'get_goals', impact: 'read', description: 'Read active goals and milestones' },
  { name: 'create_goal', impact: 'write', description: 'Create a goal with optional target date' },
  { name: 'update_goal', impact: 'write', description: 'Update goal status, targetDate, or notes' },
  { name: 'create_milestone', impact: 'write', description: 'Append a milestone checkpoint to a goal' },
  { name: 'get_notes', impact: 'read', description: 'Search visible Obsidian notes' },
  { name: 'create_note', impact: 'write', description: 'Create a new Markdown note' },
  { name: 'update_note', impact: 'write', description: 'Append tags or content to a user-authorized note' },
  { name: 'get_analytics', impact: 'read', description: 'Read cross-domain Life OS metrics' },
  { name: 'generate_daily_plan', impact: 'read', description: 'Compute conflict-aware daily time blocks' },
  { name: 'generate_weekly_review', impact: 'read', description: 'Summarize past 7 days with evidence' },
];

export interface ToolExecutionOptions {
  confirmed?: boolean;
}

export interface ToolExecutionResult {
  ok: boolean;
  message: string;
  confirmationRequired?: boolean;
  affectedIds?: string[];
  data?: unknown;
}

const VALID_PRIORITIES = new Set<Priority>(['critical', 'high', 'medium', 'low']);

function sanitizePriority(raw: unknown, fallback: Priority = 'medium'): Priority {
  return typeof raw === 'string' && VALID_PRIORITIES.has(raw as Priority)
    ? (raw as Priority)
    : fallback;
}

function isValidTime(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\d{2}:\d{2}$/.test(raw.trim());
}

function isValidDate(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim());
}

function toMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function recordAuditLog(
  actions: FullAgentExecutor,
  entry: Omit<RitActionLogEntry, 'id' | 'timestamp'>
) {
  actions.logRitAction?.(entry);
}

export function getActionImpact(type: RitActionType): RitActionImpact {
  switch (type) {
    case 'delete_task':
    case 'delete_timetable_slot':
      return 'destructive';
    case 'reschedule_overdue':
    case 'reschedule_tasks':
    case 'apply_daily_plan':
    case 'apply_weekly_review':
    case 'decompose_goal':
    case 'project_plan':
      return 'bulk';
    default:
      return 'write';
  }
}

export function actionRequiresConfirmation(type: RitActionType): boolean {
  const impact = getActionImpact(type);
  return impact === 'destructive' || impact === 'bulk';
}

function verifyVisibleAuthorization(
  record: { isDemo?: boolean; deletedAt?: string | null } | undefined,
  isDemoMode: boolean,
  entityLabel: string
): string | null {
  if (!record || record.deletedAt) {
    return `${entityLabel} not found or already deleted.`;
  }
  if (!isDemoMode && record.isDemo === true) {
    return `Unauthorized: cannot modify demo ${entityLabel.toLowerCase()} while Demo Mode is disabled.`;
  }
  return null;
}

/**
 * Executes a structured agent proposal or direct tool invocation with full input validation,
 * authorization isolation, conflict checks, confirmation gates, and audit logging.
 */
export async function executeValidatedAgentProposal(
  proposal: RitActionProposal,
  actions: AgentSnapshot & FullAgentExecutor,
  options: ToolExecutionOptions = {}
): Promise<ToolExecutionResult> {
  const { type, payload } = proposal;
  const todayStr = todayLocal(actions.settings?.dayStartHour ?? 4);
  const isDemoMode = Boolean(actions.settings?.isDemoMode);
  const impact = proposal.impact || getActionImpact(type);
  const needsConfirm = proposal.requiresConfirmation ?? actionRequiresConfirmation(type);

  if (needsConfirm && !options.confirmed) {
    const msg = `Confirmation required before executing ${impact} action: ${proposal.label}.`;
    recordAuditLog(actions, {
      toolName: type,
      actionType: type,
      label: proposal.label,
      impact,
      status: 'rejected',
      message: msg,
    });
    return {
      ok: false,
      confirmationRequired: true,
      message: msg,
    };
  }

  try {
    switch (type) {
      case 'create_task': {
        const title = String(payload.title || '').trim();
        if (!title) {
          return { ok: false, message: 'Task title cannot be empty.' };
        }
        const priority = sanitizePriority(payload.priority, 'medium');
        const dueDate = isValidDate(payload.dueDate) ? payload.dueDate : todayStr;
        const category = String(payload.category || 'Personal').trim() || 'Personal';
        const estimatedDuration =
          typeof payload.estimatedDuration === 'number' && payload.estimatedDuration > 0
            ? Math.min(480, Math.round(payload.estimatedDuration))
            : undefined;
        const tags = Array.isArray(payload.tags) ? payload.tags.map(String) : undefined;

        const duplicate = filterVisible(actions.tasks, isDemoMode).find(
          (t) =>
            !t.isCompleted &&
            !t.isArchived &&
            t.title.trim().toLowerCase() === title.toLowerCase() &&
            (t.dueDate || '') === dueDate
        );
        if (duplicate) {
          return {
            ok: true,
            affectedIds: [duplicate.id],
            message: `Task "${duplicate.title}" for ${dueDate} already exists (skipped duplicate).`,
          };
        }

        const created = await actions.quickAddTask(
          title,
          priority,
          dueDate,
          category,
          estimatedDuration,
          tags
        );
        if (Array.isArray(payload.subtasks) && payload.subtasks.length > 0 && actions.updateTask) {
          await actions.updateTask(created.id, {
            subtasks: payload.subtasks.map((st: any) => ({
              id: uuidv4(),
              title: typeof st === 'string' ? st : String(st.title || ''),
              isCompleted: false,
            })),
          });
        }

        recordAuditLog(actions, {
          toolName: 'create_task',
          actionType: type,
          label: `Created task "${created.title}"`,
          impact,
          status: 'executed',
          message: `Scheduled ${dueDate} (${priority})`,
          affectedIds: [created.id],
        });
        return {
          ok: true,
          affectedIds: [created.id],
          data: created,
          message: `Added task "${created.title}".`,
        };
      }

      case 'update_task': {
        if (!actions.updateTask) {
          return { ok: false, message: 'Task update capability is unavailable.' };
        }
        const taskId = String(payload.taskId || '').trim();
        const target = actions.tasks.find((t) => t.id === taskId);
        const authErr = verifyVisibleAuthorization(target, isDemoMode, 'Task');
        if (authErr) {
          recordAuditLog(actions, {
            toolName: 'update_task',
            actionType: type,
            label: proposal.label,
            impact,
            status: 'rejected',
            message: authErr,
          });
          return { ok: false, message: authErr };
        }
        const updates: Partial<Task> = {};
        if (typeof payload.title === 'string' && payload.title.trim()) updates.title = payload.title.trim();
        if (payload.priority) updates.priority = sanitizePriority(payload.priority, target!.priority);
        if (isValidDate(payload.dueDate)) updates.dueDate = payload.dueDate;
        if (isValidTime(payload.dueTime)) updates.dueTime = payload.dueTime;
        if (typeof payload.estimatedDuration === 'number' && payload.estimatedDuration > 0) {
          updates.estimatedDuration = Math.round(payload.estimatedDuration);
        }
        if (typeof payload.category === 'string' && payload.category.trim()) {
          updates.category = payload.category.trim();
        }
        await actions.updateTask(taskId, updates);
        recordAuditLog(actions, {
          toolName: 'update_task',
          actionType: type,
          label: `Updated task "${target!.title}"`,
          impact,
          status: 'executed',
          message: 'Task updated in database.',
          affectedIds: [taskId],
        });
        return { ok: true, affectedIds: [taskId], message: `Updated task "${target!.title}".` };
      }

      case 'complete_task': {
        const taskId = String(payload.taskId || '').trim();
        if (!taskId) return { ok: false, message: 'No task ID provided.' };
        const target = actions.tasks.find((t) => t.id === taskId);
        if (target) {
          const authErr = verifyVisibleAuthorization(target, isDemoMode, 'Task');
          if (authErr) return { ok: false, message: authErr };
        }
        await actions.completeTask(taskId);
        recordAuditLog(actions, {
          toolName: 'complete_task',
          actionType: type,
          label: proposal.label,
          impact,
          status: 'executed',
          message: 'Task marked complete.',
          affectedIds: [taskId],
        });
        return { ok: true, affectedIds: [taskId], message: 'Task marked complete.' };
      }

      case 'delete_task': {
        if (!actions.deleteTask) {
          return { ok: false, message: 'Task deletion capability is unavailable.' };
        }
        const taskIds: string[] = Array.isArray(payload.taskIds)
          ? payload.taskIds.map(String)
          : payload.taskId
          ? [String(payload.taskId)]
          : [];
        if (taskIds.length === 0) {
          return { ok: false, message: 'No task ID specified for deletion.' };
        }
        for (const id of taskIds) {
          const target = actions.tasks.find((t) => t.id === id);
          const authErr = verifyVisibleAuthorization(target, isDemoMode, 'Task');
          if (authErr) {
            recordAuditLog(actions, {
              toolName: 'delete_task',
              actionType: type,
              label: proposal.label,
              impact: 'destructive',
              status: 'rejected',
              message: authErr,
            });
            return { ok: false, message: authErr };
          }
        }
        for (const id of taskIds) {
          await actions.deleteTask(id);
        }
        recordAuditLog(actions, {
          toolName: 'delete_task',
          actionType: type,
          label: `Deleted ${taskIds.length} task(s)`,
          impact: 'destructive',
          status: 'executed',
          message: `Removed ${taskIds.length} task(s).`,
          affectedIds: taskIds,
        });
        return {
          ok: true,
          affectedIds: taskIds,
          message: `Deleted ${taskIds.length} task${taskIds.length === 1 ? '' : 's'}.`,
        };
      }

      case 'create_subtasks': {
        if (!actions.updateTask) {
          return { ok: false, message: 'Subtask update unavailable.' };
        }
        const taskId = String(payload.taskId || '').trim();
        const items: string[] = Array.isArray(payload.subtasks)
          ? payload.subtasks.map((x: any) => String(x || '').trim()).filter(Boolean)
          : [];
        if (items.length === 0) {
          return { ok: false, message: 'No subtasks provided.' };
        }
        const target = actions.tasks.find((t) => t.id === taskId);
        const authErr = verifyVisibleAuthorization(target, isDemoMode, 'Task');
        if (authErr) return { ok: false, message: authErr };

        const existingTitles = new Set((target!.subtasks || []).map((s) => s.title.toLowerCase()));
        const added = items
          .filter((t) => !existingTitles.has(t.toLowerCase()))
          .map((t) => ({ id: uuidv4(), title: t, isCompleted: false }));
        await actions.updateTask(taskId, {
          subtasks: [...(target!.subtasks || []), ...added],
        });
        recordAuditLog(actions, {
          toolName: 'create_subtasks',
          actionType: type,
          label: `Added ${added.length} subtask(s) to "${target!.title}"`,
          impact,
          status: 'executed',
          message: 'Checklist added.',
          affectedIds: [taskId],
        });
        return {
          ok: true,
          affectedIds: [taskId],
          message: `Added ${added.length} subtask(s) to "${target!.title}".`,
        };
      }

      case 'reschedule_overdue': {
        const targetDate = isValidDate(payload.targetDate) ? payload.targetDate : todayStr;
        const overdue = filterVisible(actions.tasks, isDemoMode).filter(
          (t) => !t.isCompleted && !t.isArchived && t.dueDate && t.dueDate < todayStr
        );
        for (const t of overdue) {
          await actions.rescheduleTask(t.id, targetDate);
        }
        recordAuditLog(actions, {
          toolName: 'reschedule_tasks',
          actionType: type,
          label: `Rescheduled ${overdue.length} overdue task(s) to ${targetDate}`,
          impact: 'bulk',
          status: 'executed',
          message: `Moved ${overdue.length} overdue items.`,
          affectedIds: overdue.map((t) => t.id),
        });
        return {
          ok: true,
          affectedIds: overdue.map((t) => t.id),
          message: `Moved ${overdue.length} overdue task${overdue.length === 1 ? '' : 's'} to ${targetDate}.`,
        };
      }

      case 'reschedule_tasks': {
        const taskIds: string[] = Array.isArray(payload.taskIds) ? payload.taskIds.map(String) : [];
        const targetDate = isValidDate(payload.targetDate) ? payload.targetDate : todayStr;
        if (taskIds.length === 0) {
          return { ok: false, message: 'No tasks selected to reschedule.' };
        }
        const visibleIds = new Set(filterVisible(actions.tasks, isDemoMode).map((t) => t.id));
        const authorizedIds = taskIds.filter((id) => visibleIds.has(id));
        for (const id of authorizedIds) {
          await actions.rescheduleTask(id, targetDate);
        }
        recordAuditLog(actions, {
          toolName: 'reschedule_tasks',
          actionType: type,
          label: `Moved ${authorizedIds.length} task(s) to ${targetDate}`,
          impact: 'bulk',
          status: 'executed',
          message: `Rescheduled ${authorizedIds.length} task(s).`,
          affectedIds: authorizedIds,
        });
        return {
          ok: true,
          affectedIds: authorizedIds,
          message: `Moved ${authorizedIds.length} task${authorizedIds.length === 1 ? '' : 's'} to ${targetDate}.`,
        };
      }

      case 'create_timetable_slot': {
        if (!actions.addTimetableSlot) {
          return { ok: false, message: 'Calendar slot creation unavailable.' };
        }
        const subjectName = String(payload.title || payload.subjectName || '').trim();
        const dayOfWeek = Number(payload.dayOfWeek);
        const startTime = String(payload.startTime || '').trim();
        const endTime = String(payload.endTime || '').trim();
        if (!subjectName || !(dayOfWeek >= 1 && dayOfWeek <= 7) || !isValidTime(startTime) || !isValidTime(endTime)) {
          return { ok: false, message: 'Invalid calendar slot parameters (require title, day 1-7, HH:mm start/end).' };
        }
        if (toMins(endTime) <= toMins(startTime)) {
          return { ok: false, message: 'Calendar slot endTime must be after startTime.' };
        }
        // Prevent silently overwriting/conflicting with existing fixed events
        const existingDaySlots = filterVisible(actions.timetableSlots || [], isDemoMode).filter(
          (s) => s.dayOfWeek === dayOfWeek
        );
        const conflict = existingDaySlots.find(
          (s) => toMins(startTime) < toMins(s.endTime) && toMins(endTime) > toMins(s.startTime)
        );
        if (conflict) {
          return {
            ok: false,
            message: `Schedule conflict with existing block "${conflict.subjectName || conflict.courseCode}" (${conflict.startTime}-${conflict.endTime}). Choose an open slot.`,
          };
        }

        await actions.addTimetableSlot({
          subjectId: String(payload.subjectId || 'rit-scheduled'),
          subjectName,
          dayOfWeek,
          startTime,
          endTime,
          room: String(payload.room || 'Focus Space'),
          recurring: Boolean(payload.recurring),
        });
        recordAuditLog(actions, {
          toolName: 'create_calendar_event',
          actionType: type,
          label: `Scheduled "${subjectName}" (${startTime}-${endTime})`,
          impact,
          status: 'executed',
          message: 'Added to planner timetable.',
        });
        return {
          ok: true,
          message: `Scheduled "${subjectName}" from ${startTime} to ${endTime}.`,
        };
      }

      case 'update_timetable_slot': {
        if (!actions.updateTimetableSlot) {
          return { ok: false, message: 'Calendar update unavailable.' };
        }
        const id = String(payload.id || '').trim();
        const existing = (actions.timetableSlots || []).find((s) => s.id === id);
        const authErr = verifyVisibleAuthorization(existing, isDemoMode, 'Calendar slot');
        if (authErr) return { ok: false, message: authErr };

        await actions.updateTimetableSlot(id, {
          ...(payload.startTime && isValidTime(payload.startTime) ? { startTime: payload.startTime } : {}),
          ...(payload.endTime && isValidTime(payload.endTime) ? { endTime: payload.endTime } : {}),
          ...(payload.dayOfWeek >= 1 && payload.dayOfWeek <= 7 ? { dayOfWeek: Number(payload.dayOfWeek) } : {}),
          ...(payload.title ? { subjectName: String(payload.title) } : {}),
        });
        return { ok: true, affectedIds: [id], message: 'Calendar block updated.' };
      }

      case 'delete_timetable_slot': {
        if (!actions.deleteTimetableSlot) {
          return { ok: false, message: 'Calendar delete unavailable.' };
        }
        const id = String(payload.id || '').trim();
        const existing = (actions.timetableSlots || []).find((s) => s.id === id);
        const authErr = verifyVisibleAuthorization(existing, isDemoMode, 'Calendar slot');
        if (authErr) return { ok: false, message: authErr };
        await actions.deleteTimetableSlot(id);
        recordAuditLog(actions, {
          toolName: 'delete_calendar_event',
          actionType: type,
          label: `Deleted calendar slot "${existing!.subjectName || id}"`,
          impact: 'destructive',
          status: 'executed',
          message: 'Removed calendar slot.',
          affectedIds: [id],
        });
        return { ok: true, affectedIds: [id], message: 'Calendar event deleted.' };
      }

      case 'create_goal': {
        const title = String(payload.title || '').trim();
        if (!title) return { ok: false, message: 'Goal title cannot be empty.' };
        const priority = sanitizePriority(payload.priority, 'high');
        const goal = await actions.addGoal({
          title,
          description: payload.description ? String(payload.description) : undefined,
          priority,
          category: String(payload.category || 'Personal') as any,
          targetDate: payload.targetDate || payload.deadline ? String(payload.targetDate || payload.deadline) : undefined,
        });
        recordAuditLog(actions, {
          toolName: 'create_goal',
          actionType: type,
          label: `Created goal "${goal.title}"`,
          impact,
          status: 'executed',
          message: 'Goal created.',
          affectedIds: [goal.id],
        });
        return { ok: true, affectedIds: [goal.id], data: goal, message: `Created goal "${goal.title}".` };
      }

      case 'update_goal': {
        if (!actions.updateGoal) return { ok: false, message: 'Goal update unavailable.' };
        const goalId = String(payload.goalId || '').trim();
        const goal = actions.goals.find((g) => g.id === goalId);
        const authErr = verifyVisibleAuthorization(goal, isDemoMode, 'Goal');
        if (authErr) return { ok: false, message: authErr };
        await actions.updateGoal(goalId, {
          ...(payload.targetDate && isValidDate(payload.targetDate) ? { targetDate: payload.targetDate } : {}),
          ...(payload.status ? { status: payload.status } : {}),
          ...(payload.notes ? { notes: String(payload.notes) } : {}),
        });
        return { ok: true, affectedIds: [goalId], message: `Updated goal "${goal!.title}".` };
      }

      case 'decompose_goal':
      case 'project_plan': {
        const title = String(payload.title || '').trim();
        if (!title) return { ok: false, message: 'Plan title cannot be empty.' };
        const milestonesInput: Array<{ title: string; description?: string; dueDate?: string; selected?: boolean }> =
          Array.isArray(payload.milestones) ? payload.milestones : [];
        const tasksInput: Array<{
          title: string;
          priority?: Priority;
          dueDate?: string;
          estimatedDuration?: number;
          dependsOnTitle?: string;
          selected?: boolean;
        }> = Array.isArray(payload.tasks) ? payload.tasks : [];

        const selectedMilestones = milestonesInput.filter((m) => m.selected !== false && m.title?.trim());
        const selectedTasks = tasksInput.filter((t) => t.selected !== false && t.title?.trim());

        const goal = await actions.addGoal({
          title,
          description: String(payload.description || ''),
          priority: sanitizePriority(payload.priority, 'high'),
          category: String(payload.category || 'Personal'),
          targetDate: isValidDate(payload.targetDate) ? payload.targetDate : undefined,
          milestones: selectedMilestones.map((m, idx) => ({
            id: uuidv4(),
            title: m.title.trim(),
            description: m.description,
            dueDate: m.dueDate,
            isCompleted: false,
            order: idx,
          })),
        });

        const createdTaskIdsByTitle = new Map<string, string>();
        const affectedIds: string[] = [goal.id];

        for (const t of selectedTasks) {
          const prevBlockerId = t.dependsOnTitle ? createdTaskIdsByTitle.get(t.dependsOnTitle) : undefined;
          const created = await actions.quickAddTask(
            t.title.trim(),
            sanitizePriority(t.priority, 'medium'),
            isValidDate(t.dueDate) ? t.dueDate : todayStr,
            String(payload.category || 'Personal'),
            t.estimatedDuration
          );
          if (actions.updateTask) {
            await actions.updateTask(created.id, {
              goalId: goal.id,
              ...(prevBlockerId ? { dependsOnTaskIds: [prevBlockerId] } : {}),
            });
          }
          createdTaskIdsByTitle.set(t.title.trim(), created.id);
          affectedIds.push(created.id);
        }

        if (payload.suggestedHabit?.enabled && payload.suggestedHabit?.name) {
          const h = await actions.addHabit({
            name: String(payload.suggestedHabit.name).trim(),
            category: String(payload.category || 'Personal'),
            frequency: payload.suggestedHabit.frequency === 'weekly' ? 'weekly' : 'daily',
            type: 'duration',
            targetValue: Number(payload.suggestedHabit.targetMinutes) || 30,
            unit: 'mins',
            goalId: goal.id,
          });
          affectedIds.push(h.id);
        }

        recordAuditLog(actions, {
          toolName: type === 'project_plan' ? 'project_plan' : 'decompose_goal',
          actionType: type,
          label: `Committed ${type === 'project_plan' ? 'project' : 'goal'} "${goal.title}" (${selectedMilestones.length} milestones, ${selectedTasks.length} tasks)`,
          impact: 'bulk',
          status: 'executed',
          message: 'Created goal, milestones, and linked tasks.',
          affectedIds,
        });
        return {
          ok: true,
          affectedIds,
          message: `Created "${goal.title}" with ${selectedMilestones.length} milestone(s) and ${selectedTasks.length} task(s).`,
        };
      }

      case 'create_habit': {
        const name = String(payload.name || '').trim();
        if (!name) return { ok: false, message: 'Habit name cannot be empty.' };
        const habit = await actions.addHabit({
          name,
          category: String(payload.category || 'Personal'),
          frequency: payload.frequency === 'weekly' ? 'weekly' : 'daily',
          scheduleType: payload.scheduleType || 'daily',
          targetValue: typeof payload.targetValue === 'number' ? payload.targetValue : undefined,
          unit: payload.unit ? String(payload.unit) : undefined,
          type: payload.type || 'boolean',
        });
        recordAuditLog(actions, {
          toolName: 'create_habit',
          actionType: type,
          label: `Started habit "${habit.name}"`,
          impact,
          status: 'executed',
          message: 'Habit added.',
          affectedIds: [habit.id],
        });
        return { ok: true, affectedIds: [habit.id], message: `Started habit "${habit.name}".` };
      }

      case 'update_habit': {
        if (!actions.updateHabit) return { ok: false, message: 'Habit update unavailable.' };
        const habitId = String(payload.habitId || '').trim();
        const habit = actions.habits.find((h) => h.id === habitId);
        const authErr = verifyVisibleAuthorization(habit, isDemoMode, 'Habit');
        if (authErr) return { ok: false, message: authErr };
        await actions.updateHabit(habitId, {
          ...(typeof payload.targetValue === 'number' && payload.targetValue > 0
            ? { targetValue: Math.round(payload.targetValue) }
            : {}),
          ...(payload.scheduleType ? { scheduleType: payload.scheduleType } : {}),
          ...(payload.frequency ? { frequency: payload.frequency } : {}),
        });
        recordAuditLog(actions, {
          toolName: 'update_habit',
          actionType: type,
          label: `Adjusted habit "${habit!.name}"`,
          impact,
          status: 'executed',
          message: 'Updated habit target/schedule.',
          affectedIds: [habitId],
        });
        return { ok: true, affectedIds: [habitId], message: `Adjusted habit "${habit!.name}".` };
      }

      case 'apply_daily_plan': {
        const blocks: DailyPlanBlock[] = Array.isArray(payload.blocks) ? payload.blocks : [];
        const selectedTaskBlocks = blocks.filter(
          (b) => b.selected !== false && b.kind === 'suggested' && b.sourceDomain === 'task'
        );
        const postponeIds: string[] = Array.isArray(payload.postponeTaskIds)
          ? payload.postponeTaskIds.map(String)
          : [];
        const postponeTargetDate: string = isValidDate(payload.postponeTargetDate)
          ? payload.postponeTargetDate
          : todayStr;

        const affectedIds: string[] = [];
        for (const blk of selectedTaskBlocks) {
          if (blk.taskId && actions.updateTask) {
            const existing = actions.tasks.find((t) => t.id === blk.taskId);
            if (existing && (isDemoMode || existing.isDemo !== true) && !existing.deletedAt) {
              await actions.updateTask(existing.id, {
                dueDate: blk.dueDate || todayStr,
                dueTime: blk.startTime,
                estimatedDuration: blk.durationMinutes,
                title: blk.title,
              });
              affectedIds.push(existing.id);
            }
          } else {
            const created = await actions.quickAddTask(
              blk.title,
              blk.priority || 'medium',
              blk.dueDate || todayStr,
              blk.category || 'Personal',
              blk.durationMinutes
            );
            if (actions.updateTask) {
              await actions.updateTask(created.id, { dueTime: blk.startTime });
            }
            affectedIds.push(created.id);
          }
        }

        if (postponeIds.length > 0) {
          for (const id of postponeIds) {
            const existing = actions.tasks.find((t) => t.id === id);
            if (existing && (isDemoMode || existing.isDemo !== true) && !existing.deletedAt) {
              await actions.rescheduleTask(id, postponeTargetDate);
              affectedIds.push(id);
            }
          }
        }

        recordAuditLog(actions, {
          toolName: 'apply_daily_plan',
          actionType: type,
          label: `Applied daily plan (${selectedTaskBlocks.length} timed block(s), ${postponeIds.length} postponed)`,
          impact: 'bulk',
          status: 'executed',
          message: 'Updated task schedule from daily plan.',
          affectedIds,
        });
        return {
          ok: true,
          affectedIds,
          message: `Applied ${selectedTaskBlocks.length} scheduled task block(s) to your Life OS timeline.`,
        };
      }

      case 'apply_weekly_review': {
        const carryoverIds: string[] = Array.isArray(payload.taskIds)
          ? payload.taskIds.map(String)
          : [];
        const targetDate = isValidDate(payload.targetDate) ? payload.targetDate : todayStr;
        const visibleIds = new Set(filterVisible(actions.tasks, isDemoMode).map((t) => t.id));
        const moved: string[] = [];
        for (const id of carryoverIds) {
          if (visibleIds.has(id)) {
            await actions.rescheduleTask(id, targetDate);
            moved.push(id);
          }
        }
        recordAuditLog(actions, {
          toolName: 'apply_weekly_review',
          actionType: type,
          label: `Carried forward ${moved.length} unfinished task(s) to ${targetDate}`,
          impact: 'bulk',
          status: 'executed',
          message: 'Weekly carryover executed.',
          affectedIds: moved,
        });
        return {
          ok: true,
          affectedIds: moved,
          message: `Carried forward ${moved.length} task${moved.length === 1 ? '' : 's'} to ${targetDate}.`,
        };
      }

      case 'log_expense': {
        const amount = Number(payload.amount);
        const title = String(payload.title || '').trim() || 'Expense';
        if (Number.isNaN(amount) || amount <= 0) {
          return { ok: false, message: 'Expense amount must be positive.' };
        }
        await actions.addTransaction({
          type: 'expense',
          amount,
          description: title,
          category: String(payload.category || 'General'),
          date: isValidDate(payload.date) ? payload.date : todayStr,
          paymentMethod: 'UPI',
        });
        recordAuditLog(actions, {
          toolName: 'log_expense',
          actionType: type,
          label: `Logged expense "${title}" (${amount})`,
          impact,
          status: 'executed',
          message: 'Transaction saved.',
        });
        return { ok: true, message: `Logged expense "${title}" (${amount}).` };
      }

      case 'save_note': {
        const title = String(payload.title || '').trim() || `RIT Note (${todayStr})`;
        const content = String(payload.content || '').trim();
        await actions.saveNote({
          id: payload.id ? String(payload.id) : undefined,
          title,
          folder: String(payload.folder || 'RIT'),
          content,
          tags: Array.isArray(payload.tags) ? payload.tags.map(String) : ['rit'],
        });
        recordAuditLog(actions, {
          toolName: payload.id ? 'update_note' : 'create_note',
          actionType: type,
          label: `Saved note "${title}"`,
          impact,
          status: 'executed',
          message: 'Note persisted in vault.',
        });
        return { ok: true, message: `Saved note "${title}".` };
      }

      case 'save_memory': {
        if (actions.settings?.memoryEnabled === false) {
          return {
            ok: false,
            message: 'Personal Memory is disabled in Settings. Enable memory to store new context.',
          };
        }
        const content = String(payload.content || '').trim();
        if (!content) return { ok: false, message: 'Memory content was empty.' };
        const secretCheck = containsSensitiveSecret(content);
        if (secretCheck.hasSecret) {
          return {
            ok: false,
            message: `Blocked storing sensitive credential in memory (${secretCheck.reason}).`,
          };
        }
        const mem = await actions.saveRitMemory({
          content,
          category: (payload.category as any) || 'context',
          source: payload.source === 'rit' ? 'rit' : 'user',
          pinned: payload.pinned !== false,
        });
        recordAuditLog(actions, {
          toolName: 'save_memory',
          actionType: type,
          label: 'Saved user-approved memory',
          impact,
          status: 'executed',
          message: content.slice(0, 80),
          affectedIds: [mem.id],
        });
        return { ok: true, affectedIds: [mem.id], message: 'Saved to RIT Personal Memory.' };
      }

      case 'add_lifestyle_item': {
        const title = String(payload.title || '').trim();
        if (!title) return { ok: false, message: 'Lifestyle item title was empty.' };
        const validCategories: LifestyleCategory[] = [
          'travel',
          'hobby',
          'memory',
          'relationship',
          'experience',
        ];
        const category = validCategories.includes(payload.category)
          ? (payload.category as LifestyleCategory)
          : 'experience';
        const saved = await actions.saveLifestyleItem({
          title,
          category,
          status: payload.status === 'completed' || payload.status === 'active' ? payload.status : 'planned',
          date: payload.date ? String(payload.date) : todayStr,
          notes: payload.notes ? String(payload.notes) : undefined,
        });
        return {
          ok: true,
          affectedIds: [saved.id],
          message: `Saved "${title}" in Lifestyle (${category}).`,
        };
      }

      case 'start_focus': {
        actions.setActiveView('focus');
        return { ok: true, message: 'Opened Deep Focus workspace.' };
      }

      case 'navigate': {
        const viewId = String(payload.viewId || 'dashboard');
        actions.setActiveView(viewId);
        return { ok: true, message: `Navigated to ${viewId}.` };
      }

      default:
        return { ok: false, message: `Unsupported action type: ${type}` };
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Action execution failed.';
    recordAuditLog(actions, {
      toolName: type,
      actionType: type,
      label: proposal.label,
      impact,
      status: 'failed',
      message: errMsg,
    });
    return {
      ok: false,
      message: errMsg,
    };
  }
}

/**
 * Direct read-tool dispatcher for programmatic inspections and tests.
 */
export function runReadAgentTool(
  toolName:
    | 'get_tasks'
    | 'get_calendar_events'
    | 'get_habits'
    | 'get_goals'
    | 'get_notes'
    | 'get_analytics'
    | 'generate_daily_plan'
    | 'generate_weekly_review',
  snapshot: AgentSnapshot,
  params?: Record<string, any>
): ToolExecutionResult {
  const isDemoMode = Boolean(snapshot.settings?.isDemoMode);

  switch (toolName) {
    case 'get_tasks': {
      let tasks = filterVisible(snapshot.tasks, isDemoMode).filter((t) => !t.isArchived);
      if (params?.onlyOpen) tasks = tasks.filter((t) => !t.isCompleted);
      if (params?.priority) tasks = tasks.filter((t) => t.priority === params.priority);
      return { ok: true, message: `Found ${tasks.length} task(s).`, data: tasks };
    }
    case 'get_calendar_events': {
      const slots = filterVisible(snapshot.timetableSlots || [], isDemoMode);
      return { ok: true, message: `Found ${slots.length} timetable event(s).`, data: slots };
    }
    case 'get_habits': {
      const habits = filterVisible(snapshot.habits, isDemoMode).filter((h) => !h.isArchived);
      return { ok: true, message: `Found ${habits.length} habit(s).`, data: habits };
    }
    case 'get_goals': {
      const goals = filterVisible(snapshot.goals, isDemoMode).filter((g) => !g.isArchived);
      return { ok: true, message: `Found ${goals.length} goal(s).`, data: goals };
    }
    case 'get_notes': {
      let notes = filterVisible(snapshot.obsidianNotes, isDemoMode);
      const q = typeof params?.query === 'string' ? params.query.trim().toLowerCase() : '';
      if (q) {
        notes = notes.filter(
          (n) =>
            n.title.toLowerCase().includes(q) ||
            n.content.toLowerCase().includes(q) ||
            (n.tags || []).some((tag) => tag.toLowerCase().includes(q))
        );
      }
      return { ok: true, message: `Found ${notes.length} note(s).`, data: notes };
    }
    case 'get_analytics': {
      const review = generateWeeklyLifeReview(snapshot);
      return { ok: true, message: 'Computed weekly analytics.', data: review };
    }
    case 'generate_daily_plan': {
      const plan = generateSmartDailyPlan(snapshot, {
        availableHours: typeof params?.availableHours === 'number' ? params.availableHours : undefined,
        targetDate: typeof params?.targetDate === 'string' ? params.targetDate : undefined,
      });
      return { ok: true, message: plan.summaryNote, data: plan };
    }
    case 'generate_weekly_review': {
      const review = generateWeeklyLifeReview(snapshot);
      return {
        ok: true,
        message: `Weekly review ${review.startDate} to ${review.endDate} ready.`,
        data: review,
      };
    }
  }
}
