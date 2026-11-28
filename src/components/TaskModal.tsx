import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Tag,
  Copy,
  Archive,
  Sparkles,
  Paperclip,
  ExternalLink,
  FileText,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type {
  Task,
  Priority,
  TaskStatus,
  TaskRecurrence,
  SubTask,
  TaskRecurrenceConfig,
  TaskAttachment,
} from '../types';
import useStore from '../store/useStore';
import { generateTaskBreakdown } from '../services/taskIntelligenceService';
import { suggestTaskPriorityFromDeadline } from '../services/goalBreakdownService';
import TaskBreakdownModal from './TaskBreakdownModal';

interface TaskModalProps {
  isOpen?: boolean;
  task?: Task;
  editingTask?: Task;
  defaultPriority?: Priority;
  defaultDate?: string;
  defaultCategory?: string;
  defaultGoalId?: string;
  defaultProjectId?: string;
  defaultStatus?: TaskStatus;
  defaultEstimatedDuration?: number;
  initialValues?: {
    title?: string;
    priority?: Priority;
    status?: TaskStatus;
    startDate?: string;
    dueDate?: string;
    category?: string;
    estimatedDuration?: number;
    careerProjectId?: string;
    goalId?: string;
  };
  onClose: () => void;
}

const PRIORITIES: { id: Priority; label: string; color: string; desc: string }[] = [
  { id: 'critical', label: 'Critical', color: 'var(--status-danger)', desc: 'Must ship today' },
  { id: 'high', label: 'High', color: 'var(--status-warning)', desc: 'Key milestone' },
  { id: 'medium', label: 'Medium', color: 'var(--accent-primary)', desc: 'Standard task' },
  { id: 'low', label: 'Low', color: 'var(--text-muted)', desc: 'Nice to have' },
];

const STATUS_OPTIONS: { id: TaskStatus; label: string }[] = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'archived', label: 'Archived' },
];

const DURATION_PRESETS = [
  { label: '15m', value: 15 },
  { label: '25m (Sprint)', value: 25 },
  { label: '45m', value: 45 },
  { label: '60m (1h)', value: 60 },
  { label: '90m (Deep Work)', value: 90 },
  { label: '120m (2h)', value: 120 },
];

