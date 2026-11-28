import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  AlertTriangle,
  CalendarClock,
  Sliders,
  BarChart2,
  Lightbulb,
  Play,
  Plus,
  RotateCcw,
  Check,
} from 'lucide-react';
import useStore from '../store/useStore';
import { todayLocal } from '../lib/dates';
import {
  DEFAULT_PRIORITY_WEIGHTS,
  analyzeOverdueTasks,
  analyzeWorkload,
  detectDeadlineRisks,
  generateSmartScheduleSlots,
  generateTaskRecommendations,
  normalizeWeightsTo100,
  type PriorityWeightsConfig,
  type SmartPriorityResult,
  type TaskIntelligenceContext,
} from '../services/taskIntelligenceService';
import { SegmentedTabs } from './layout';

interface TaskIntelligencePanelProps {
  weights: PriorityWeightsConfig;
  onChangeWeights: (next: PriorityWeightsConfig) => void;
  smartPriorityMap: Map<string, SmartPriorityResult>;
}

type IntelTab = 'briefing' | 'risks' | 'schedule' | 'workload' | 'weights';

const WEIGHT_LABELS: Array<{ key: keyof PriorityWeightsConfig; label: string }> = [
  { key: 'deadlineProximity', label: 'Deadline Proximity' },
  { key: 'importance', label: 'Task Importance' },
  { key: 'urgency', label: 'Task Urgency' },
  { key: 'estimatedTime', label: 'Estimated Time' },
  { key: 'projectImportance', label: 'Project Importance' },
  { key: 'dependencies', label: 'Dependencies' },
  { key: 'overdueDuration', label: 'Overdue Duration' },
  { key: 'userPriority', label: 'User-Defined Priority' },
];

