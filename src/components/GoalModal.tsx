import React, { useState } from 'react';
import { todayLocal } from '../lib/dates';
import {
  X,
  Plus,
  Trash2,
  Image as ImageIcon,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Layers,
  Sparkles,
  Target,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import type {
  Goal,
  Priority,
  Milestone,
  GoalType,
  LifeArea,
  GoalStatus,
  GoalMeasurementType,
} from '../types';
import useStore from '../store/useStore';
import {
  generateGoalSteps,
  inferGoalDefaults,
  type GoalStepSuggestion,
} from '../services/goalBreakdownService';

interface GoalModalProps {
  isOpen?: boolean;
  goal?: Goal;
  editingGoal?: Goal;
  onClose: () => void;
}

const COVER_PRESETS = [
  { id: 'goal-tech', label: 'Tech & Career', path: '/images/goals/goal-tech.jpg' },
  { id: 'goal-finance', label: 'Wealth & Finance', path: '/images/goals/goal-finance.jpg' },
  { id: 'goal-fitness', label: 'Endurance & Trail', path: '/images/goals/goal-fitness.jpg' },
  { id: 'goal-academics', label: 'Library & Academics', path: '/images/goals/goal-academics.jpg' },
  { id: 'dashboard-nature', label: 'Deep Nature Focus', path: '/images/dashboard/dashboard-nature.jpg' },
  { id: 'dashboard-workspace', label: 'Minimal Workspace', path: '/images/dashboard/dashboard-workspace.jpg' },
];

const LIFE_AREAS: { id: LifeArea; label: string; icon: string }[] = [
  { id: 'personal', label: 'Personal Growth', icon: '🌱' },
  { id: 'career', label: 'Career & Work', icon: '💼' },
  { id: 'academic', label: 'Academics', icon: '📚' },
  { id: 'finance', label: 'Wealth & Finance', icon: '🪙' },
  { id: 'fitness', label: 'Health & Fitness', icon: '⚡' },
  { id: 'learning', label: 'Skills & Learning', icon: '🧠' },
  { id: 'relationships', label: 'Relationships', icon: '🤝' },
  { id: 'lifestyle', label: 'Lifestyle', icon: '✨' },
  { id: 'custom', label: 'Custom', icon: '🎯' },
];

const CATEGORY_PRESETS: Record<LifeArea, string[]> = {
  personal: ['Mindset & Meditation', 'Daily Discipline', 'Reading & Reflection', 'Emotional Mastery'],
  career: ['Software Engineering', 'Promotion & Leadership', 'Open Source', 'Portfolio Launch', 'Job Hunt'],
  academic: ['Core Engineering', 'Semester GPA', 'Competitive Exams', 'Research Papers', 'Certifications'],
  finance: ['Emergency Runway', 'Investment Portfolio', 'Debt Clearance', 'Monthly Savings Rate'],
  fitness: ['Hypertrophy & Lifting', '5K/10K Running', 'Body Fat Target', 'Daily Mobility'],
  learning: ['Web Development', 'System Design', 'AI & Machine Learning', 'Foreign Language'],
  relationships: ['Family Time', 'Professional Network', 'Mentorship'],
  lifestyle: ['Workspace Ergonomics', 'Minimalist Wardrobe', 'Morning Routine', 'Digital Detox'],
  custom: ['General Ambition', 'Special Project'],
};

const MEASUREMENT_TYPES: { id: GoalMeasurementType; label: string; icon: string; desc: string }[] = [
  { id: 'completion', label: 'Tasks & Steps', icon: '🎯', desc: 'Progress tracks linked tasks & checklists' },
  { id: 'milestone-based', label: 'Milestones', icon: '🗺️', desc: 'Progress updates as milestones are checked off' },
  { id: 'numeric', label: 'Numeric Target', icon: '🔢', desc: 'Target value (e.g. ₹50,000, 100 problems)' },
  { id: 'habit-based', label: 'Habit Consistency', icon: '🔄', desc: 'Linked to daily habit adherence rates' },
];

const PRIORITIES: { id: Priority; label: string; color: string }[] = [
  { id: 'critical', label: 'Critical', color: 'var(--status-danger)' },
  { id: 'high', label: 'High', color: 'var(--status-warning)' },
  { id: 'medium', label: 'Medium', color: 'var(--accent-primary)' },
  { id: 'low', label: 'Low', color: 'var(--text-muted)' },
];

const STATUSES: { id: GoalStatus; label: string }[] = [
  { id: 'not-started', label: 'Not Started' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'on-track', label: 'On Track' },
  { id: 'at-risk', label: 'At Risk' },
  { id: 'completed', label: 'Completed' },
  { id: 'paused', label: 'Paused' },
  { id: 'abandoned', label: 'Abandoned' },
];

export default function GoalModal({ isOpen = true, goal, editingGoal, onClose }: GoalModalProps) {
  if (!isOpen) return null;

  const targetGoal = goal || editingGoal;
  const addGoal = useStore((s) => s.addGoal);
  const updateGoal = useStore((s) => s.updateGoal);
  const addTask = useStore((s) => s.addTask);
  const habits = useStore((s) => s.habits);
  const settings = useStore((s) => s.settings);
  const addToast = useStore((s) => s.addToast);

  // Primary simple fields (always visible)
  const [title, setTitle] = useState(targetGoal?.title || '');
  const [description, setDescription] = useState(targetGoal?.description || '');
  const [targetDate, setTargetDate] = useState(targetGoal?.targetDate || '');

  // Progressive disclosure ("More options")
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [advancedTab, setAdvancedTab] = useState<'classification' | 'targets' | 'planning' | 'notes'>('classification');

  // Optional / auto-inferred state
  const [manualCategoryTouched, setManualCategoryTouched] = useState(Boolean(targetGoal));
  const [lifeArea, setLifeArea] = useState<LifeArea>(targetGoal?.lifeArea || 'personal');
  const [category, setCategory] = useState(targetGoal?.category || 'Personal Growth');
  const [priority, setPriority] = useState<Priority>(targetGoal?.priority || 'medium');
  const [type, setType] = useState<GoalType>(targetGoal?.type || 'short-term');
  const [status, setStatus] = useState<GoalStatus>(targetGoal?.status || 'not-started');
  const [statusOverride, setStatusOverride] = useState<boolean>(targetGoal?.statusOverride || false);
  const [startDate, setStartDate] = useState(targetGoal?.startDate || todayLocal());

  const [measurementType, setMeasurementType] = useState<GoalMeasurementType>(
    targetGoal?.measurementType ||
      (targetGoal?.milestones && targetGoal.milestones.length > 0 ? 'milestone-based' : 'completion')
  );
  const [targetValue, setTargetValue] = useState<string>(
    targetGoal?.targetValue !== undefined ? String(targetGoal.targetValue) : ''
  );
  const [currentValue, setCurrentValue] = useState<string>(
    targetGoal?.currentValue !== undefined ? String(targetGoal.currentValue) : '0'
  );
  const [unit, setUnit] = useState<string>(targetGoal?.unit || '');
  const [linkedHabitIds, setLinkedHabitIds] = useState<string[]>(targetGoal?.linkedHabitIds || []);

  const [milestones, setMilestones] = useState<Milestone[]>(targetGoal?.milestones || []);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');
  const [newMilestoneDueDate, setNewMilestoneDueDate] = useState('');

  const [whyItMatters, setWhyItMatters] = useState(targetGoal?.whyItMatters || '');
  const [desiredOutcome, setDesiredOutcome] = useState(targetGoal?.desiredOutcome || '');
  const [nextAction, setNextAction] = useState(targetGoal?.nextAction || '');
  const [obstacles, setObstacles] = useState(targetGoal?.obstacles || '');
  const [notes, setNotes] = useState(targetGoal?.notes || '');
  const [tagsInput, setTagsInput] = useState((targetGoal?.tags || []).join(', '));
  const [coverImage, setCoverImage] = useState<string | undefined>(targetGoal?.coverImage);
  const [customUrl, setCustomUrl] = useState('');
  const [showCustomUrl, setShowCustomUrl] = useState(false);

  // Post-create optional AI step breakdown
  const [createdGoal, setCreatedGoal] = useState<Goal | null>(null);
  const [aiStepsLoading, setAiStepsLoading] = useState(false);
  const [suggestedSteps, setSuggestedSteps] = useState<GoalStepSuggestion[] | null>(null);
  const [stepsSource, setStepsSource] = useState<'gemini' | 'local' | null>(null);

  const handleAddMilestone = () => {
    if (!newMilestoneTitle.trim()) return;
    setMilestones((prev) => [
      ...prev,
      {
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
        title: newMilestoneTitle.trim(),
        dueDate: newMilestoneDueDate || undefined,
        isCompleted: false,
        order: prev.length,
      },
    ]);
    setNewMilestoneTitle('');
    setNewMilestoneDueDate('');
  };

  const handleMoveMilestone = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= milestones.length) return;
    const updated = [...milestones];
    const temp = updated[index];
    updated[index] = updated[targetIdx];
    updated[targetIdx] = temp;
    setMilestones(updated.map((m, idx) => ({ ...m, order: idx })));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const inferred = inferGoalDefaults(title.trim(), targetDate || undefined);
    const resolvedLifeArea = manualCategoryTouched ? lifeArea : inferred.lifeArea;
    const resolvedCategory = manualCategoryTouched ? category : inferred.category;
    const resolvedType = manualCategoryTouched ? type : inferred.type;
    const resolvedPriority = manualCategoryTouched ? priority : inferred.priority;

    const parsedTargetVal = targetValue ? parseFloat(targetValue) : undefined;
    const parsedCurrentVal = currentValue ? parseFloat(currentValue) : 0;
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const resolvedMeasurement: GoalMeasurementType =
      milestones.length > 0 && measurementType === 'completion'
        ? 'milestone-based'
        : measurementType;

    const goalPayload = {
      title: title.trim(),
      description: description.trim(),
      priority: resolvedPriority,
      type: resolvedType,
      category: resolvedCategory,
      lifeArea: resolvedLifeArea,
      startDate: startDate || undefined,
      targetDate: targetDate || undefined,
      status,
      statusOverride,
      measurementType: resolvedMeasurement,
      targetValue: parsedTargetVal,
      currentValue: parsedCurrentVal,
      unit: unit.trim() || undefined,
      milestones,
      linkedHabitIds,
      coverImage: coverImage || undefined,
      tags: parsedTags,
      notes: notes.trim() || undefined,
      whyItMatters: whyItMatters.trim() || undefined,
      desiredOutcome: desiredOutcome.trim() || undefined,
      nextAction: nextAction.trim() || undefined,
      obstacles: obstacles.trim() || undefined,
    };

    if (targetGoal) {
      await updateGoal(targetGoal.id, goalPayload);
      onClose();
      return;
    }

    const saved = await addGoal(goalPayload);
    setCreatedGoal(saved);
  };

  const handleGenerateGoalSteps = async () => {
    if (!createdGoal || aiStepsLoading) return;
    setAiStepsLoading(true);
    try {
      const res = await generateGoalSteps(
        {
          title: createdGoal.title,
          description: createdGoal.description,
          targetDate: createdGoal.targetDate,
        },
        settings.geminiApiKey
      );
      setSuggestedSteps(res.steps);
      setStepsSource(res.source);
    } finally {
      setAiStepsLoading(false);
    }
  };

  const handleSaveSuggestedSteps = async () => {
    if (!createdGoal || !suggestedSteps) return;
    const chosen = suggestedSteps.filter((s) => s.selected && s.title.trim());
    if (chosen.length === 0) {
      onClose();
      return;
    }

    const newMilestones: Milestone[] = chosen
      .filter((s) => s.kind === 'milestone')
      .map((s, idx) => ({
        id: crypto.randomUUID ? crypto.randomUUID() : `ms-${Date.now()}-${idx}`,
        title: s.title.trim(),
        dueDate: s.dueDate,
        isCompleted: false,
        order: (createdGoal.milestones?.length || 0) + idx,
      }));

    if (newMilestones.length > 0) {
      await updateGoal(createdGoal.id, {
        milestones: [...(createdGoal.milestones || []), ...newMilestones],
        measurementType: 'milestone-based',
      });
    }

    const taskSteps = chosen.filter((s) => s.kind === 'task');
    for (const step of taskSteps) {
      await addTask({
        title: step.title.trim(),
        priority: createdGoal.priority || 'medium',
        category: createdGoal.category || 'General',
        status: 'todo',
        dueDate: step.dueDate,
        estimatedDuration: step.estimatedDuration,
        goalId: createdGoal.id,
        subtasks: [],
      });
    }

    addToast({
      type: 'success',
      title: 'Steps Added to Goal',
      message: `Added ${newMilestones.length} milestone(s) and ${taskSteps.length} task(s) to "${createdGoal.title}".`,
    });
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal"
        style={{
          maxWidth: showMoreOptions ? '640px' : '500px',
          width: '92vw',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-default)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Target size={16} color="var(--accent-light)" />
            <h2 className="modal-title" style={{ margin: 0, fontSize: '15.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {createdGoal
                ? 'Goal Created'
                : targetGoal
                ? 'Edit Goal'
                : 'New Goal'}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        {/* Post-Create Optional AI Action */}
        {createdGoal ? (
          <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--accent-subtle)',
                border: '1px solid var(--accent-border)',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <CheckCircle2 size={18} color="var(--status-success)" />
              <div style={{ fontSize: '13px' }}>
                <strong>{createdGoal.title}</strong> is saved.
                {createdGoal.targetDate ? ` Target date: ${createdGoal.targetDate}.` : ''}
              </div>
            </div>

            {!suggestedSteps ? (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-default)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 600 }}>
                  Want help planning how to achieve this?
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Generate editable starter milestones and tasks, or finish now and add steps anytime later.
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
                  <button
                    type="button"
                    onClick={handleGenerateGoalSteps}
                    disabled={aiStepsLoading}
                    className="btn btn-primary btn-sm"
                  >
                    <Sparkles size={13} />
                    {aiStepsLoading ? 'Generating suggestions...' : 'Break this goal into smaller steps'}
                  </button>
                  <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12.5px', fontWeight: 700 }}>
                    Suggested Steps ({stepsSource === 'gemini' ? 'Gemini AI' : 'Smart Template'})
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() =>
                      setSuggestedSteps((prev) =>
                        prev
                          ? [
                              ...prev,
                              {
                                id: `gs-manual-${Date.now()}`,
                                kind: 'task',
                                title: 'New custom step',
                                dueDate: createdGoal.targetDate,
                                estimatedDuration: 30,
                                selected: true,
                              },
                            ]
                          : prev
                      )
                    }
                  >
                    <Plus size={12} /> Add Step
                  </button>
                </div>

                {suggestedSteps.map((step, idx) => (
                  <div
                    key={step.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={step.selected}
                      onChange={(e) =>
                        setSuggestedSteps((prev) =>
                          prev
                            ? prev.map((s, i) => (i === idx ? { ...s, selected: e.target.checked } : s))
                            : prev
                        )
                      }
                      aria-label={`Select step ${step.title}`}
                    />
                    <select
                      className="input"
                      style={{ width: 'auto', fontSize: '11px', padding: '3px 6px' }}
                      value={step.kind}
                      onChange={(e) =>
                        setSuggestedSteps((prev) =>
                          prev
                            ? prev.map((s, i) =>
                                i === idx ? { ...s, kind: e.target.value as 'milestone' | 'task' } : s
                              )
                            : prev
                        )
                      }
                    >
                      <option value="milestone">Milestone</option>
                      <option value="task">Task</option>
                    </select>
                    <input
                      type="text"
                      className="input"
                      value={step.title}
                      onChange={(e) =>
                        setSuggestedSteps((prev) =>
                          prev
                            ? prev.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s))
                            : prev
                        )
                      }
                      style={{ flex: 1, fontSize: '12px', padding: '4px 8px' }}
                    />
                  </div>
                ))}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                  <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
                    Ignore &amp; Close
                  </button>
                  <button type="button" onClick={handleSaveSuggestedSteps} className="btn btn-primary btn-sm">
                    Accept Selected Steps
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
            <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
              {/* Minimal Required View: Title + Optional Description + Optional Target Date */}
              <div>
                <label className="label" htmlFor="goal-title-input" style={{ fontWeight: 600 }}>
                  Goal Title *
                </label>
                <input
                  id="goal-title-input"
                  type="text"
                  className="input"
                  placeholder="e.g. Save ₹1,00,000 or Ship Portfolio App"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  autoFocus
                  required
                  style={{ fontSize: '14px' }}
                />
              </div>

              <div>
                <label className="label" htmlFor="goal-desc-input">Description (optional)</label>
                <textarea
                  id="goal-desc-input"
                  className="input"
                  rows={2}
                  placeholder="What does achieving this goal look like?"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label className="label" htmlFor="goal-date-input">Target Date (optional)</label>
                <input
                  id="goal-date-input"
                  type="date"
                  className="input"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </div>

              <button
                type="button"
                onClick={() => setShowMoreOptions((p) => !p)}
                className="btn btn-ghost btn-sm"
                style={{ alignSelf: 'flex-start', padding: '2px 4px', fontSize: '12px', color: 'var(--text-secondary)' }}
              >
                {showMoreOptions ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                More options
              </button>

              {/* Progressive Disclosure Advanced Options */}
              {showMoreOptions && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '14px',
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border-default)',
                  }}
                >
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '8px' }}>
                    {(
                      [
                        { id: 'classification', label: 'Category & Priority', icon: Layers },
                        { id: 'targets', label: `Milestones & Targets (${milestones.length})`, icon: Target },
                        { id: 'planning', label: 'Planning', icon: Sparkles },
                        { id: 'notes', label: 'Cover & Notes', icon: FileText },
                      ] as const
                    ).map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setAdvancedTab(t.id)}
                          className={`btn btn-sm ${advancedTab === t.id ? 'btn-primary' : 'btn-ghost'}`}
                          style={{ fontSize: '11.5px', padding: '4px 10px' }}
                        >
                          <Icon size={12} /> {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {advancedTab === 'classification' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                        <div>
                          <label className="label">Life Area</label>
                          <select
                            className="input"
                            value={lifeArea}
                            onChange={(e) => {
                              const next = e.target.value as LifeArea;
                              setLifeArea(next);
                              setManualCategoryTouched(true);
                              if (CATEGORY_PRESETS[next]?.[0]) setCategory(CATEGORY_PRESETS[next][0]);
                            }}
                          >
                            {LIFE_AREAS.map((area) => (
                              <option key={area.id} value={area.id}>
                                {area.icon} {area.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="label">Category</label>
                          <input
                            type="text"
                            className="input"
                            value={category}
                            onChange={(e) => {
                              setCategory(e.target.value);
                              setManualCategoryTouched(true);
                            }}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                        {PRIORITIES.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setPriority(p.id);
                              setManualCategoryTouched(true);
                            }}
                            style={{
                              padding: '6px',
                              borderRadius: '6px',
                              border: priority === p.id ? `2px solid ${p.color}` : '1px solid var(--border-default)',
                              backgroundColor: priority === p.id ? 'var(--bg-surface)' : 'transparent',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                        <div>
                          <label className="label">Horizon</label>
                          <select
                            className="input"
                            value={type}
                            onChange={(e) => {
                              setType(e.target.value as GoalType);
                              setManualCategoryTouched(true);
                            }}
                          >
                            <option value="short-term">Short-Term</option>
                            <option value="medium-term">Medium-Term</option>
                            <option value="long-term">Long-Term</option>
                          </select>
                        </div>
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
                          <label className="label">Status</label>
                          <select
                            className="input"
                            value={status}
                            onChange={(e) => {
                              setStatus(e.target.value as GoalStatus);
                              setStatusOverride(true);
                            }}
                          >
                            {STATUSES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {advancedTab === 'targets' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
                        {MEASUREMENT_TYPES.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setMeasurementType(m.id)}
                            style={{
                              padding: '8px',
                              borderRadius: '8px',
                              border: measurementType === m.id ? '2px solid var(--accent-primary)' : '1px solid var(--border-default)',
                              backgroundColor: measurementType === m.id ? 'var(--accent-subtle)' : 'var(--bg-surface)',
                              textAlign: 'left',
                              cursor: 'pointer',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <div style={{ fontSize: '12px', fontWeight: 600 }}>{m.icon} {m.label}</div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{m.desc}</div>
                          </button>
                        ))}
                      </div>

                      {measurementType === 'numeric' && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                          <div>
                            <label className="label">Current</label>
                            <input type="number" className="input" value={currentValue} onChange={(e) => setCurrentValue(e.target.value)} />
                          </div>
                          <div>
                            <label className="label">Target</label>
                            <input type="number" className="input" value={targetValue} onChange={(e) => setTargetValue(e.target.value)} />
                          </div>
                          <div>
                            <label className="label">Unit</label>
                            <input type="text" className="input" placeholder="₹, pages, kg" value={unit} onChange={(e) => setUnit(e.target.value)} />
                          </div>
                        </div>
                      )}

                      {measurementType === 'habit-based' && habits.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label className="label">Link Habits</label>
                          {habits.map((h) => (
                            <label key={h.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}>
                              <input
                                type="checkbox"
                                checked={linkedHabitIds.includes(h.id)}
                                onChange={() =>
                                  setLinkedHabitIds((prev) =>
                                    prev.includes(h.id) ? prev.filter((id) => id !== h.id) : [...prev, h.id]
                                  )
                                }
                              />
                              {h.name}
                            </label>
                          ))}
                        </div>
                      )}

                      <div>
                        <label className="label">Milestones</label>
                        <div style={{ display: 'flex', gap: '6px', marginBottom: '8px' }}>
                          <input
                            type="text"
                            className="input"
                            placeholder="Add milestone..."
                            value={newMilestoneTitle}
                            onChange={(e) => setNewMilestoneTitle(e.target.value)}
                          />
                          <input
                            type="date"
                            className="input"
                            style={{ width: '135px' }}
                            value={newMilestoneDueDate}
                            onChange={(e) => setNewMilestoneDueDate(e.target.value)}
                          />
                          <button type="button" onClick={handleAddMilestone} className="btn btn-secondary btn-sm">
                            <Plus size={13} />
                          </button>
                        </div>
                        {milestones.map((m, idx) => (
                          <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '4px 0', fontSize: '12px' }}>
                            <span style={{ flex: 1 }}>{m.title}</span>
                            <button type="button" onClick={() => handleMoveMilestone(idx, 'up')} className="btn btn-ghost btn-icon">
                              <ChevronUp size={12} />
                            </button>
                            <button type="button" onClick={() => handleMoveMilestone(idx, 'down')} className="btn btn-ghost btn-icon">
                              <ChevronDown size={12} />
                            </button>
                            <button type="button" onClick={() => setMilestones((prev) => prev.filter((x) => x.id !== m.id))} className="btn btn-ghost btn-icon">
                              <Trash2 size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {advancedTab === 'planning' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div>
                        <label className="label">Why this matters</label>
                        <input type="text" className="input" value={whyItMatters} onChange={(e) => setWhyItMatters(e.target.value)} />
                      </div>
                      <div>
                        <label className="label">Desired Outcome</label>
                        <input type="text" className="input" value={desiredOutcome} onChange={(e) => setDesiredOutcome(e.target.value)} />
                      </div>
                      <div>
                        <label className="label">Immediate Next Action</label>
                        <input type="text" className="input" value={nextAction} onChange={(e) => setNextAction(e.target.value)} />
                      </div>
                      <div>
                        <label className="label">Potential Obstacles</label>
                        <input type="text" className="input" value={obstacles} onChange={(e) => setObstacles(e.target.value)} />
                      </div>
                    </div>
                  )}

                  {advancedTab === 'notes' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                        {COVER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setCoverImage(preset.path)}
                            style={{
                              padding: '4px',
                              borderRadius: '6px',
                              border: coverImage === preset.path ? '2px solid var(--accent-primary)' : '1px solid var(--border-default)',
                              backgroundColor: 'var(--bg-surface)',
                              fontSize: '10.5px',
                              cursor: 'pointer',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                      {!showCustomUrl ? (
                        <button type="button" onClick={() => setShowCustomUrl(true)} className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', padding: 0 }}>
                          <ImageIcon size={12} /> Custom image URL...
                        </button>
                      ) : (
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <input type="url" className="input" value={customUrl} onChange={(e) => setCustomUrl(e.target.value)} placeholder="https://..." />
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              if (customUrl.trim()) {
                                setCoverImage(customUrl.trim());
                                setCustomUrl('');
                                setShowCustomUrl(false);
                              }
                            }}
                          >
                            Apply
                          </button>
                        </div>
                      )}
                      <div>
                        <label className="label">Tags</label>
                        <input type="text" className="input" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="comma separated" />
                      </div>
                      <div>
                        <label className="label">Notes</label>
                        <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              style={{
                padding: '12px 20px',
                borderTop: '1px solid var(--border-default)',
                backgroundColor: 'var(--bg-elevated)',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '8px',
              }}
            >
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" disabled={!title.trim()} className="btn btn-primary btn-sm">
                {targetGoal ? 'Save Changes' : 'Create Goal'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
