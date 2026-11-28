import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, FolderGit2, Plus, X } from 'lucide-react';
import useStore from '../store/useStore';
import type { CareerProject } from '../types';

interface ProjectModalProps {
  isOpen?: boolean;
  project?: CareerProject;
  onClose: () => void;
  onCreated?: (project: CareerProject) => void;
}

export default function ProjectModal({
  isOpen = true,
  project,
  onClose,
  onCreated,
}: ProjectModalProps) {
  if (!isOpen) return null;

  const addCareerProject = useStore((s) => s.addCareerProject);
  const updateCareerProject = useStore((s) => s.updateCareerProject);
  const addTask = useStore((s) => s.addTask);
  const addToast = useStore((s) => s.addToast);

  const [title, setTitle] = useState(project?.title || '');
  const [description, setDescription] = useState(project?.description || '');
  const [deadline, setDeadline] = useState(project?.deadline || '');

  // Progressive disclosure ("More options")
  const [showMoreOptions, setShowMoreOptions] = useState(
    Boolean(project && (project.techStack?.length > 0 || project.githubUrl || project.liveUrl))
  );
  const [techStackInput, setTechStackInput] = useState((project?.techStack || []).join(', '));
  const [githubUrl, setGithubUrl] = useState(project?.githubUrl || '');
  const [liveUrl, setLiveUrl] = useState(project?.liveUrl || '');
  const [status, setStatus] = useState<CareerProject['status']>(project?.status || 'in-progress');
  const [featured, setFeatured] = useState<boolean>(project?.featured ?? false);

  // Post-create quick actions (add initial task / milestone without hunting menus)
  const [createdProject, setCreatedProject] = useState<CareerProject | null>(null);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickMilestoneTitle, setQuickMilestoneTitle] = useState('');
  const [addedItemsCount, setAddedItemsCount] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const payload = {
      title: title.trim(),
      description: description.trim(),
      deadline: deadline || undefined,
      techStack: techStackInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      githubUrl: githubUrl.trim() || undefined,
      liveUrl: liveUrl.trim() || undefined,
      status,
      featured,
    };

    if (project) {
      await updateCareerProject(project.id, payload);
      onClose();
      return;
    }

    const saved = await addCareerProject(payload);
    setCreatedProject(saved);
    if (onCreated) onCreated(saved);
  };

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdProject || !quickTaskTitle.trim()) return;
    await addTask({
      title: quickTaskTitle.trim(),
      priority: 'medium',
      category: 'Projects',
      status: 'todo',
      dueDate: createdProject.deadline || undefined,
      careerProjectId: createdProject.id,
      subtasks: [],
    });
    setQuickTaskTitle('');
    setAddedItemsCount((c) => c + 1);
  };

  const handleQuickAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createdProject || !quickMilestoneTitle.trim()) return;
    const nextMilestones = [
      ...(createdProject.milestones || []),
      {
        id: `pm-${Date.now()}`,
        title: quickMilestoneTitle.trim(),
        isCompleted: false,
        dueDate: createdProject.deadline,
      },
    ];
    await updateCareerProject(createdProject.id, { milestones: nextMilestones });
    setCreatedProject({ ...createdProject, milestones: nextMilestones });
    setQuickMilestoneTitle('');
    setAddedItemsCount((c) => c + 1);
    addToast({
      type: 'success',
      title: 'Milestone Added',
      message: `Added milestone to "${createdProject.title}".`,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '500px',
          width: '92vw',
          padding: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-default)',
            backgroundColor: 'var(--bg-elevated)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FolderGit2 size={16} color="var(--accent-light)" />
            <h2 className="modal-title" style={{ margin: 0, fontSize: '15.5px', fontWeight: 700 }}>
              {createdProject
                ? 'Project Created'
                : project
                ? 'Edit Project'
                : 'New Project'}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={17} />
          </button>
        </div>

        {createdProject ? (
          <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--accent-subtle)',
                border: '1px solid var(--accent-border)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '13px',
              }}
            >
              <CheckCircle2 size={16} color="var(--status-success)" />
              <span>
                <strong>{createdProject.title}</strong> is ready. Add starter tasks or milestones now, or finish.
              </span>
            </div>

            <form onSubmit={handleQuickAddTask} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="input"
                aria-label="New project task title"
                placeholder="Add a task for this project..."
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm" disabled={!quickTaskTitle.trim()}>
                <Plus size={13} /> Task
              </button>
            </form>

            <form onSubmit={handleQuickAddMilestone} style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                className="input"
                aria-label="New project milestone title"
                placeholder="Add a milestone (optional)..."
                value={quickMilestoneTitle}
                onChange={(e) => setQuickMilestoneTitle(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm" disabled={!quickMilestoneTitle.trim()}>
                <Plus size={13} /> Milestone
              </button>
            </form>

            {addedItemsCount > 0 && (
              <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                {addedItemsCount} item{addedItemsCount === 1 ? '' : 's'} linked to {createdProject.title}.
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
              <button type="button" onClick={onClose} className="btn btn-primary btn-sm">
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label className="label" htmlFor="proj-name-input">Project Name *</label>
              <input
                id="proj-name-input"
                type="text"
                required
                autoFocus
                className="input"
                placeholder="e.g. Portfolio Redesign or Mobile Sync"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="label" htmlFor="proj-desc-input">Description (optional)</label>
              <textarea
                id="proj-desc-input"
                rows={2}
                className="input"
                placeholder="Short summary of what this project delivers..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="label" htmlFor="proj-deadline-input">Target Deadline (optional)</label>
              <input
                id="proj-deadline-input"
                type="date"
                className="input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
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

            {showMoreOptions && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="label">Status</label>
                    <select
                      className="input"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as CareerProject['status'])}
                    >
                      <option value="idea">Idea</option>
                      <option value="in-progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '6px' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={featured}
                        onChange={(e) => setFeatured(e.target.checked)}
                      />
                      Featured in Portfolio
                    </label>
                  </div>
                </div>

                <div>
                  <label className="label">Tags / Stack (comma separated)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. TypeScript, Design, Research"
                    value={techStackInput}
                    onChange={(e) => setTechStackInput(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="label">Repository URL</label>
                    <input
                      type="url"
                      className="input"
                      placeholder="https://github.com/..."
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="label">Live URL</label>
                    <input
                      type="url"
                      className="input"
                      placeholder="https://..."
                      value={liveUrl}
                      onChange={(e) => setLiveUrl(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" onClick={onClose} className="btn btn-secondary btn-sm">
                Cancel
              </button>
              <button type="submit" disabled={!title.trim()} className="btn btn-primary btn-sm">
                {project ? 'Save Project' : 'Create Project'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