export default function TaskModal({
  isOpen = true,
  task,
  editingTask,
  defaultPriority = 'medium',
  defaultDate,
  defaultCategory,
  defaultGoalId,
  defaultProjectId,
  defaultStatus = 'todo',
  defaultEstimatedDuration,
  initialValues,
  onClose,
}: TaskModalProps) {
  const targetTask = task || editingTask;
  const addTask = useStore((s) => s.addTask);
  const updateTask = useStore((s) => s.updateTask);
  const duplicateTask = useStore((s) => s.duplicateTask);
  const archiveTask = useStore((s) => s.archiveTask);
  const unarchiveTask = useStore((s) => s.unarchiveTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const addToast = useStore((s) => s.addToast);

  const goals = useStore((s) => s.goals);
  const tasks = useStore((s) => s.tasks);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const careerProjects = useStore((s) => s.careerProjects);
  const timetableSlots = useStore((s) => s.timetableSlots);
  const eveningReviews = useStore((s) => s.eveningReviews);
  const obsidianNotes = useStore((s) => s.obsidianNotes);
  const settings = useStore((s) => s.settings);

  const [title, setTitle] = useState(targetTask?.title || initialValues?.title || '');
  const [description, setDescription] = useState(targetTask?.description || '');
  const [notes, setNotes] = useState(targetTask?.notes || '');
  const [priority, setPriority] = useState<Priority>(
    targetTask?.priority || initialValues?.priority || defaultPriority
  );
  const [isPriorityOverridden, setIsPriorityOverridden] = useState<boolean>(
    Boolean(targetTask?.isPriorityOverridden)
  );
  const [status, setStatus] = useState<TaskStatus>(
    targetTask?.status || initialValues?.status || defaultStatus
  );
  const [category, setCategory] = useState(
    targetTask?.category || initialValues?.category || defaultCategory || 'General'
  );
  const [startDate, setStartDate] = useState(
    targetTask?.startDate || initialValues?.startDate || ''
  );
  const [dueDate, setDueDate] = useState(
    targetTask?.dueDate || initialValues?.dueDate || defaultDate || ''
  );
  const [dueTime, setDueTime] = useState(targetTask?.dueTime || '');
  const [estimatedDuration, setEstimatedDuration] = useState<number | undefined>(
    targetTask?.estimatedDuration ?? initialValues?.estimatedDuration ?? defaultEstimatedDuration
  );
  const [actualDuration, setActualDuration] = useState<number>(
    targetTask?.actualDuration ?? 0
  );
  const [goalId, setGoalId] = useState(
    targetTask?.goalId || initialValues?.goalId || defaultGoalId || ''
  );
  const [academicSubjectId, setAcademicSubjectId] = useState(targetTask?.academicSubjectId || '');
  const [careerProjectId, setCareerProjectId] = useState(
    targetTask?.careerProjectId || initialValues?.careerProjectId || defaultProjectId || ''
  );
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(
    (targetTask?.recurrence as TaskRecurrence) || 'none'
  );
  const [recurrenceInterval, setRecurrenceInterval] = useState<number>(
    targetTask?.recurrenceConfig?.interval || 1
  );

  const [tags, setTags] = useState<string[]>(targetTask?.tags || []);
  const [tagInput, setTagInput] = useState('');

  const [subtasks, setSubtasks] = useState<SubTask[]>(targetTask?.subtasks || []);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null);
  const [editingSubtaskTitle, setEditingSubtaskTitle] = useState('');
  const [isBreakingDown, setIsBreakingDown] = useState(false);
  const [breakdownSourceNote, setBreakdownSourceNote] = useState<string | null>(null);
  const [showAiBreakdownModal, setShowAiBreakdownModal] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const deadlineSuggestion = !isPriorityOverridden
    ? suggestTaskPriorityFromDeadline(dueDate || undefined)
    : null;

  const [dependsOnTaskIds, setDependsOnTaskIds] = useState<string[]>(
    targetTask?.dependsOnTaskIds || []
  );

  const [attachments, setAttachments] = useState<TaskAttachment[]>(
    targetTask?.attachments || []
  );
  const [attachUrl, setAttachUrl] = useState('');
  const [attachName, setAttachName] = useState('');
  const [attachNoteId, setAttachNoteId] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const candidateDependencies = tasks.filter(
    (t) => (!targetTask || t.id !== targetTask.id) && !t.isArchived
  );

  const handleAddTag = () => {
    if (!tagInput.trim()) return;
    const clean = tagInput.trim().replace(/^#/, '');
    if (!tags.includes(clean)) {
      setTags([...tags, clean]);
    }
    setTagInput('');
  };

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    setSubtasks([
      ...subtasks,
      {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
        title: newSubtaskTitle.trim(),
        isCompleted: false,
      },
    ]);
    setNewSubtaskTitle('');
  };

  const handleAiBreakdown = async () => {
    if (!title.trim() || isBreakingDown) return;
    setIsBreakingDown(true);
    try {
      const result = await generateTaskBreakdown(
        { title: title.trim(), description, notes, category, estimatedDuration },
        {
          tasks,
          goals,
          careerProjects,
          academicSubjects,
          timetableSlots,
          eveningReviews,
          obsidianNotes,
        },
        settings.geminiApiKey
      );
      const existingTitles = new Set(subtasks.map((s) => s.title.toLowerCase()));
      const newSubs: SubTask[] = result.steps
        .filter((s) => !existingTitles.has(s.toLowerCase()))
        .map((step) => ({
          id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
          title: step,
          isCompleted: false,
        }));
      if (newSubs.length > 0) {
        setSubtasks((prev) => [...prev, ...newSubs]);
      }
      setBreakdownSourceNote(result.explanation);
    } finally {
      setIsBreakingDown(false);
    }
  };

  const handleAddUrlAttachment = () => {
    if (!attachUrl.trim()) return;
    const url = attachUrl.trim();
    setAttachments((prev) => [
      ...prev,
      {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
        name: attachName.trim() || url.replace(/^https?:\/\//, '').slice(0, 42),
        type: 'link',
        urlOrRef: url,
        addedAt: new Date().toISOString(),
      },
    ]);
    setAttachUrl('');
    setAttachName('');
  };

  const handleAttachNote = (noteId: string) => {
    if (!noteId) return;
    const note = obsidianNotes.find((n) => n.id === noteId);
    if (!note) return;
    if (attachments.some((a) => a.type === 'note' && a.urlOrRef === note.id)) return;
    setAttachments((prev) => [
      ...prev,
      {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
        name: note.title,
        type: 'note',
        urlOrRef: note.id,
        addedAt: new Date().toISOString(),
      },
    ]);
    setAttachNoteId('');
  };

  const toggleDependency = (depId: string) => {
    if (dependsOnTaskIds.includes(depId)) {
      setDependsOnTaskIds(dependsOnTaskIds.filter((x) => x !== depId));
    } else {
      const depTask = tasks.find((t) => t.id === depId);
      if (targetTask && depTask?.dependsOnTaskIds?.includes(targetTask.id)) {
        addToast({
          type: 'warning',
          title: 'Circular Dependency Blocked',
          message: `"${depTask.title}" already depends on this task.`,
        });
        return;
      }
      setDependsOnTaskIds([...dependsOnTaskIds, depId]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const recurrenceConfig: TaskRecurrenceConfig | undefined =
      recurrence !== 'none'
        ? {
            type: recurrence,
            interval: recurrenceInterval > 0 ? recurrenceInterval : 1,
            currentOccurrence: targetTask?.recurrenceConfig?.currentOccurrence || 1,
          }
        : undefined;

    const isCompleted = status === 'completed';

    const payload = {
      title: title.trim(),
      description: description.trim() || undefined,
      notes: notes.trim() || undefined,
      priority,
      isPriorityOverridden,
      priorityOverride: isPriorityOverridden ? priority : null,
      status,
      category,
      startDate: startDate || undefined,
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      estimatedDuration,
      actualDuration: actualDuration > 0 ? actualDuration : 0,
      goalId: goalId || undefined,
      academicSubjectId: academicSubjectId || undefined,
      careerProjectId: careerProjectId || undefined,
      recurrence,
      recurrenceConfig,
      subtasks,
      tags,
      dependsOnTaskIds,
      attachments,
      isCompleted,
      completedAt: isCompleted ? (targetTask?.completedAt || new Date().toISOString()) : undefined,
    };

    if (targetTask) {
      await updateTask(targetTask.id, payload);
    } else {
      await addTask({
        ...payload,
        isOverdue: false,
      });
    }

    onClose();
  };

  const completedSubtasksCount = subtasks.filter((st) => st.isCompleted).length;
  const subtasksPercent =
    subtasks.length > 0 ? Math.round((completedSubtasksCount / subtasks.length) * 100) : 0;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={targetTask ? 'Edit Task' : 'Create New Task'}
      onClick={onClose}
    >
      <div
        className="modal"
        style={{
          maxWidth: '720px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '14px',
          overflow: 'hidden',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-default)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.45)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="modal-header"
          style={{
            padding: '14px 22px',
            borderBottom: '1px solid var(--border-default)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--bg-elevated)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: PRIORITIES.find((p) => p.id === priority)?.color || 'var(--accent-primary)',
              }}
            />
            <h2 className="modal-title" style={{ fontSize: '15.5px', fontWeight: 700, margin: 0 }}>
              {targetTask ? 'Edit Task' : 'Create Task'}
            </h2>
            {targetTask?.isArchived && (
              <span className="badge badge-silver">Archived</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setShowAiBreakdownModal(true)}
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '11.5px', color: 'var(--accent-light)' }}
            >
              <Sparkles size={12} /> Break Down with AI
            </button>
            <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close modal">
              <X size={18} />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
          <div style={{ padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
            {/* Minimal Required View: Title + Optional Due Date + Optional Priority */}
            <div>
              <label className="label" htmlFor="task-title-input" style={{ fontWeight: 600 }}>Task Title *</label>
              <input
                id="task-title-input"
                type="text"
                className="input"
                placeholder="e.g. Review chapter 4 notes or Send design update"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                required
                style={{ fontSize: '14px', padding: '9px 12px' }}
              />
            </div>

            <div>
              <label className="label" htmlFor="task-due-date-input">Due Date (optional)</label>
              <input
                id="task-due-date-input"
                type="date"
                className="input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
              {deadlineSuggestion && deadlineSuggestion.priority !== priority && (
                <div
                  style={{
                    marginTop: '6px',
                    fontSize: '11.5px',
                    color: 'var(--text-secondary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span>
                    Suggested priority: <strong style={{ textTransform: 'capitalize' }}>{deadlineSuggestion.priority}</strong> ({deadlineSuggestion.reason})
                  </span>
                  <button
                    type="button"
                    onClick={() => setPriority(deadlineSuggestion.priority)}
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '11px', padding: '2px 8px' }}
                  >
                    Apply suggestion
                  </button>
                </div>
              )}
            </div>

            {/* Priority Selector (Optional) */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="label" style={{ margin: 0 }}>
                  Priority (optional){isPriorityOverridden ? ' · Custom' : targetTask?.smartPriorityLevel ? ` · AI: ${targetTask.smartPriorityLevel}` : ''}
                </label>
                {isPriorityOverridden && targetTask?.smartPriorityLevel && (
                  <button
                    type="button"
                    onClick={() => {
                      setPriority(targetTask.smartPriorityLevel!);
                      setIsPriorityOverridden(false);
                    }}
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: '11px', padding: '1px 6px' }}
                  >
                    Use AI Priority ({targetTask.smartPriorityLevel})
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                {PRIORITIES.map((p) => {
                  const isSelected = priority === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPriority(p.id);
                        setIsPriorityOverridden(true);
                      }}
                      style={{
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: isSelected ? `2px solid ${p.color}` : '1px solid var(--border-default)',
                        backgroundColor: isSelected ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '2px',
                      }}
                    >
                      <span style={{ fontSize: '12px', fontWeight: 700, color: isSelected ? p.color : 'var(--text-primary)' }}>
                        {p.label}
                      </span>
                      <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{p.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Expandable More Options */}
            <button
              type="button"
              onClick={() => setShowMoreOptions((p) => !p)}
              className="btn btn-ghost btn-sm"
              style={{ alignSelf: 'flex-start', padding: '2px 4px', fontSize: '12px', color: 'var(--text-secondary)' }}
            >
              {showMoreOptions ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              More options
            </button>

            {showMoreOptions && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '12px', borderRadius: '10px', backgroundColor: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            <div>
              <label className="label">Description</label>
              <input
                type="text"
                className="input"
                placeholder="Concise objective or definition of done..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Status & Category */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label className="label">Status</label>
                <select
                  className="input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Category</label>
                <select
                  className="input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="General">General</option>
                  <option value="Work">Work</option>
                  <option value="Projects">Projects</option>
                  <option value="Health">Health</option>
                  <option value="Finance">Finance</option>
                  <option value="Academics">Academics</option>
                  <option value="Personal">Personal</option>
                </select>
              </div>
            </div>

            {/* Dates, Durations & Recurrence */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: '10px' }}>
              <div>
                <label className="label">Start Date</label>
                <input
                  type="date"
                  className="input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Due Time</label>
                <input
                  type="time"
                  className="input"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Estimated</label>
                <select
                  className="input"
                  value={estimatedDuration || ''}
                  onChange={(e) => setEstimatedDuration(e.target.value ? Number(e.target.value) : undefined)}
                >
                  <option value="">No estimate</option>
                  {DURATION_PRESETS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Actual (mins)</label>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  className="input"
                  value={actualDuration}
                  onChange={(e) => setActualDuration(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div>
                <label className="label">Recurrence</label>
                <select
                  className="input"
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                >
                  <option value="none">None</option>
                  <option value="daily">Daily</option>
                  <option value="weekdays">Weekdays</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
            </div>

            {recurrence === 'custom' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
                <span>Repeat every</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  className="input"
                  value={recurrenceInterval}
                  onChange={(e) => setRecurrenceInterval(Math.max(1, Number(e.target.value)))}
                  style={{ width: '70px' }}
                />
                <span>days</span>
              </div>
            )}

            {/* Cross-Module Associations: Project, Goal, Academic Course */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
              <div>
                <label className="label">Project Association</label>
                <select
                  className="input"
                  value={careerProjectId}
                  onChange={(e) => setCareerProjectId(e.target.value)}
                >
                  <option value="">No Project</option>
                  {careerProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Goal Association</label>
                <select
                  className="input"
                  value={goalId}
                  onChange={(e) => setGoalId(e.target.value)}
                >
                  <option value="">No Goal</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Academic Course</label>
                <select
                  className="input"
                  value={academicSubjectId}
                  onChange={(e) => setAcademicSubjectId(e.target.value)}
                >
                  <option value="">No Course</option>
                  {academicSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} - {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tags */}
            <div>
              <label className="label">Tags ({tags.length})</label>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '6px' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Type tag and press Enter..."
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddTag} disabled={!tagInput.trim()}>
                  <Plus size={14} /> Add Tag
                </button>
              </div>
              {tags.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {tags.map((t) => (
                    <span key={t} className="badge badge-silver" style={{ gap: '4px' }}>
                      <Tag size={10} /> #{t}
                      <button
                        type="button"
                        onClick={() => setTags(tags.filter((x) => x !== t))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Subtasks + AI Breakdown */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', gap: '8px', flexWrap: 'wrap' }}>
                <label className="label" style={{ margin: 0 }}>
                  Subtasks ({completedSubtasksCount}/{subtasks.length}) {subtasks.length > 0 ? `· ${subtasksPercent}%` : ''}
                </label>
                <button
                  type="button"
                  onClick={handleAiBreakdown}
                  disabled={!title.trim() || isBreakingDown}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11.5px', color: 'var(--accent-light)' }}
                >
                  <Sparkles size={12} /> {isBreakingDown ? 'Breaking down...' : 'AI Task Breakdown'}
                </button>
              </div>

              {breakdownSourceNote && (
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px' }}>
                  {breakdownSourceNote}
                </div>
              )}

              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Add subtask step..."
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddSubtask} disabled={!newSubtaskTitle.trim()}>
                  <Plus size={14} /> Add
                </button>
              </div>

              {subtasks.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '150px', overflowY: 'auto' }}>
                  {subtasks.map((st) => (
                    <div
                      key={st.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-default)',
                        fontSize: '12px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                        <input
                          type="checkbox"
                          checked={st.isCompleted}
                          onChange={() =>
                            setSubtasks(subtasks.map((x) => (x.id === st.id ? { ...x, isCompleted: !x.isCompleted } : x)))
                          }
                          style={{ accentColor: 'var(--accent-primary)' }}
                        />
                        {editingSubtaskId === st.id ? (
                          <input
                            type="text"
                            className="input"
                            value={editingSubtaskTitle}
                            onChange={(e) => setEditingSubtaskTitle(e.target.value)}
                            onBlur={() => {
                              setSubtasks(
                                editingSubtaskTitle.trim()
                                  ? subtasks.map((x) => (x.id === st.id ? { ...x, title: editingSubtaskTitle.trim() } : x))
                                  : subtasks.filter((x) => x.id !== st.id)
                              );
                              setEditingSubtaskId(null);
                            }}
                            autoFocus
                          />
                        ) : (
                          <span
                            onDoubleClick={() => {
                              setEditingSubtaskId(st.id);
                              setEditingSubtaskTitle(st.title);
                            }}
                            style={{
                              color: st.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)',
                              textDecoration: st.isCompleted ? 'line-through' : 'none',
                              cursor: 'text',
                            }}
                          >
                            {st.title}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => setSubtasks(subtasks.filter((x) => x.id !== st.id))}
                        aria-label="Remove subtask"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Attachments (Links & Knowledge Notes) */}
            <div>
              <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Paperclip size={12} /> Attachments ({attachments.length})
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '6px', marginBottom: '6px' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="Reference URL (https://...)"
                  value={attachUrl}
                  onChange={(e) => setAttachUrl(e.target.value)}
                />
                <input
                  type="text"
                  className="input"
                  placeholder="Label (optional)"
                  value={attachName}
                  onChange={(e) => setAttachName(e.target.value)}
                />
                <button type="button" onClick={handleAddUrlAttachment} disabled={!attachUrl.trim()} className="btn btn-secondary btn-sm">
                  Attach Link
                </button>
              </div>
              {obsidianNotes.length > 0 && (
                <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
                  <select
                    className="input"
                    value={attachNoteId}
                    onChange={(e) => handleAttachNote(e.target.value)}
                  >
                    <option value="">Link a Knowledge Note...</option>
                    {obsidianNotes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title} ({n.folder})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {attachments.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {attachments.map((att) => (
                    <span key={att.id} className="badge badge-silver" style={{ gap: '5px' }}>
                      {att.type === 'note' ? <FileText size={10} /> : <ExternalLink size={10} />}
                      <span>{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachments(attachments.filter((a) => a.id !== att.id))}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Dependencies */}
            {candidateDependencies.length > 0 && (
              <div>
                <label className="label">Blocked By (Dependencies)</label>
                <div
                  style={{
                    maxHeight: '110px',
                    overflowY: 'auto',
                    border: '1px solid var(--border-default)',
                    borderRadius: '8px',
                    background: 'var(--bg-elevated)',
                    padding: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  {candidateDependencies.map((cand) => {
                    const isSelected = dependsOnTaskIds.includes(cand.id);
                    return (
                      <label
                        key={cand.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          background: isSelected ? 'var(--accent-subtle)' : 'transparent',
                          cursor: 'pointer',
                          fontSize: '12px',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleDependency(cand.id)}
                          style={{ accentColor: 'var(--accent-primary)' }}
                        />
                        <span style={{ flex: 1 }}>{cand.title}</span>
                        {cand.isCompleted && <span className="badge badge-success">Done</span>}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="label">Execution Notes</label>
              <textarea
                className="input"
                rows={2}
                placeholder="Additional technical notes, constraints, or context..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{ resize: 'vertical' }}
              />
            </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            className="modal-footer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '12px 22px',
              borderTop: '1px solid var(--border-default)',
              background: 'var(--bg-elevated)',
            }}
          >
            {targetTask ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  onClick={async () => {
                    await duplicateTask(targetTask.id);
                    onClose();
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  <Copy size={13} /> Duplicate
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (targetTask.isArchived) await unarchiveTask(targetTask.id);
                    else await archiveTask(targetTask.id);
                    onClose();
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  <Archive size={13} /> {targetTask.isArchived ? 'Unarchive' : 'Archive'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (window.confirm(`Permanently delete task "${targetTask.title}"?`)) {
                      await deleteTask(targetTask.id);
                      onClose();
                    }
                  }}
                  className="btn btn-danger btn-sm"
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            ) : (
              <div />
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" disabled={!title.trim()} className="btn btn-primary btn-sm">
                {targetTask ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </div>
      <TaskBreakdownModal
        isOpen={showAiBreakdownModal}
        initialTask={{
          id: targetTask?.id,
          title,
          description: description || notes,
          priority,
          category,
          dueDate: dueDate || undefined,
          goalId: goalId || undefined,
          careerProjectId: careerProjectId || undefined,
        }}
        onClose={() => setShowAiBreakdownModal(false)}
        onCommitted={() => {
          setShowAiBreakdownModal(false);
          onClose();
        }}
      />
    </div>
  );
}
