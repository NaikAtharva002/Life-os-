import React, { useEffect, useState } from 'react';
import {
  X,
  Sparkles,
  RefreshCw,
  Trash2,
  Plus,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  Check,
  CheckCheck,
  Key,
  Link2,
} from 'lucide-react';
import type { Priority, Task } from '../types';
import useStore from '../store/useStore';
import {
  DETAIL_LEVEL_BOUNDS,
  TaskBreakdownError,
  generateAiTaskBreakdown,
  validateBreakdownRequest,
  type BreakdownComplexity,
  type BreakdownDetailLevel,
  type GeneratedSubtaskDraft,
} from '../services/taskBreakdownService';

interface TaskBreakdownModalProps {
  isOpen: boolean;
  initialTask?: Partial<Task>;
  onClose: () => void;
  onCommitted?: (parentTask: Task) => void;
}

export default function TaskBreakdownModal({
  isOpen,
  initialTask,
  onClose,
  onCommitted,
}: TaskBreakdownModalProps) {
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const careerProjects = useStore((s) => s.careerProjects);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const timetableSlots = useStore((s) => s.timetableSlots);
  const eveningReviews = useStore((s) => s.eveningReviews);
  const obsidianNotes = useStore((s) => s.obsidianNotes);
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const commitTaskBreakdown = useStore((s) => s.commitTaskBreakdown);

  const [title, setTitle] = useState(initialTask?.title || '');
  const [description, setDescription] = useState(
    initialTask?.description || initialTask?.notes || ''
  );
  const [projectId, setProjectId] = useState(initialTask?.careerProjectId || '');
  const [goalId, setGoalId] = useState(initialTask?.goalId || '');
  const [deadline, setDeadline] = useState(initialTask?.dueDate || '');
  const [availableHours, setAvailableHours] = useState<number>(3);
  const [complexity, setComplexity] = useState<BreakdownComplexity>('moderate');
  const [detailLevel, setDetailLevel] = useState<BreakdownDetailLevel>('standard');
  const [apiKeyInput, setApiKeyInput] = useState(settings.geminiApiKey || '');

  const [drafts, setDrafts] = useState<GeneratedSubtaskDraft[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [ragSources, setRagSources] = useState<string[]>([]);
  const [errorState, setErrorState] = useState<{
    code?: string;
    message: string;
    retryable: boolean;
  } | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialTask?.title || '');
    setDescription(initialTask?.description || initialTask?.notes || '');
    setProjectId(initialTask?.careerProjectId || '');
    setGoalId(initialTask?.goalId || '');
    setDeadline(initialTask?.dueDate || '');
    setApiKeyInput(settings.geminiApiKey || '');
    setDrafts([]);
    setWarnings([]);
    setRagSources([]);
    setErrorState(null);
  }, [isOpen, initialTask, settings.geminiApiKey]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const existingSiblingTitles = tasks
    .filter((t) => initialTask?.id && t.parentTaskId === initialTask.id)
    .map((t) => t.title);

  const handleGenerate = async () => {
    setErrorState(null);
    const activeKey = apiKeyInput.trim() || settings.geminiApiKey?.trim();
    if (apiKeyInput.trim() && apiKeyInput.trim() !== settings.geminiApiKey) {
      await updateSettings({ geminiApiKey: apiKeyInput.trim() });
    }

    const req = {
      title,
      description,
      projectId: projectId || undefined,
      goalId: goalId || undefined,
      deadline: deadline || undefined,
      availableHoursPerDay: availableHours,
      complexity,
      detailLevel,
      existingSubtaskTitles: existingSiblingTitles,
    };

    const preCheck = validateBreakdownRequest(req);
    setWarnings(preCheck.warnings);
    if (!preCheck.valid) {
      setErrorState({ code: 'VALIDATION_ERROR', message: preCheck.error!, retryable: false });
      return;
    }

    setIsGenerating(true);
    try {
      const result = await generateAiTaskBreakdown(
        req,
        {
          tasks,
          goals,
          careerProjects,
          academicSubjects,
          timetableSlots,
          eveningReviews,
          obsidianNotes,
        },
        activeKey
      );
      setDrafts(result.drafts);
      setWarnings(result.warnings);
      setRagSources(result.ragSources);
    } catch (err) {
      if (err instanceof TaskBreakdownError) {
        setErrorState({ code: err.code, message: err.message, retryable: err.retryable });
      } else {
        setErrorState({
          code: 'API_ERROR',
          message: err instanceof Error ? err.message : 'Unexpected breakdown failure.',
          retryable: true,
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const updateDraft = (idx: number, updates: Partial<GeneratedSubtaskDraft>) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...updates } : d)));
  };

  const removeDraft = (idx: number) => {
    setDrafts((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((d) => ({
          ...d,
          dependsOnIndices: d.dependsOnIndices
            .filter((dep) => dep !== idx)
            .map((dep) => (dep > idx ? dep - 1 : dep)),
        }))
    );
  };

  const moveDraft = (fromIdx: number, direction: -1 | 1) => {
    const toIdx = fromIdx + direction;
    if (toIdx < 0 || toIdx >= drafts.length) return;
    const reordered = [...drafts];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    // Remap dependency indices after swap and keep strictly earlier dependencies
    const indexMap = new Map<number, number>();
    drafts.forEach((d, oldIdx) => {
      const newIdx = reordered.findIndex((r) => r.id === d.id);
      indexMap.set(oldIdx, newIdx);
    });

    setDrafts(
      reordered.map((d, newIdx) => ({
        ...d,
        dependsOnIndices: d.dependsOnIndices
          .map((oldDep) => indexMap.get(oldDep))
          .filter((mapped): mapped is number => mapped !== undefined && mapped < newIdx),
      }))
    );
  };

  const addManualDraft = () => {
    setDrafts((prev) => [
      ...prev,
      {
        id: `draft-manual-${Date.now()}`,
        title: 'New Subtask Step',
        description: '',
        estimatedDuration: 30,
        priority: 'medium',
        suggestedDeadline: deadline || undefined,
        completionCriteria: 'Deliverable verified',
        dependsOnIndices: [],
        suggestedResources: [],
        selected: true,
      },
    ]);
  };

  const handleSave = async (acceptAll: boolean) => {
    const payload = acceptAll ? drafts.map((d) => ({ ...d, selected: true })) : drafts;
    const selectedCount = payload.filter((d) => d.selected).length;
    if (selectedCount === 0) return;

    setIsSaving(true);
    try {
      const { parentTask } = await commitTaskBreakdown(
        {
          existingTaskId: initialTask?.id,
          title: title.trim(),
          description: description.trim(),
          priority: initialTask?.priority || 'high',
          category: initialTask?.category || (projectId ? 'Projects' : 'General'),
          dueDate: deadline || undefined,
          goalId: goalId || undefined,
          careerProjectId: projectId || undefined,
        },
        payload
      );
      onCommitted?.(parentTask);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const selectedCount = drafts.filter((d) => d.selected).length;
  const totalEstimatedMins = drafts
    .filter((d) => d.selected)
    .reduce((sum, d) => sum + (d.estimatedDuration || 0), 0);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Break Down with AI"
      onClick={onClose}
    >
      <div
        className="modal"
        style={{
          maxWidth: '820px',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="modal-header" style={{ background: 'var(--bg-elevated)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={16} color="var(--accent-primary)" />
            <h2 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
              Break Down with AI
            </h2>
            <span className="badge badge-silver" style={{ fontSize: '10.5px' }}>
              {settings.geminiApiKey ? 'Gemini AI Connected' : 'API Key Needed'}
            </span>
          </div>
          <button type="button" onClick={onClose} className="btn btn-ghost btn-icon" aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Configuration Inputs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="label">Main Task Title *</label>
              <input
                type="text"
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Build a full-stack web application"
              />
            </div>

            <div style={{ gridColumn: '1 / -1' }}>
              <label className="label">Task Description *</label>
              <textarea
                className="input"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe technical scope, deliverables, constraints, and desired outcome..."
              />
            </div>

            <div>
              <label className="label">Project Context</label>
              <select className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">No Linked Project</option>
                {careerProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Goal Context</label>
              <select className="input" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                <option value="">No Linked Goal</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Desired Completion Deadline</label>
              <input type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>

            <div>
              <label className="label">Available Working Hours / Day</label>
              <input
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                className="input"
                value={availableHours}
                onChange={(e) => setAvailableHours(Math.max(0.5, Number(e.target.value) || 2))}
              />
            </div>

            <div>
              <label className="label">Complexity Preference</label>
              <select
                className="input"
                value={complexity}
                onChange={(e) => setComplexity(e.target.value as BreakdownComplexity)}
              >
                <option value="low">Low (Straightforward)</option>
                <option value="moderate">Moderate (Multi-step)</option>
                <option value="high">High (Architectural / Complex)</option>
              </select>
            </div>

            <div>
              <label className="label">Desired Level of Detail</label>
              <select
                className="input"
                value={detailLevel}
                onChange={(e) => setDetailLevel(e.target.value as BreakdownDetailLevel)}
              >
                {(Object.keys(DETAIL_LEVEL_BOUNDS) as BreakdownDetailLevel[]).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {DETAIL_LEVEL_BOUNDS[lvl].label} — {DETAIL_LEVEL_BOUNDS[lvl].desc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!settings.geminiApiKey && (
            <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-elevated)', border: '1px solid var(--border-default)' }}>
              <label className="label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Key size={12} /> Gemini API Key (Required for live AI decomposition)
              </label>
              <input
                type="password"
                className="input"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Paste your Google Gemini API key..."
              />
            </div>
          )}

          {/* Warnings & Errors */}
          {warnings.length > 0 && (
            <div style={{ padding: '8px 12px', borderRadius: '8px', background: 'var(--status-warning-bg)', border: '1px solid rgba(245, 158, 11, 0.3)', fontSize: '12px', color: 'var(--status-warning)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {warnings.map((w, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertTriangle size={13} /> {w}
                </div>
              ))}
            </div>
          )}

          {errorState && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'var(--status-danger-bg)',
                border: '1px solid rgba(244, 63, 94, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '12.5px', color: 'var(--status-danger)', fontWeight: 600 }}>
                {errorState.message}
              </span>
              {errorState.retryable && (
                <button type="button" onClick={handleGenerate} className="btn btn-secondary btn-sm">
                  <RefreshCw size={12} /> Retry
                </button>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="btn btn-primary btn-sm"
            >
              <Sparkles size={13} />
              {isGenerating
                ? 'Analyzing scope & generating...'
                : drafts.length > 0
                ? 'Regenerate Breakdown'
                : 'Generate Subtasks'}
            </button>

            {ragSources.length > 0 && (
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Grounded with context: {ragSources.join(', ')}
              </span>
            )}
          </div>

          {/* Editable Review Preview */}
          {drafts.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '1px solid var(--border-subtle)', paddingTop: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <span className="section-eyebrow">REVIEW BEFORE SAVING</span>
                  <div className="font-tabular" style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {selectedCount}/{drafts.length} subtasks selected · {Math.round((totalEstimatedMins / 60) * 10) / 10}h total estimate
                  </div>
                </div>
                <button type="button" onClick={addManualDraft} className="btn btn-secondary btn-sm">
                  <Plus size={12} /> Add Subtask
                </button>
              </div>

              {drafts.map((d, idx) => (
                <div
                  key={d.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-elevated)',
                    border: d.selected ? '1px solid var(--accent-border)' : '1px solid var(--border-subtle)',
                    opacity: d.selected ? 1 : 0.6,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input
                      type="checkbox"
                      checked={d.selected}
                      onChange={(e) => updateDraft(idx, { selected: e.target.checked })}
                      aria-label={`Select subtask ${d.title}`}
                      style={{ accentColor: 'var(--accent-primary)' }}
                    />
                    <span className="badge badge-silver font-tabular" style={{ fontSize: '10px' }}>
                      #{idx + 1}
                    </span>
                    <input
                      type="text"
                      className="input"
                      value={d.title}
                      onChange={(e) => updateDraft(idx, { title: e.target.value })}
                      aria-label={`Subtask ${idx + 1} title`}
                      style={{ flex: 1, fontWeight: 600, fontSize: '12.5px', padding: '5px 8px' }}
                    />
                    <button type="button" onClick={() => moveDraft(idx, -1)} disabled={idx === 0} className="btn btn-ghost btn-icon" aria-label={`Move subtask ${idx + 1} up`}>
                      <ArrowUp size={13} />
                    </button>
                    <button type="button" onClick={() => moveDraft(idx, 1)} disabled={idx === drafts.length - 1} className="btn btn-ghost btn-icon" aria-label={`Move subtask ${idx + 1} down`}>
                      <ArrowDown size={13} />
                    </button>
                    <button type="button" onClick={() => removeDraft(idx)} className="btn btn-ghost btn-icon" aria-label={`Delete subtask ${idx + 1}`}>
                      <Trash2 size={13} />
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '6px' }}>
                    <input
                      type="text"
                      className="input"
                      value={d.description}
                      onChange={(e) => updateDraft(idx, { description: e.target.value })}
                      placeholder="Description..."
                      style={{ gridColumn: '1 / -1', fontSize: '11.5px', padding: '4px 8px' }}
                    />
                    <input
                      type="number"
                      min={5}
                      max={480}
                      className="input"
                      value={d.estimatedDuration}
                      onChange={(e) => updateDraft(idx, { estimatedDuration: Number(e.target.value) || 30 })}
                      aria-label={`Subtask ${idx + 1} duration`}
                      style={{ fontSize: '11.5px', padding: '4px 8px' }}
                    />
                    <select
                      className="input"
                      value={d.priority}
                      onChange={(e) => updateDraft(idx, { priority: e.target.value as Priority })}
                      aria-label={`Subtask ${idx + 1} priority`}
                      style={{ fontSize: '11.5px', padding: '4px 8px' }}
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                    <input
                      type="date"
                      className="input"
                      value={d.suggestedDeadline || ''}
                      onChange={(e) => updateDraft(idx, { suggestedDeadline: e.target.value || undefined })}
                      style={{ fontSize: '11.5px', padding: '4px 8px' }}
                    />
                    <input
                      type="text"
                      className="input"
                      value={d.completionCriteria}
                      onChange={(e) => updateDraft(idx, { completionCriteria: e.target.value })}
                      placeholder="Completion criteria..."
                      style={{ fontSize: '11.5px', padding: '4px 8px' }}
                    />
                  </div>

                  {/* Dependencies & Resources */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
                    {idx > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                        <Link2 size={11} />
                        <span>Depends on:</span>
                        {drafts.slice(0, idx).map((prev, pIdx) => {
                          const linked = d.dependsOnIndices.includes(pIdx);
                          return (
                            <button
                              key={prev.id}
                              type="button"
                              onClick={() => {
                                const nextDeps = linked
                                  ? d.dependsOnIndices.filter((x) => x !== pIdx)
                                  : [...d.dependsOnIndices, pIdx];
                                updateDraft(idx, { dependsOnIndices: nextDeps });
                              }}
                              className={`badge ${linked ? 'badge-brick' : 'badge-silver'}`}
                              style={{ cursor: 'pointer', fontSize: '10px', border: 'none' }}
                            >
                              #{pIdx + 1}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {d.suggestedResources.length > 0 && (
                      <span>Resources: {d.suggestedResources.join(', ')}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer" style={{ justifyContent: 'space-between', background: 'var(--bg-elevated)' }}>
          <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
            Cancel
          </button>
          {drafts.length > 0 && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => handleSave(false)}
                disabled={selectedCount === 0 || isSaving}
                className="btn btn-secondary btn-sm"
              >
                <Check size={13} /> Accept Selected ({selectedCount})
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={isSaving}
                className="btn btn-primary btn-sm"
              >
                <CheckCheck size={13} /> Accept All ({drafts.length})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