export default function TaskIntelligencePanel({
  weights,
  onChangeWeights,
  smartPriorityMap,
}: TaskIntelligencePanelProps) {
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const careerProjects = useStore((s) => s.careerProjects);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const timetableSlots = useStore((s) => s.timetableSlots);
  const eveningReviews = useStore((s) => s.eveningReviews);
  const obsidianNotes = useStore((s) => s.obsidianNotes);
  const settings = useStore((s) => s.settings);

  const addTask = useStore((s) => s.addTask);
  const updateTask = useStore((s) => s.updateTask);
  const bulkUpdateTasks = useStore((s) => s.bulkUpdateTasks);
  const startTaskFocusSession = useStore((s) => s.startTaskFocusSession);
  const addToast = useStore((s) => s.addToast);

  const [tab, setTab] = useState<IntelTab>('briefing');
  const [draftWeights, setDraftWeights] = useState<PriorityWeightsConfig>(weights);
  const todayStr = todayLocal(settings.dayStartHour);

  const ctx: TaskIntelligenceContext = useMemo(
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

  const risks = useMemo(() => detectDeadlineRisks(tasks, todayStr), [tasks, todayStr]);
  const overdueAnalysis = useMemo(() => analyzeOverdueTasks(tasks, todayStr), [tasks, todayStr]);
  const workloadDays = useMemo(
    () => analyzeWorkload(tasks, timetableSlots, todayStr),
    [tasks, timetableSlots, todayStr]
  );
  const scheduleSlots = useMemo(
    () => generateSmartScheduleSlots(ctx, todayStr, weights),
    [ctx, todayStr, weights]
  );
  const recommendations = useMemo(
    () => generateTaskRecommendations(ctx, todayStr),
    [ctx, todayStr]
  );

  const topPriorityTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.isCompleted && !t.isArchived)
        .map((t) => ({ task: t, smart: smartPriorityMap.get(t.id) }))
        .filter((x) => Boolean(x.smart))
        .sort((a, b) => (b.smart?.score || 0) - (a.smart?.score || 0))
        .slice(0, 4),
    [tasks, smartPriorityMap]
  );

  const todayLoadMinutes = tasks
    .filter((t) => !t.isCompleted && !t.isArchived && t.dueDate === todayStr)
    .reduce((sum, t) => sum + (t.estimatedDuration || 30), 0);

  const draftSum = Object.values(draftWeights).reduce((a, b) => a + b, 0);

  const handleRescheduleAllOverdue = async () => {
    const overdueIds = tasks
      .filter((t) => !t.isCompleted && !t.isArchived && (t.isOverdue || (t.dueDate && t.dueDate < todayStr)))
      .map((t) => t.id);
    if (overdueIds.length === 0) return;
    await bulkUpdateTasks(overdueIds, {
      dueDate: todayStr,
      isOverdue: false,
      rescheduled: true,
      rescheduledTo: todayStr,
    });
    addToast({
      type: 'success',
      title: 'Overdue Tasks Triaged',
      message: `Moved ${overdueIds.length} overdue task(s) to Today.`,
    });
  };

  return (
    <section
      className="card"
      aria-label="Task Intelligence Center"
      style={{
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '14px',
        borderColor: 'var(--accent-border)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sparkles size={15} color="var(--accent-primary)" />
          <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Task Intelligence &amp; Scoring Weights
          </span>
          <span className="badge badge-silver font-tabular" style={{ fontSize: '10.5px' }}>
            Live OS Data{settings.geminiApiKey ? ' · Gemini Connected' : ''}
          </span>
        </div>

        <SegmentedTabs<IntelTab>
          items={[
            { id: 'briefing', label: 'Daily Briefing', icon: Sparkles },
            { id: 'risks', label: 'Risks & Overdue', icon: AlertTriangle, badge: risks.length },
            { id: 'schedule', label: 'Smart Schedule', icon: CalendarClock, badge: scheduleSlots.length },
            { id: 'workload', label: 'Workload', icon: BarChart2 },
            { id: 'weights', label: '8-Factor Weights', icon: Sliders },
          ]}
          activeId={tab}
          onChange={setTab}
          ariaLabel="Task intelligence sections"
        />
      </div>

      {tab === 'briefing' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
          <div className="card card-sm" style={{ background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span className="section-eyebrow">Daily Task Briefing</span>
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Today has <strong style={{ color: 'var(--text-primary)' }}>{Math.round((todayLoadMinutes / 60) * 10) / 10}h</strong> estimated work queued,{' '}
              <strong style={{ color: overdueAnalysis.count > 0 ? 'var(--status-danger)' : 'var(--text-primary)' }}>
                {overdueAnalysis.count} overdue
              </strong>{' '}
              item(s), and <strong style={{ color: 'var(--text-primary)' }}>{risks.length} active risk(s)</strong>.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {topPriorityTasks.map(({ task, smart }) => (
                <div
                  key={task.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '6px 8px',
                    borderRadius: '6px',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-default)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {task.title}
                    </div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                      Score {smart?.score} ({smart?.recommendedPriority}) · {smart?.explanation}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => startTaskFocusSession(task.id)}
                    className="btn btn-ghost btn-icon"
                    title="Focus on task"
                  >
                    <Play size={11} color="var(--accent-primary)" fill="currentColor" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card card-sm" style={{ background: 'var(--bg-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span className="section-eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Lightbulb size={12} /> Cross-Module Recommendations ({recommendations.length})
            </span>
            {recommendations.length === 0 ? (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                No pending cross-module gaps detected.
              </div>
            ) : (
              recommendations.map((rec) => (
                <div
                  key={rec.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '6px',
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-default)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>{rec.title}</div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{rec.rationale}</div>
                  </div>
                  {rec.actionType === 'focus_task' && rec.taskId ? (
                    <button
                      type="button"
                      onClick={() => startTaskFocusSession(rec.taskId!)}
                      className="btn btn-primary btn-sm"
                      style={{ flexShrink: 0 }}
                    >
                      <Play size={11} fill="currentColor" /> Focus
                    </button>
                  ) : rec.suggestedTask ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await addTask({
                          ...rec.suggestedTask!,
                          status: 'todo',
                          subtasks: [],
                          isCompleted: false,
                          isOverdue: false,
                        });
                        addToast({ type: 'success', title: 'Recommended Task Added', message: rec.suggestedTask!.title });
                      }}
                      className="btn btn-secondary btn-sm"
                      style={{ flexShrink: 0 }}
                    >
                      <Plus size={11} /> Create
                    </button>
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'risks' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '8px 10px', borderRadius: '8px', background: 'var(--bg-subtle)' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              <strong>Overdue Analysis:</strong> {overdueAnalysis.count} overdue ({overdueAnalysis.totalEstimatedMinutes}m est. · avg {overdueAnalysis.avgDaysOverdue}d late · {overdueAnalysis.blockedCount} blocked)
            </div>
            {overdueAnalysis.count > 0 && (
              <button type="button" onClick={handleRescheduleAllOverdue} className="btn btn-secondary btn-sm">
                Reschedule All Overdue to Today
              </button>
            )}
          </div>
          {risks.length === 0 ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              Zero deadline, dependency-inversion, or overload risks detected.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '8px' }}>
              {risks.slice(0, 8).map((r) => (
                <div
                  key={r.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: '8px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-default)',
                    borderLeft: `3px solid ${r.severity === 'critical' ? 'var(--status-danger)' : 'var(--status-warning)'}`,
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>{r.taskTitle}</div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>{r.reason}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'schedule' && (
        scheduleSlots.length === 0 ? (
          <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
            All open tasks are already scheduled cleanly.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {scheduleSlots.map((slot) => (
              <div
                key={slot.taskId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-default)',
                }}
              >
                <div>
                  <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>{slot.taskTitle}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Suggested: <strong className="font-tabular">{slot.suggestedDate} @ {slot.suggestedTime}</strong> ({slot.estimatedDuration}m) — {slot.reason}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await updateTask(slot.taskId, {
                      dueDate: slot.suggestedDate,
                      dueTime: slot.suggestedTime,
                      isOverdue: false,
                    });
                    addToast({
                      type: 'success',
                      title: 'Smart Schedule Applied',
                      message: `${slot.taskTitle} → ${slot.suggestedDate} ${slot.suggestedTime}`,
                    });
                  }}
                  className="btn btn-primary btn-sm"
                >
                  <Check size={12} /> Apply Slot
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'workload' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
          {workloadDays.map((d) => (
            <div
              key={d.date}
              style={{
                padding: '10px',
                borderRadius: '8px',
                background: 'var(--bg-subtle)',
                border: `1px solid ${d.overloaded ? 'var(--status-danger)' : 'var(--border-default)'}`,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', fontWeight: 700 }}>
                <span>{d.label}</span>
                <span className="font-tabular" style={{ color: d.overloaded ? 'var(--status-danger)' : 'var(--text-secondary)' }}>
                  {d.capacityPct}%
                </span>
              </div>
              <div className="progress-track" style={{ margin: '6px 0' }}>
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.min(100, d.capacityPct)}%`,
                    background: d.overloaded ? 'var(--status-danger)' : 'var(--accent-primary)',
                  }}
                />
              </div>
              <div className="font-tabular" style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                {d.taskCount} tasks ({d.taskMinutes}m) · {d.classMinutes}m classes
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'weights' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Configure scoring distribution (normalized to 100% upon save).
            </span>
            <span className={`badge font-tabular ${draftSum === 100 ? 'badge-success' : 'badge-warning'}`}>
              Draft Total: {draftSum}%
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
            {WEIGHT_LABELS.map((w) => (
              <label
                key={w.key}
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-default)',
                  fontSize: '12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 600 }}>{w.label}</span>
                  <span className="font-tabular" style={{ color: 'var(--accent-light)', fontWeight: 700 }}>
                    {draftWeights[w.key]}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={draftWeights[w.key]}
                  onChange={(e) =>
                    setDraftWeights((prev) => ({ ...prev, [w.key]: Number(e.target.value) }))
                  }
                  style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                />
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                setDraftWeights(DEFAULT_PRIORITY_WEIGHTS);
                onChangeWeights(DEFAULT_PRIORITY_WEIGHTS);
              }}
              className="btn btn-ghost btn-sm"
            >
              <RotateCcw size={12} /> Reset Defaults (100%)
            </button>
            <button
              type="button"
              onClick={() => {
                const normalized = normalizeWeightsTo100(draftWeights);
                setDraftWeights(normalized);
                onChangeWeights(normalized);
              }}
              className="btn btn-primary btn-sm"
            >
              <Check size={12} /> Normalize to 100% &amp; Recalculate
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
