import React, { useState } from 'react';
import { Plus, Clock, Calendar, Play, Sparkles, FolderGit2 } from 'lucide-react';
import type { Task, Priority, TaskStatus } from '../types';
import type { SmartPriorityResult } from '../services/taskIntelligenceService';
import useStore from '../store/useStore';
import { todayLocal } from '../lib/dates';

interface TaskKanbanBoardProps {
  tasks: Task[];
  smartPriorityMap?: Map<string, SmartPriorityResult>;
  onEditTask: (task: Task) => void;
  onAddTaskToStatus: (status: TaskStatus) => void;
}

const KANBAN_COLUMNS: { id: TaskStatus; label: string; color: string }[] = [
  { id: 'backlog', label: 'Backlog', color: 'var(--text-muted)' },
  { id: 'todo', label: 'To Do', color: 'var(--text-secondary)' },
  { id: 'in_progress', label: 'In Progress', color: 'var(--accent-primary)' },
  { id: 'completed', label: 'Completed', color: 'var(--status-success)' },
];

const PRIORITY_COLORS: Record<Priority, string> = {
  critical: 'var(--status-danger)',
  high: 'var(--status-warning)',
  medium: 'var(--accent-primary)',
  low: 'var(--text-muted)',
};

export default function TaskKanbanBoard({
  tasks,
  smartPriorityMap,
  onEditTask,
  onAddTaskToStatus,
}: TaskKanbanBoardProps) {
  const setTaskStatus = useStore((s) => s.setTaskStatus);
  const startTaskFocusSession = useStore((s) => s.startTaskFocusSession);
  const careerProjects = useStore((s) => s.careerProjects);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);

  const todayStr = todayLocal();
  const projectMap = new Map(careerProjects.map((p) => [p.id, p]));

  const getTasksForColumn = (colId: TaskStatus) =>
    tasks.filter((t) => {
      if (t.isArchived) return false;
      if (colId === 'completed') return t.isCompleted || t.status === 'completed' || t.status === 'done';
      if (colId === 'in_progress') return !t.isCompleted && (t.status === 'in_progress' || t.status === 'in-progress');
      if (colId === 'backlog') return !t.isCompleted && t.status === 'backlog';
      return !t.isCompleted && (t.status === 'todo' || !t.status);
    });

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
        gap: '14px',
        alignItems: 'start',
      }}
    >
      {KANBAN_COLUMNS.map((col) => {
        const colTasks = getTasksForColumn(col.id);
        const isDropTarget = dragOverCol === col.id;

        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCol(col.id);
            }}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={(e) => {
              e.preventDefault();
              if (draggedTaskId) {
                setTaskStatus(draggedTaskId, col.id);
              }
              setDraggedTaskId(null);
              setDragOverCol(null);
            }}
            style={{
              background: isDropTarget ? 'var(--accent-subtle)' : 'var(--bg-subtle)',
              borderRadius: '12px',
              border: isDropTarget ? '1px solid var(--accent-primary)' : '1px solid var(--border-default)',
              padding: '12px',
              minHeight: '420px',
              display: 'flex',
              flexDirection: 'column',
              transition: 'border-color 0.12s ease, background 0.12s ease',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px',
                paddingBottom: '8px',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: col.color }} />
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {col.label}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span className="badge badge-silver font-tabular">{colTasks.length}</span>
                <button
                  type="button"
                  onClick={() => onAddTaskToStatus(col.id)}
                  className="btn btn-ghost btn-icon"
                  title={`Add task to ${col.label}`}
                  aria-label={`Add task to ${col.label}`}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
              {colTasks.map((t) => {
                const completedSubs = t.subtasks?.filter((s) => s.isCompleted).length || 0;
                const totalSubs = t.subtasks?.length || 0;
                const isOverdue = t.isOverdue && !t.isCompleted;
                const smart = smartPriorityMap?.get(t.id);
                const project = t.careerProjectId ? projectMap.get(t.careerProjectId) : undefined;

                return (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={() => setDraggedTaskId(t.id)}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverCol(null);
                    }}
                    onClick={() => onEditTask(t)}
                    style={{
                      background: 'var(--bg-card)',
                      borderRadius: '8px',
                      border: '1px solid var(--border-default)',
                      borderLeft: `3px solid ${PRIORITY_COLORS[t.priority] || 'var(--accent-primary)'}`,
                      padding: '10px 12px',
                      cursor: 'grab',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '6px' }}>
                      <div
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 600,
                          color: t.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)',
                          textDecoration: t.isCompleted ? 'line-through' : 'none',
                          lineHeight: 1.35,
                        }}
                      >
                        {t.title}
                      </div>
                      {!t.isCompleted && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startTaskFocusSession(t.id);
                          }}
                          className="btn btn-ghost btn-icon"
                          title="Start focus timer"
                        >
                          <Play size={11} color="var(--accent-primary)" fill="currentColor" />
                        </button>
                      )}
                    </div>

                    {(project || smart) && (
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                        {smart && !t.isCompleted && (
                          <span className="badge badge-brick font-tabular" style={{ fontSize: '10px', padding: '1px 5px' }}>
                            <Sparkles size={9} /> {smart.score}
                          </span>
                        )}
                        {project && (
                          <span className="badge badge-silver" style={{ fontSize: '10px', padding: '1px 5px' }}>
                            <FolderGit2 size={9} /> {project.title.slice(0, 14)}
                          </span>
                        )}
                      </div>
                    )}

                    {totalSubs > 0 && (
                      <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '6px' }} className="font-tabular">
                        {completedSubs}/{totalSubs} subtasks
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: '8px',
                        fontSize: '10.5px',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {t.dueDate && (
                          <span
                            className="font-tabular"
                            style={{
                              color: isOverdue ? 'var(--status-danger)' : 'var(--text-muted)',
                              fontWeight: isOverdue ? 600 : 400,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                            }}
                          >
                            <Calendar size={10} />
                            {t.dueDate === todayStr ? 'Today' : t.dueDate}
                          </span>
                        )}
                        {t.estimatedDuration && (
                          <span className="font-tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                            <Clock size={10} /> {t.estimatedDuration}m
                          </span>
                        )}
                      </div>

                      <select
                        value={col.id}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          e.stopPropagation();
                          setTaskStatus(t.id, e.target.value as TaskStatus);
                        }}
                        aria-label={`Move ${t.title}`}
                        style={{
                          fontSize: '10px',
                          background: 'var(--bg-subtle)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--border-default)',
                          borderRadius: '4px',
                          padding: '1px 4px',
                        }}
                      >
                        <option value="backlog">Backlog</option>
                        <option value="todo">To Do</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Done</option>
                      </select>
                    </div>
                  </div>
                );
              })}

              {colTasks.length === 0 && (
                <div
                  style={{
                    padding: '24px 12px',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '11.5px',
                    border: '1px dashed var(--border-default)',
                    borderRadius: '8px',
                    margin: 'auto 0',
                  }}
                >
                  Drop tasks here or click +
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
