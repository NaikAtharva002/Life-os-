import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Plus,
  Search,
  ArrowUpDown,
  LayoutList,
  Kanban,
  CalendarDays,
  GanttChart,
  RotateCcw,
  Clock,
  AlertTriangle,
  Sparkles,
  FolderGit2,
  CheckCircle2,
  Trash2,
  CheckSquare,
  Inbox,
  Sun,
  CalendarRange,
  Layers,
  X,
  BarChart3,
} from 'lucide-react';
import useStore from '../store/useStore';
import TaskItem from '../components/TaskItem';
import TaskModal from '../components/TaskModal';
import QuickTaskBar from '../components/QuickTaskBar';
import TaskKanbanBoard from '../components/TaskKanbanBoard';
import TaskCalendarView from '../components/TaskCalendarView';
import TaskTimelineView from '../components/TaskTimelineView';
import TaskIntelligencePanel from '../components/TaskIntelligencePanel';
import SmartPrioritySection from '../components/SmartPrioritySection';
import TaskBreakdownModal from '../components/TaskBreakdownModal';
import TaskAnalyticsDashboard from '../components/TaskAnalyticsDashboard';
import ProjectModal from '../components/ProjectModal';
import { DomainPageLayout } from '../components/layout';
import { EmptyState, Skeleton } from '../components/ui';
import ContextualTipBanner from '../components/ContextualTipBanner';
import type { Task, Priority, TaskStatus } from '../types';
import { todayLocal } from '../lib/dates';
import {
  computeSmartPriority,
  loadPriorityWeights,
  type PriorityWeightsConfig,
  type SmartPriorityResult,
  type TaskIntelligenceContext,
} from '../services/taskIntelligenceService';

type TaskSectionTab = 'inbox' | 'today' | 'upcoming' | 'all' | 'projects' | 'completed' | 'analytics';
type TaskViewMode = 'list' | 'kanban' | 'calendar' | 'timeline';

