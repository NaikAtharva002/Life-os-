import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Calendar,
  Clock,
  Edit2,
  Trash2,
  AlertTriangle,
  Target,
  Play,
  Copy,
  Archive,
  ChevronDown,
  ChevronRight,
  Plus,
  Link as LinkIcon,
  Repeat,
  GripVertical,
  FolderGit2,
  Paperclip,
  Sparkles,
  Timer,
  Square,
} from 'lucide-react';
import type { Task, Priority, TaskStatus } from '../types';
import type { SmartPriorityResult } from '../services/taskIntelligenceService';
import useStore from '../store/useStore';
import { todayLocal, tomorrowLocal } from '../lib/dates';

interface TaskItemProps {
  task: Task;
  onEdit?: (task: Task) => void;
  onDelete?: (id: string) => void;
  showGoal?: boolean;
  smartPriority?: SmartPriorityResult;
  selected?: boolean;
  onToggleSelect?: (taskId: string) => void;
  onBreakDownWithAI?: (task: Task) => void;
  draggable?: boolean;
  onDragStart?: (taskId: string) => void;
  onDragOver?: (e: React.DragEvent, taskId: string) => void;
  onDrop?: (targetTaskId: string) => void;
}

const PRIORITY_THEME: Record<
  Priority,
  { label: string; color: string; bg: string }
> = {
  critical: { label: 'Critical', color: 'var(--status-danger)', bg: 'var(--status-danger-bg)' },
  high: { label: 'High', color: 'var(--status-warning)', bg: 'var(--status-warning-bg)' },
  medium: { label: 'Medium', color: 'var(--accent-primary)', bg: 'var(--accent-subtle)' },
  low: { label: 'Low', color: 'var(--text-muted)', bg: 'var(--bg-subtle)' },
};