const PRIORITY_ORDER: Record<Priority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export default function TasksPage() {
  const isLoaded = useStore((s) => s.isLoaded);
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const careerProjects = useStore((s) => s.careerProjects);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const timetableSlots = useStore((s) => s.timetableSlots);
  const eveningReviews = useStore((s) => s.eveningReviews);
  const obsidianNotes = useStore((s) => s.obsidianNotes);
  const settings = useStore((s) => s.settings);

  const deleteTask = useStore((s) => s.deleteTask);
  const reorderTasks = useStore((s) => s.reorderTasks);
  const bulkCompleteTasks = useStore((s) => s.bulkCompleteTasks);
  const bulkUpdateTasks = useStore((s) => s.bulkUpdateTasks);
  const bulkDeleteTasks = useStore((s) => s.bulkDeleteTasks);
  const addCareerProject = useStore((s) => s.addCareerProject);
  const updatePriorityWeights = useStore((s) => s.updatePriorityWeights);
  const setTaskPriorityOverride = useStore((s) => s.setTaskPriorityOverride);
  const setActiveView = useStore((s) => s.setActiveView);
  const addToast = useStore((s) => s.addToast);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const [viewMode, setViewMode] = useState<TaskViewMode>(() => {
    try {
      return (localStorage.getItem('lifeos_tasks_view_mode') as TaskViewMode) || 'list';
    } catch {
      return 'list';
    }
  });

  const handleSetViewMode = (mode: TaskViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('lifeos_tasks_view_mode', mode);
    } catch {}
  };

  const [activeTab, setActiveTab] = useState<TaskSectionTab>('today');
  const [showIntelligence, setShowIntelligence] = useState(false);
  const [explainState, setExplainState] = useState<{ task: Task; smart: SmartPriorityResult } | null>(null);
  const weights: PriorityWeightsConfig = settings.priorityWeights || loadPriorityWeights();

  // Persistent Filters across all 4 view modes
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [durationFilter, setDurationFilter] = useState<string>('all');
  const [recurringFilter, setRecurringFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'smart' | 'manual' | 'priority' | 'date' | 'duration' | 'title' | 'created'>('smart');

  // Bulk selection & drag state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  // Modal & Quick Project creation state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [breakdownTarget, setBreakdownTarget] = useState<Partial<Task> | null>(null);
  const [editingTask, setEditingTask] = useState<Task | undefined>(undefined);
  const [modalInitialValues, setModalInitialValues] = useState<{
    title?: string;
    priority?: Priority;
    status?: TaskStatus;
    dueDate?: string;
    category?: string;
    estimatedDuration?: number;
    careerProjectId?: string;
    goalId?: string;
  } | undefined>(undefined);
  const [newProjectTitle, setNewProjectTitle] = useState('');

  const todayStr = todayLocal(settings.dayStartHour);

  const handleWeightsChange = async (next: PriorityWeightsConfig) => {
    await updatePriorityWeights(next);
    addToast({
      type: 'success',
      title: 'Priority Weights Updated',
      message: 'Normalized to 100% and recalculated task priority scores.',
    });
  };

  const intelligenceCtx: TaskIntelligenceContext = useMemo(
    () => ({
      tasks,
      goals,
      careerProjects,
      academicSubjects,
      timetableSlots,
      eveningReviews,
      obsidianNotes,
    }),
    [tasks, goals, careerProjects, academicSubjects, timetableSlots, eveningReviews, obsidianNotes]
  );

  // Smart Priority Map across all active tasks
  const smartPriorityMap = useMemo(() => {
    const map = new Map<string, SmartPriorityResult>();
    for (const t of tasks) {
      map.set(t.id, computeSmartPriority(t, intelligenceCtx, todayStr, weights));
    }
    return map;
  }, [tasks, intelligenceCtx, todayStr, weights]);

  // Keyboard shortcuts scoped to Tasks view
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing =
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        (el as HTMLElement)?.isContentEditable;
      if (typing) return;

      if (e.key === '1') handleSetViewMode('list');
      else if (e.key === '2') handleSetViewMode('kanban');
      else if (e.key === '3') handleSetViewMode('calendar');
      else if (e.key === '4') handleSetViewMode('timeline');
      else if (e.key.toLowerCase() === 'i') setShowIntelligence((p) => !p);
      else if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && selectedIds.length > 0) {
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIds.length]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.category && set.add(t.category));
    return Array.from(set);
  }, [tasks]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.tags?.forEach((tg) => set.add(tg)));
    return Array.from(set);
  }, [tasks]);

  const stats = useMemo(() => {
    const active = tasks.filter((t) => !t.isArchived);
    return {
      inbox: active.filter((t) => !t.isCompleted && (!t.dueDate || t.status === 'backlog')).length,
      today: active.filter((t) => !t.isCompleted && (t.dueDate === todayStr || t.isOverdue || (t.dueDate && t.dueDate < todayStr))).length,
      upcoming: active.filter((t) => !t.isCompleted && t.dueDate && t.dueDate > todayStr).length,
      allActive: active.filter((t) => !t.isCompleted).length,
      projects: careerProjects.length,
      completed: active.filter((t) => t.isCompleted).length,
      overdue: active.filter((t) => !t.isCompleted && (t.isOverdue || (t.dueDate && t.dueDate < todayStr))).length,
    };
  }, [tasks, careerProjects.length, todayStr]);

  const isFiltered = useMemo(
    () =>
      searchQuery.trim() !== '' ||
      priorityFilter !== 'all' ||
      statusFilter !== 'all' ||
      categoryFilter !== 'all' ||
      projectFilter !== 'all' ||
      goalFilter !== 'all' ||
      tagFilter !== 'all' ||
      durationFilter !== 'all' ||
      recurringFilter !== 'all',
    [searchQuery, priorityFilter, statusFilter, categoryFilter, projectFilter, goalFilter, tagFilter, durationFilter, recurringFilter]
  );

  const clearAllFilters = () => {
    setSearchQuery('');
    setPriorityFilter('all');
    setStatusFilter('all');
    setCategoryFilter('all');
    setProjectFilter('all');
    setGoalFilter('all');
    setTagFilter('all');
    setDurationFilter('all');
    setRecurringFilter('all');
  };

  // Unified filtered tasks shared across List, Kanban, Calendar, and Timeline
  const filteredTasks = useMemo(() => {
    return tasks
      .filter((t) => {
        if (activeTab === 'inbox') {
          return !t.isCompleted && (!t.dueDate || t.status === 'backlog');
        }
        if (activeTab === 'today') {
          return !t.isCompleted && (t.dueDate === todayStr || t.isOverdue || (t.dueDate && t.dueDate < todayStr) || (!t.dueDate && t.status === 'in_progress'));
        }
        if (activeTab === 'upcoming') {
          return !t.isCompleted && t.dueDate && t.dueDate > todayStr;
        }
        if (activeTab === 'projects') {
          return Boolean(t.careerProjectId || t.goalId);
        }
        if (activeTab === 'completed') {
          return t.isCompleted;
        }
        return !t.isCompleted;
      })
      .filter((t) => {
        if (statusFilter !== 'archived' && t.isArchived) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (statusFilter !== 'all') {
          if (statusFilter === 'in_progress') {
            if (t.status !== 'in_progress' && t.status !== 'in-progress') return false;
          } else if (statusFilter === 'completed') {
            if (!t.isCompleted && t.status !== 'completed' && t.status !== 'done') return false;
          } else if (t.status !== statusFilter) {
            return false;
          }
        }
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (projectFilter !== 'all' && t.careerProjectId !== projectFilter) return false;
        if (goalFilter !== 'all' && t.goalId !== goalFilter) return false;
        if (tagFilter !== 'all' && (!t.tags || !t.tags.includes(tagFilter))) return false;
        if (durationFilter === 'quick_wins' && (!t.estimatedDuration || t.estimatedDuration > 25)) return false;
        if (durationFilter === 'deep_work' && (!t.estimatedDuration || t.estimatedDuration < 45)) return false;
        if (recurringFilter === 'recurring' && (!t.recurrence || t.recurrence === 'none')) return false;
        if (recurringFilter === 'one_time' && t.recurrence && t.recurrence !== 'none') return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const hit =
            t.title.toLowerCase().includes(q) ||
            t.description?.toLowerCase().includes(q) ||
            t.notes?.toLowerCase().includes(q) ||
            t.tags?.some((tg) => tg.toLowerCase().includes(q));
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'smart') {
          return (smartPriorityMap.get(b.id)?.score || 0) - (smartPriorityMap.get(a.id)?.score || 0);
        }
        if (sortBy === 'manual') {
          return (a.order ?? 99999) - (b.order ?? 99999);
        }
        if (sortBy === 'priority') {
          return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
        }
        if (sortBy === 'date') {
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (sortBy === 'duration') {
          return (b.estimatedDuration || 0) - (a.estimatedDuration || 0);
        }
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title);
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [
    tasks,
    activeTab,
    priorityFilter,
    statusFilter,
    categoryFilter,
    projectFilter,
    goalFilter,
    tagFilter,
    durationFilter,
    recurringFilter,
    searchQuery,
    sortBy,
    todayStr,
    smartPriorityMap,
  ]);

  const handleEdit = (t: Task) => {
    setEditingTask(t);
    setModalInitialValues(undefined);
    setIsModalOpen(true);
  };

  const handleOpenNew = (initial?: typeof modalInitialValues) => {
    setEditingTask(undefined);
    setModalInitialValues(initial);
    setIsModalOpen(true);
  };

  const handleDropReorder = async (targetTaskId: string) => {
    if (!draggedTaskId || draggedTaskId === targetTaskId) return;
    const ids = filteredTasks.map((t) => t.id);
    const fromIdx = ids.indexOf(draggedTaskId);
    const toIdx = ids.indexOf(targetTaskId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedTaskId);
    setDraggedTaskId(null);
    setSortBy('manual');
    await reorderTasks(ids);
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateQuickProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectTitle.trim()) return;
    await addCareerProject({
      title: newProjectTitle.trim(),
      description: 'Task execution project',
      techStack: [],
      status: 'in-progress',
      featured: false,
    });
    setNewProjectTitle('');
    addToast({ type: 'success', title: 'Project Created', message: 'Linked and ready for task assignment.' });
  };

  if (!isLoaded && tasks.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Skeleton height="64px" borderRadius="12px" />
        <Skeleton height="44px" borderRadius="10px" />
        <Skeleton height="280px" borderRadius="14px" />
      </div>
    );
  }

  return (
    <DomainPageLayout<TaskSectionTab>
      domain="life"
      title="Tasks & Projects"
      subtitle="Smart prioritization, multi-view execution, dependency tracking, and cross-module project alignment."
      badge={`${stats.allActive} open · ${stats.overdue} overdue`}
      actions={
        <>
          <div
            style={{
              display: 'inline-flex',
              background: 'var(--bg-subtle)',
              borderRadius: '8px',
              padding: '3px',
              border: '1px solid var(--border-default)',
            }}
          >
            {[
              { id: 'list' as const, label: 'List', icon: LayoutList },
              { id: 'kanban' as const, label: 'Kanban', icon: Kanban },
              { id: 'calendar' as const, label: 'Calendar', icon: CalendarDays },
              { id: 'timeline' as const, label: 'Timeline', icon: GanttChart },
            ].map((vm) => {
              const Icon = vm.icon;
              const active = viewMode === vm.id;
              return (
                <button
                  key={vm.id}
                  type="button"
                  onClick={() => handleSetViewMode(vm.id)}
                  className="btn btn-sm"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    border: 'none',
                    padding: '4px 10px',
                    fontSize: '12px',
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  <Icon size={13} /> {vm.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowIntelligence((p) => !p)}
            className={`btn btn-sm ${showIntelligence ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Sparkles size={13} /> Intelligence
          </button>

          <button
            type="button"
            onClick={() => setBreakdownTarget({})}
            className="btn btn-secondary btn-sm"
          >
            <Sparkles size={13} /> Break Down with AI
          </button>

          <button type="button" className="btn btn-primary btn-sm" onClick={() => handleOpenNew()}>
            <Plus size={14} /> New Task
          </button>
        </>
      }
      tabs={[
        { id: 'inbox', label: 'Inbox', icon: Inbox, badge: stats.inbox },
        { id: 'today', label: 'My Day', icon: Sun, badge: stats.today },
        { id: 'upcoming', label: 'Upcoming', icon: CalendarRange, badge: stats.upcoming },
        { id: 'all', label: 'All Tasks', icon: Layers, badge: stats.allActive },
        { id: 'projects', label: 'Projects', icon: FolderGit2, badge: stats.projects },
        { id: 'completed', label: 'Completed', icon: CheckCircle2, badge: stats.completed },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      ]}
      activeTab={activeTab}
      onTabChange={(t) => {
        setActiveTab(t);
        setSelectedIds([]);
      }}
    >
      {activeTab === 'analytics' ? (
        <TaskAnalyticsDashboard />
      ) : (
        <>
      <ContextualTipBanner
        tipId="tasks_intro"
        title="Unified Task Execution"
        description="Switch seamlessly between List, Kanban, Calendar, and Timeline without losing filters. Drag rows to reprioritize or open Intelligence for Smart Scheduling & Risk Analysis."
        actionText="New Task"
        onAction={() => handleOpenNew()}
      />

      <QuickTaskBar onExpandDetails={(vals) => handleOpenNew(vals)} />

      <SmartPrioritySection
        ctx={intelligenceCtx}
        todayStr={todayStr}
        weights={weights}
        activePriorityFilter={priorityFilter}
        onSelectPriorityFilter={(p) => setPriorityFilter(p)}
        onExplainTask={(task, smart) => setExplainState({ task, smart })}
      />

      {showIntelligence && (
        <TaskIntelligencePanel
          weights={weights}
          onChangeWeights={handleWeightsChange}
          smartPriorityMap={smartPriorityMap}
        />
      )}

      {/* Persistent Filter, Search & Sort Toolbar (applies across all 4 view modes) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 12px',
          background: 'var(--bg-subtle)',
          borderRadius: '10px',
          border: '1px solid var(--border-default)',
          fontSize: '11.5px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: 1 }}>
          <div style={{ position: 'relative' }}>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search tasks... (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="input"
              style={{ padding: '4px 8px 4px 26px', fontSize: '12px', width: '180px', height: '28px' }}
            />
            <Search size={12} style={{ position: 'absolute', left: '8px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="input"
            style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
          >
            <option value="all">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="input"
            style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
          >
            <option value="all">All Statuses</option>
            <option value="backlog">Backlog</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </select>

          {categories.length > 0 && (
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="input"
              style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}

          {careerProjects.length > 0 && (
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              aria-label="Filter by project"
              className="input"
              style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px', maxWidth: '170px' }}
            >
              <option value="all">All Projects</option>
              {careerProjects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          )}

          {goals.length > 0 && (
            <select
              value={goalFilter}
              onChange={(e) => setGoalFilter(e.target.value)}
              aria-label="Filter by goal"
              className="input"
              style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px', maxWidth: '170px' }}
            >
              <option value="all">All Goals</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>{g.title}</option>
              ))}
            </select>
          )}

          {allTags.length > 0 && (
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              aria-label="Filter by tag"
              className="input"
              style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
            >
              <option value="all">All Tags</option>
              {allTags.map((tg) => (
                <option key={tg} value={tg}>#{tg}</option>
              ))}
            </select>
          )}

          <select
            value={durationFilter}
            onChange={(e) => setDurationFilter(e.target.value)}
            aria-label="Filter by duration"
            className="input"
            style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
          >
            <option value="all">Any Effort</option>
            <option value="quick_wins">Quick Wins (≤25m)</option>
            <option value="deep_work">Deep Work (≥45m)</option>
          </select>

          <select
            value={recurringFilter}
            onChange={(e) => setRecurringFilter(e.target.value)}
            aria-label="Filter by recurrence"
            className="input"
            style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
          >
            <option value="all">All Cadences</option>
            <option value="recurring">Recurring</option>
            <option value="one_time">One-Time</option>
          </select>

          {isFiltered && (
            <button type="button" onClick={clearAllFilters} className="btn btn-ghost btn-sm">
              <RotateCcw size={11} /> Clear
            </button>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <ArrowUpDown size={12} color="var(--text-muted)" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="Sort tasks"
            className="input"
            style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
          >
            <option value="smart">Smart Priority</option>
            <option value="manual">Manual Order</option>
            <option value="priority">Priority Level</option>
            <option value="date">Due Date</option>
            <option value="duration">Estimated Time</option>
            <option value="title">Title (A–Z)</option>
            <option value="created">Created</option>
          </select>
        </div>
      </div>

      {/* Bulk Operations Bar */}
      {selectedIds.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '10px',
            background: 'var(--accent-subtle)',
            border: '1px solid var(--accent-border)',
          }}
        >
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
            {selectedIds.length} task{selectedIds.length > 1 ? 's' : ''} selected
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={async () => {
                await bulkCompleteTasks(selectedIds);
                setSelectedIds([]);
              }}
              className="btn btn-primary btn-sm"
            >
              <CheckSquare size={12} /> Complete
            </button>
            <button
              type="button"
              onClick={async () => {
                await bulkUpdateTasks(selectedIds, { dueDate: todayStr, isOverdue: false });
                setSelectedIds([]);
              }}
              className="btn btn-secondary btn-sm"
            >
              <Clock size={12} /> Move to Today
            </button>
            <select
              defaultValue=""
              onChange={async (e) => {
                const p = e.target.value as Priority;
                if (!p) return;
                await bulkUpdateTasks(selectedIds, {
                  priority: p,
                  isPriorityOverridden: true,
                  priorityOverride: p,
                });
                setSelectedIds([]);
              }}
              aria-label="Bulk set priority"
              className="input"
              style={{ width: 'auto', padding: '3px 8px', fontSize: '11.5px', height: '28px' }}
            >
              <option value="" disabled>Set Priority...</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <button
              type="button"
              onClick={async () => {
                if (window.confirm(`Delete ${selectedIds.length} selected task(s)?`)) {
                  await bulkDeleteTasks(selectedIds);
                  setSelectedIds([]);
                }
              }}
              className="btn btn-danger btn-sm"
            >
              <Trash2 size={12} /> Delete
            </button>
            <button type="button" onClick={() => setSelectedIds([])} className="btn btn-ghost btn-sm">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Projects Summary View when Projects tab is active */}
      {activeTab === 'projects' && viewMode === 'list' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <form onSubmit={handleCreateQuickProject} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', flex: '1 1 260px' }}>
              <input
                type="text"
                className="input"
                value={newProjectTitle}
                onChange={(e) => setNewProjectTitle(e.target.value)}
                placeholder="Quick add project by name..."
                style={{ flex: '1 1 200px' }}
              />
              <button type="submit" className="btn btn-secondary btn-sm" disabled={!newProjectTitle.trim()}>
                <Plus size={13} /> Quick Add
              </button>
            </form>
            <button type="button" onClick={() => setShowProjectModal(true)} className="btn btn-primary btn-sm">
              <Plus size={13} /> New Project
            </button>
          </div>

          <ProjectModal
            isOpen={showProjectModal}
            onClose={() => setShowProjectModal(false)}
          />

          {careerProjects.length === 0 ? (
            <EmptyState
              illustration="goals"
              badge="Projects"
              title="No projects configured yet."
              description="Create a project to group tasks, track completion percentage automatically, and manage deadlines."
            />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '12px' }}>
              {careerProjects.map((proj) => {
                const projTasks = tasks.filter((t) => !t.isArchived && t.careerProjectId === proj.id);
                const doneCount = projTasks.filter((t) => t.isCompleted).length;
                const pct = projTasks.length > 0 ? Math.round((doneCount / projTasks.length) * 100) : 0;

                return (
                  <div key={proj.id} className="card card-sm" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => setProjectFilter(projectFilter === proj.id ? 'all' : proj.id)}
                        style={{ backgroundColor: 'transparent', border: 'none', padding: 0, cursor: 'pointer', fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)', textAlign: 'left' }}
                      >
                        {proj.title}
                      </button>
                      <span className="badge badge-silver font-tabular">{doneCount}/{projTasks.length} tasks</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', color: 'var(--text-muted)', gap: '6px', flexWrap: 'wrap' }}>
                      <span className="font-tabular">
                        {pct}% complete · {proj.status}
                        {proj.deadline ? ` · Due ${proj.deadline}` : ''}
                        {(proj.milestones?.length || 0) > 0 ? ` · ${proj.milestones!.length} milestones` : ''}
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          onClick={() => handleOpenNew({ careerProjectId: proj.id, category: 'Projects' })}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '11px', padding: '2px 8px' }}
                        >
                          <Plus size={11} /> Add Task
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveView('career')}
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: '11px', padding: '2px 6px' }}
                        >
                          Open
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <section aria-label="Task view workspace" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* VIEW MODE 1: LIST */}
      {viewMode === 'list' && (
        filteredTasks.length === 0 ? (
          <div className="card" style={{ padding: '32px 20px' }}>
            <EmptyState
              illustration="tasks"
              badge={isFiltered ? 'Filtered' : activeTab === 'today' ? 'Clear Slate' : 'Empty View'}
              title={isFiltered ? 'No matching tasks found' : 'No tasks in this view'}
              description={
                isFiltered
                  ? 'Adjust or clear your active filters to see matching tasks.'
                  : 'Create a task above or switch tabs to review other horizons.'
              }
              action={
                isFiltered ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={clearAllFilters}>
                    Clear Filters
                  </button>
                ) : (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleOpenNew()}>
                    <Plus size={14} /> Create Task
                  </button>
                )
              }
            />
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11.5px', color: 'var(--text-muted)', padding: '0 4px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={filteredTasks.length > 0 && filteredTasks.every((t) => selectedIds.includes(t.id))}
                  onChange={(e) =>
                    setSelectedIds(e.target.checked ? filteredTasks.map((t) => t.id) : [])
                  }
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span>Select all ({filteredTasks.length})</span>
              </label>
              <span>Drag handle to manually reprioritize · Shortcuts: 1–4 views, / search, I intelligence</span>
            </div>

            {filteredTasks.map((t) => (
              <TaskItem
                key={t.id}
                task={t}
                smartPriority={smartPriorityMap.get(t.id)}
                selected={selectedIds.includes(t.id)}
                onToggleSelect={toggleSelectId}
                onBreakDownWithAI={(task) => setBreakdownTarget(task)}
                draggable
                onDragStart={(id) => setDraggedTaskId(id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDropReorder}
                onEdit={() => handleEdit(t)}
                onDelete={() => deleteTask(t.id)}
              />
            ))}
          </div>
        )
      )}

      {/* VIEW MODE 2: KANBAN (respects filteredTasks & pre-populates column status on +) */}
      {viewMode === 'kanban' && (
        <TaskKanbanBoard
          tasks={filteredTasks}
          smartPriorityMap={smartPriorityMap}
          onEditTask={handleEdit}
          onAddTaskToStatus={(colStatus) => handleOpenNew({ status: colStatus })}
        />
      )}

      {/* VIEW MODE 3: CALENDAR (respects filteredTasks) */}
      {viewMode === 'calendar' && (
        <TaskCalendarView
          tasks={filteredTasks}
          onEditTask={handleEdit}
          onAddTaskForDate={(dateStr) => handleOpenNew({ dueDate: dateStr })}
        />
      )}

      {/* VIEW MODE 4: TIMELINE (respects filteredTasks) */}
      {viewMode === 'timeline' && (
        <TaskTimelineView
          tasks={filteredTasks}
          onEditTask={handleEdit}
          onAddTaskForDate={(dateStr) => handleOpenNew({ dueDate: dateStr })}
        />
      )}
      </section>
        </>
      )}

      {isModalOpen && (
        <TaskModal
          isOpen={isModalOpen}
          task={editingTask}
          initialValues={modalInitialValues}
          onClose={() => {
            setIsModalOpen(false);
            setEditingTask(undefined);
            setModalInitialValues(undefined);
          }}
        />
      )}

      {breakdownTarget !== null && (
        <TaskBreakdownModal
          isOpen={true}
          initialTask={breakdownTarget}
          onClose={() => setBreakdownTarget(null)}
        />
      )}

      {explainState && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Explain Smart Priority"
          onClick={() => setExplainState(null)}
        >
          <div className="modal" style={{ maxWidth: '560px' }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={16} color="var(--accent-primary)" />
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Explain Priority — {explainState.task.title}
                </h3>
              </div>
              <button type="button" onClick={() => setExplainState(null)} className="btn btn-ghost btn-icon" aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <span className="badge badge-brick font-tabular">
                  Calculated Score: {explainState.smart.score}/100 ({explainState.smart.recommendedPriority.toUpperCase()})
                </span>
                <span className="badge badge-silver">
                  {explainState.task.isPriorityOverridden
                    ? `Manual Override: ${explainState.task.priority}`
                    : `Assigned Priority: ${explainState.task.priority}`}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {explainState.smart.explanation}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {explainState.smart.factors.map((f) => (
                  <div
                    key={f.key}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600 }}>
                      <span>{f.label} ({f.weightPct}% weight)</span>
                      <span className="font-tabular" style={{ color: 'var(--accent-light)' }}>
                        {f.rawScore}/100 (+{f.weightedPoints} pts)
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {f.reason}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
              {explainState.task.isPriorityOverridden ? (
                <button
                  type="button"
                  onClick={async () => {
                    await setTaskPriorityOverride(explainState.task.id, null);
                    setExplainState(null);
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Clear Manual Override (Use AI)
                </button>
              ) : (
                <div />
              )}
              <button type="button" onClick={() => setExplainState(null)} className="btn btn-primary btn-sm">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </DomainPageLayout>
  );
}