export default function TaskItem({
  task,
  onEdit,
  onDelete,
  showGoal = true,
  smartPriority,
  selected = false,
  onToggleSelect,
  onBreakDownWithAI,
  draggable = false,
  onDragStart,
  onDragOver,
  onDrop,
}: TaskItemProps) {
  const completeTask = useStore((s) => s.completeTask);
  const reopenTask = useStore((s) => s.reopenTask);
  const updateTask = useStore((s) => s.updateTask);
  const duplicateTask = useStore((s) => s.duplicateTask);
  const archiveTask = useStore((s) => s.archiveTask);
  const unarchiveTask = useStore((s) => s.unarchiveTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const rescheduleTask = useStore((s) => s.rescheduleTask);
  const setTaskStatus = useStore((s) => s.setTaskStatus);
  const toggleSubtask = useStore((s) => s.toggleSubtask);
  const addSubtask = useStore((s) => s.addSubtask);
  const deleteSubtask = useStore((s) => s.deleteSubtask);
  const startTaskFocusSession = useStore((s) => s.startTaskFocusSession);
  const activeTaskTimer = useStore((s) => s.activeTaskTimer);
  const startTaskTimer = useStore((s) => s.startTaskTimer);
  const stopTaskTimer = useStore((s) => s.stopTaskTimer);
  const setTaskPriorityOverride = useStore((s) => s.setTaskPriorityOverride);
  const setActiveView = useStore((s) => s.setActiveView);
  const goals = useStore((s) => s.goals);
  const careerProjects = useStore((s) => s.careerProjects);
  const tasks = useStore((s) => s.tasks);

  const [isRescheduling, setIsRescheduling] = useState(false);
  const [newDate, setNewDate] = useState(task.dueDate || '');
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [showChildTasks, setShowChildTasks] = useState(false);
  const [showSmartDetails, setShowSmartDetails] = useState(false);
  const [newSubtaskInput, setNewSubtaskInput] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [inlineTitle, setInlineTitle] = useState(task.title);

  const priorityCfg = PRIORITY_THEME[task.priority] || PRIORITY_THEME.medium;
  const linkedGoal = task.goalId ? goals.find((g) => g.id === task.goalId) : null;
  const linkedProject = task.careerProjectId
    ? careerProjects.find((p) => p.id === task.careerProjectId)
    : null;

  const blockers = (task.dependsOnTaskIds || [])
    .map((depId) => tasks.find((t) => t.id === depId))
    .filter(Boolean) as Task[];
  const activeBlockers = blockers.filter((b) => !b.isCompleted);
  const isBlocked = activeBlockers.length > 0;

  const blockedTasksCount = tasks.filter(
    (t) => !t.isCompleted && t.dependsOnTaskIds?.includes(task.id)
  ).length;

  const todayStr = todayLocal();
  const tomorrowStr = tomorrowLocal();
  const isDueToday = task.dueDate === todayStr;
  const isDueTomorrow = task.dueDate === tomorrowStr;

  const handleToggleComplete = () => {
    if (task.isCompleted) {
      reopenTask(task.id);
    } else {
      if (isBlocked) {
        const blockerNames = activeBlockers.map((b) => `• ${b.title}`).join('\n');
        if (!window.confirm(`This task has ${activeBlockers.length} unmet dependencies:\n${blockerNames}\n\nMark completed anyway?`)) {
          return;
        }
      }
      completeTask(task.id);
    }
  };

  const handleInlineTitleSave = () => {
    if (inlineTitle.trim() && inlineTitle.trim() !== task.title) {
      updateTask(task.id, { title: inlineTitle.trim() });
    } else {
      setInlineTitle(task.title);
    }
    setIsEditingTitle(false);
  };

  const subtasks = task.subtasks || [];
  const completedSubtasks = subtasks.filter((st) => st.isCompleted).length;
  const childTasks = tasks.filter((t) => t.parentTaskId === task.id && !t.isArchived);
  const completedChildCount = childTasks.filter((c) => c.isCompleted).length;
  const parentProgressPct =
    childTasks.length > 0
      ? Math.round((completedChildCount / childTasks.length) * 100)
      : task.progress;
  const parentTask = task.parentTaskId ? tasks.find((t) => t.id === task.parentTaskId) : undefined;

  return (
    <div
      draggable={draggable}
      onDragStart={() => onDragStart?.(task.id)}
      onDragOver={(e) => onDragOver?.(e, task.id)}
      onDrop={() => onDrop?.(task.id)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '10px',
        border: selected ? '1px solid var(--accent-primary)' : '1px solid var(--border-default)',
        borderLeft: `3px solid ${priorityCfg.color}`,
        background: task.isCompleted ? 'var(--bg-subtle)' : 'var(--bg-card)',
        opacity: task.isCompleted ? 0.68 : 1,
        transition: 'border-color 0.12s ease, background 0.12s ease',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '10px 12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', flex: 1, minWidth: 0 }}>
          {draggable && (
            <span
              style={{ color: 'var(--text-muted)', cursor: 'grab', paddingTop: '2px', flexShrink: 0 }}
              title="Drag to reprioritize"
            >
              <GripVertical size={14} />
            </span>
          )}

          {onToggleSelect && (
            <input
              type="checkbox"
              checked={selected}
              onChange={() => onToggleSelect(task.id)}
              aria-label={`Select ${task.title}`}
              style={{ marginTop: '4px', accentColor: 'var(--accent-primary)', cursor: 'pointer', flexShrink: 0 }}
            />
          )}

          <button
            type="button"
            onClick={handleToggleComplete}
            style={{
              backgroundColor: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: '2px 0 0 0',
              display: 'flex',
              alignItems: 'center',
              flexShrink: 0,
            }}
            aria-label={task.isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
          >
            {task.isCompleted ? (
              <CheckCircle2 size={17} color="var(--status-success)" />
            ) : (
              <Circle size={17} color={isBlocked ? 'var(--status-danger)' : priorityCfg.color} />
            )}
          </button>

          <div style={{ flex: 1, minWidth: 0 }}>
            {isEditingTitle ? (
              <input
                type="text"
                className="input"
                value={inlineTitle}
                onChange={(e) => setInlineTitle(e.target.value)}
                onBlur={handleInlineTitleSave}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleInlineTitleSave();
                  if (e.key === 'Escape') {
                    setInlineTitle(task.title);
                    setIsEditingTitle(false);
                  }
                }}
                autoFocus
                style={{ padding: '2px 6px', fontSize: '13px', fontWeight: 600 }}
              />
            ) : (
              <div
                onDoubleClick={() => setIsEditingTitle(true)}
                style={{
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: task.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)',
                  textDecoration: task.isCompleted ? 'line-through' : 'none',
                  lineHeight: 1.4,
                  wordBreak: 'break-word',
                  cursor: 'text',
                }}
                title="Double-click to edit title"
              >
                {task.title}
              </div>
            )}

            {(task.description || task.notes) && !task.isCompleted && (
              <div
                style={{
                  fontSize: '11.5px',
                  color: 'var(--text-secondary)',
                  marginTop: '2px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {task.description || task.notes}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                flexWrap: 'wrap',
                marginTop: '6px',
                fontSize: '11px',
              }}
            >
              <select
                value={task.status || (task.isCompleted ? 'completed' : 'todo')}
                onChange={(e) => setTaskStatus(task.id, e.target.value as TaskStatus)}
                aria-label={`Status for ${task.title}`}
                style={{
                  fontSize: '10.5px',
                  fontWeight: 600,
                  background: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-default)',
                  borderRadius: '4px',
                  padding: '1px 5px',
                  cursor: 'pointer',
                }}
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>

              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  background: priorityCfg.bg,
                  color: priorityCfg.color,
                  padding: '1px 6px',
                  borderRadius: '4px',
                }}
              >
                {priorityCfg.label}
              </span>

              {smartPriority && !task.isCompleted && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowSmartDetails((p) => !p)}
                    className="font-tabular"
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      background: 'var(--accent-subtle)',
                      color: 'var(--accent-light)',
                      border: '1px solid var(--accent-border)',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px',
                      cursor: 'pointer',
                    }}
                    title={smartPriority.explanation}
                    aria-label={`Explain priority for ${task.title}`}
                  >
                    <Sparkles size={10} /> {smartPriority.score} · {smartPriority.recommendedPriority}
                  </button>
                  {task.isPriorityOverridden && (
                    <span
                      className="badge badge-warning"
                      style={{ fontSize: '10px', padding: '1px 5px' }}
                      title={`Manually overridden to ${task.priority} (AI recommends ${smartPriority.recommendedPriority})`}
                    >
                      Manual Override
                    </span>
                  )}
                </>
              )}

              {(task.startDate || task.dueDate) && (
                <span
                  className="font-tabular"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    color: task.isOverdue && !task.isCompleted ? 'var(--status-danger)' : 'var(--text-muted)',
                    fontWeight: task.isOverdue || isDueToday ? 600 : 400,
                  }}
                >
                  <Calendar size={11} />
                  {task.startDate && task.dueDate && task.startDate !== task.dueDate ? `${task.startDate} → ` : ''}
                  {task.dueDate
                    ? isDueToday
                      ? 'Today'
                      : isDueTomorrow
                      ? 'Tomorrow'
                      : task.dueDate
                    : `Start ${task.startDate}`}
                  {task.dueTime ? ` · ${task.dueTime}` : ''}
                </span>
              )}

              {task.isOverdue && !task.isCompleted && (
                <span style={{ color: 'var(--status-danger)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                  <AlertTriangle size={11} /> Overdue
                </span>
              )}

              {(task.estimatedDuration || (task.actualDuration ?? 0) > 0) && (
                <span className="badge badge-silver font-tabular" style={{ fontSize: '10px', padding: '1px 5px' }}>
                  <Clock size={10} />
                  {(task.actualDuration ?? 0) > 0 && task.estimatedDuration
                    ? `${task.actualDuration}/${task.estimatedDuration}m`
                    : `${task.estimatedDuration || task.actualDuration}m`}
                </span>
              )}

              {task.recurrence && task.recurrence !== 'none' && (
                <span className="badge badge-brick" style={{ fontSize: '10px', padding: '1px 5px' }}>
                  <Repeat size={10} /> {task.recurrence}
                </span>
              )}

              {subtasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSubtasks(!showSubtasks)}
                  className="badge badge-silver"
                  style={{ cursor: 'pointer', fontSize: '10px', padding: '1px 6px' }}
                >
                  {showSubtasks ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                  {completedSubtasks}/{subtasks.length} checklist
                </button>
              )}

              {childTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowChildTasks((p) => !p)}
                  className="badge badge-brick font-tabular"
                  style={{ cursor: 'pointer', fontSize: '10px', padding: '1px 6px' }}
                >
                  {showChildTasks ? <ChevronDown size={10} /> : <ChevronRight size={10} />}
                  {completedChildCount}/{childTasks.length} linked ({parentProgressPct}%)
                </button>
              )}

              {parentTask && (
                <span className="badge badge-silver" style={{ fontSize: '10px', padding: '1px 5px' }}>
                  Subtask of: {parentTask.title.slice(0, 20)}
                </span>
              )}

              {isBlocked && !task.isCompleted && (
                <span className="badge badge-danger" style={{ fontSize: '10px', padding: '1px 5px' }}>
                  Blocked ({activeBlockers.length})
                </span>
              )}

              {blockedTasksCount > 0 && (
                <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                  <LinkIcon size={10} /> Unblocks {blockedTasksCount}
                </span>
              )}

              {linkedProject && (
                <button
                  type="button"
                  onClick={() => setActiveView('career')}
                  className="badge badge-silver"
                  style={{ fontSize: '10px', padding: '1px 6px', cursor: 'pointer' }}
                  title={`Project: ${linkedProject.title}`}
                >
                  <FolderGit2 size={10} /> {linkedProject.title.slice(0, 18)}
                </button>
              )}

              {showGoal && linkedGoal && (
                <button
                  type="button"
                  onClick={() => setActiveView('goals')}
                  className="badge badge-silver"
                  style={{ fontSize: '10px', padding: '1px 6px', cursor: 'pointer' }}
                  title={`Goal: ${linkedGoal.title}`}
                >
                  <Target size={10} color="var(--accent-primary)" /> {linkedGoal.title.slice(0, 18)}
                </button>
              )}

              {(task.attachments?.length || 0) > 0 && (
                <span className="badge badge-silver" style={{ fontSize: '10px', padding: '1px 5px' }}>
                  <Paperclip size={10} /> {task.attachments!.length}
                </span>
              )}

              {task.tags?.map((t) => (
                <span key={t} style={{ fontSize: '10px', color: 'var(--text-muted)', background: 'var(--bg-subtle)', padding: '1px 5px', borderRadius: '6px' }}>
                  #{t}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
          {!task.isCompleted && onBreakDownWithAI && (
            <button
              type="button"
              onClick={() => onBreakDownWithAI(task)}
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              title="Break Down with AI"
            >
              <Sparkles size={10} /> Break Down with AI
            </button>
          )}
          {!task.isCompleted && (
            <button
              type="button"
              onClick={() =>
                activeTaskTimer?.taskId === task.id
                  ? stopTaskTimer()
                  : startTaskTimer(task.id)
              }
              className={`btn btn-sm ${activeTaskTimer?.taskId === task.id ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '11px', padding: '3px 8px' }}
              title={activeTaskTimer?.taskId === task.id ? 'Stop timer & log session' : 'Start time tracker'}
              aria-label={activeTaskTimer?.taskId === task.id ? `Stop timer for ${task.title}` : `Start timer for ${task.title}`}
            >
              {activeTaskTimer?.taskId === task.id ? <Square size={10} /> : <Timer size={10} />}
              {activeTaskTimer?.taskId === task.id ? 'Stop Timer' : 'Track'}
            </button>
          )}
          {!task.isCompleted && (
            <button
              type="button"
              onClick={() => startTaskFocusSession(task.id)}
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '11px', padding: '3px 8px', color: 'var(--accent-light)' }}
              title="Start focus session"
            >
              <Play size={10} fill="currentColor" /> Focus
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsRescheduling(!isRescheduling)}
            className="btn btn-ghost btn-icon"
            title="Reschedule"
            aria-label="Reschedule task"
          >
            <Clock size={13} />
          </button>
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(task)}
              className="btn btn-ghost btn-icon"
              title="Edit task"
              aria-label={`Edit ${task.title}`}
            >
              <Edit2 size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => duplicateTask(task.id)}
            className="btn btn-ghost btn-icon"
            title="Duplicate"
            aria-label="Duplicate task"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            onClick={() => (task.isArchived ? unarchiveTask(task.id) : archiveTask(task.id))}
            className="btn btn-ghost btn-icon"
            title={task.isArchived ? 'Unarchive' : 'Archive'}
            aria-label={task.isArchived ? 'Unarchive task' : 'Archive task'}
          >
            <Archive size={13} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Delete task "${task.title}"?`)) {
                if (onDelete) onDelete(task.id);
                else deleteTask(task.id);
              }
            }}
            className="btn btn-ghost btn-icon"
            title="Delete"
            aria-label={`Delete ${task.title}`}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Smart Priority Explanation Drawer */}
      {showSmartDetails && smartPriority && (
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-elevated)',
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '11.5px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                AI Priority Score: {smartPriority.score}/100 ({smartPriority.recommendedPriority.toUpperCase()})
              </span>
              <span style={{ color: 'var(--text-muted)', marginLeft: '8px' }}>
                {smartPriority.explanation}
              </span>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {task.isPriorityOverridden && (
                <button
                  type="button"
                  onClick={() => setTaskPriorityOverride(task.id, null)}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '2px 8px' }}
                >
                  Clear Override (Use AI: {smartPriority.recommendedPriority})
                </button>
              )}
              {!task.isPriorityOverridden && smartPriority.recommendedPriority !== task.priority && (
                <button
                  type="button"
                  onClick={() => updateTask(task.id, { priority: smartPriority.recommendedPriority })}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11px', padding: '2px 8px' }}
                >
                  Sync to AI: {smartPriority.recommendedPriority}
                </button>
              )}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '6px' }}>
            {smartPriority.factors.map((f) => (
              <div
                key={f.key}
                style={{
                  padding: '5px 8px',
                  borderRadius: '6px',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', fontWeight: 600 }}>
                  <span>{f.label} ({f.weightPct}%)</span>
                  <span className="font-tabular" style={{ color: 'var(--accent-light)' }}>
                    {f.rawScore}/100 (+{f.weightedPoints})
                  </span>
                </div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {f.reason}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Linked Child Subtasks Tray */}
      {showChildTasks && childTasks.length > 0 && (
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-elevated)',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px' }}>
            <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>
              Decomposed Subtasks ({completedChildCount}/{childTasks.length} · {parentProgressPct}%)
            </span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${parentProgressPct || 0}%` }} />
          </div>
          {childTasks.map((child) => (
            <div
              key={child.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '5px 8px',
                borderRadius: '6px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                fontSize: '12px',
                gap: '8px',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flex: 1 }}>
                <input
                  type="checkbox"
                  checked={child.isCompleted}
                  onChange={() => (child.isCompleted ? reopenTask(child.id) : completeTask(child.id))}
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span style={{ textDecoration: child.isCompleted ? 'line-through' : 'none', color: child.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)' }}>
                  {child.title}
                </span>
              </label>
              {child.estimatedDuration && (
                <span className="badge badge-silver font-tabular" style={{ fontSize: '10px' }}>
                  {child.estimatedDuration}m
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reschedule Tray */}
      {isRescheduling && (
        <div
          style={{
            padding: '8px 14px',
            background: 'var(--bg-elevated)',
            borderTop: '1px solid var(--border-default)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            fontSize: '11.5px',
          }}
        >
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Move to:</span>
          <button
            type="button"
            onClick={() => {
              rescheduleTask(task.id, todayStr);
              setIsRescheduling(false);
            }}
            className="btn btn-secondary btn-sm"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              rescheduleTask(task.id, tomorrowStr);
              setIsRescheduling(false);
            }}
            className="btn btn-secondary btn-sm"
          >
            Tomorrow
          </button>
          <input
            type="date"
            className="input"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            style={{ width: 'auto', padding: '2px 6px', fontSize: '11px' }}
          />
          <button
            type="button"
            onClick={() => {
              if (newDate) {
                rescheduleTask(task.id, newDate);
                setIsRescheduling(false);
              }
            }}
            className="btn btn-primary btn-sm"
          >
            Apply
          </button>
          <button type="button" onClick={() => setIsRescheduling(false)} className="btn btn-ghost btn-sm">
            Cancel
          </button>
        </div>
      )}

      {/* Subtasks Tray */}
      {showSubtasks && (
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-elevated)',
            borderTop: '1px solid var(--border-default)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {subtasks.map((st) => (
            <div
              key={st.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '4px 8px',
                borderRadius: '6px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                fontSize: '12px',
              }}
            >
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flex: 1 }}>
                <input
                  type="checkbox"
                  checked={st.isCompleted}
                  onChange={() => toggleSubtask(task.id, st.id)}
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span style={{ color: st.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration: st.isCompleted ? 'line-through' : 'none' }}>
                  {st.title}
                </span>
              </label>
              <button type="button" onClick={() => deleteSubtask(task.id, st.id)} className="btn btn-ghost btn-icon">
                <Trash2 size={11} />
              </button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
            <input
              type="text"
              className="input"
              placeholder="Add step... (Enter)"
              value={newSubtaskInput}
              onChange={(e) => setNewSubtaskInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newSubtaskInput.trim()) {
                  e.preventDefault();
                  addSubtask(task.id, newSubtaskInput.trim());
                  setNewSubtaskInput('');
                }
              }}
              style={{ fontSize: '11.5px', padding: '4px 8px' }}
            />
            <button
              type="button"
              onClick={() => {
                if (newSubtaskInput.trim()) {
                  addSubtask(task.id, newSubtaskInput.trim());
                  setNewSubtaskInput('');
                }
              }}
              disabled={!newSubtaskInput.trim()}
              className="btn btn-secondary btn-sm"
            >
              <Plus size={12} /> Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
