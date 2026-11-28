import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  DailyPlanBlock,
  DailyPlanStructured,
  GoalDecompositionStructured,
  HabitAnalysisStructured,
  NoteIntelligenceStructured,
  RitActionProposal,
  ScheduleAnalysisStructured,
  StructuredAgentPlan,
  WeeklyReviewStructured,
} from '../../types';
import { makeProposal } from '../../lib/ritEngine';

interface StructuredPlanRendererProps {
  plan: StructuredAgentPlan;
  onExecuteProposal: (proposal: RitActionProposal, confirmed?: boolean) => Promise<void>;
  onRegeneratePlan?: () => void;
}

export default function StructuredPlanRenderer({
  plan,
  onExecuteProposal,
  onRegeneratePlan,
}: StructuredPlanRendererProps) {
  switch (plan.type) {
    case 'daily_plan':
      return (
        <DailyPlanCard
          plan={plan}
          onExecuteProposal={onExecuteProposal}
          onRegeneratePlan={onRegeneratePlan}
        />
      );
    case 'schedule_analysis':
      return <ScheduleAnalysisCard plan={plan} onExecuteProposal={onExecuteProposal} />;
    case 'goal_decomposition':
    case 'project_plan':
      return <GoalOrProjectCard plan={plan} onExecuteProposal={onExecuteProposal} />;
    case 'habit_analysis':
      return <HabitAnalysisCard plan={plan} onExecuteProposal={onExecuteProposal} />;
    case 'weekly_review':
      return <WeeklyReviewCard plan={plan} onExecuteProposal={onExecuteProposal} />;
    case 'note_intelligence':
      return <NoteIntelligenceCard plan={plan} onExecuteProposal={onExecuteProposal} />;
  }
}

function DailyPlanCard({
  plan,
  onExecuteProposal,
  onRegeneratePlan,
}: {
  plan: DailyPlanStructured;
  onExecuteProposal: (proposal: RitActionProposal, confirmed?: boolean) => Promise<void>;
  onRegeneratePlan?: () => void;
}) {
  const [blocks, setBlocks] = useState<DailyPlanBlock[]>(plan.suggestedBlocks);
  const [postponeIds, setPostponeIds] = useState<Set<string>>(new Set());
  const [applied, setApplied] = useState(false);

  const toggleBlock = (id: string) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, selected: !b.selected } : b)));
  };

  const updateBlockField = (id: string, field: 'title' | 'startTime', value: string) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, [field]: value } : b)));
  };

  const togglePostpone = (taskId: string) => {
    setPostponeIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleApply = async () => {
    const selectedTaskBlocks = blocks.filter(
      (b) => b.selected !== false && b.kind === 'suggested' && b.sourceDomain === 'task'
    );
    const tomorrow = (() => {
      const [y, m, d] = plan.date.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, (d || 1) + 1);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    })();
    const proposal = makeProposal(
      'apply_daily_plan',
      `Apply ${selectedTaskBlocks.length} daily time block(s)`,
      'Applies selected task schedule to your day without altering fixed commitments.',
      {
        blocks,
        postponeTaskIds: Array.from(postponeIds),
        postponeTargetDate: tomorrow,
      },
      { previewItems: selectedTaskBlocks.map((b) => `${b.startTime}: ${b.title}`) }
    );
    await onExecuteProposal(proposal, true);
    setApplied(true);
  };

  return (
    <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Calendar size={14} color="var(--accent-primary)" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Daily Rhythm Plan · {plan.date}
          </span>
        </div>
        <div className="font-tabular" style={{ display: 'flex', gap: '8px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
          <span>Capacity: {Math.round((plan.availableMinutes / 60) * 10) / 10}h</span>
          <span>Planned: {Math.round((plan.plannedMinutes / 60) * 10) / 10}h</span>
        </div>
      </div>

      {plan.conflicts.length > 0 && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid var(--status-danger)',
            fontSize: '12px',
            color: 'var(--text-primary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'var(--status-danger)' }}>
            <AlertTriangle size={13} /> Fixed Schedule Conflicts
          </div>
          {plan.conflicts.map((c, idx) => (
            <div key={idx} style={{ marginTop: '4px', color: 'var(--text-secondary)' }}>
              {c.description}
            </div>
          ))}
        </div>
      )}

      {plan.commitments.length > 0 && (
        <div>
          <div className="section-eyebrow" style={{ marginBottom: '6px' }}>
            Fixed Commitments (Protected)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {plan.commitments.map((c) => (
              <div
                key={c.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '12px',
                }}
              >
                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{c.title}</span>
                <span className="font-tabular" style={{ color: 'var(--text-secondary)' }}>
                  {c.startTime} - {c.endTime}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {blocks.length > 0 && (
        <div>
          <div className="section-eyebrow" style={{ marginBottom: '6px' }}>
            Suggested Focus Blocks & Breaks (Editable)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {blocks.map((blk) => (
              <div
                key={blk.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  background: blk.kind === 'break' ? 'transparent' : 'var(--bg-elevated)',
                  border: '1px solid var(--border-default)',
                  fontSize: '12px',
                }}
              >
                <input
                  type="checkbox"
                  checked={blk.selected !== false}
                  onChange={() => toggleBlock(blk.id)}
                  style={{ accentColor: 'var(--accent-primary)' }}
                  aria-label={`Select ${blk.title}`}
                />
                <input
                  type="time"
                  value={blk.startTime}
                  onChange={(e) => updateBlockField(blk.id, 'startTime', e.target.value)}
                  className="input font-tabular"
                  style={{ width: '92px', padding: '2px 6px', fontSize: '11.5px', height: '26px' }}
                />
                <input
                  type="text"
                  value={blk.title}
                  onChange={(e) => updateBlockField(blk.id, 'title', e.target.value)}
                  className="input"
                  style={{ flex: 1, minWidth: '150px', padding: '2px 8px', fontSize: '12px', height: '26px' }}
                />
                <span className="badge badge-silver font-tabular">
                  {blk.durationMinutes}m{blk.estimated ? ' est.' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {plan.postponeCandidates.length > 0 && (
        <div>
          <div className="section-eyebrow" style={{ marginBottom: '6px' }}>
            Overload Prevention · Suggest Deferring to Tomorrow
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {plan.postponeCandidates.map((p) => (
              <label
                key={p.taskId}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  background: 'var(--bg-subtle)',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    checked={postponeIds.has(p.taskId)}
                    onChange={() => togglePostpone(p.taskId)}
                    style={{ accentColor: 'var(--accent-primary)' }}
                  />
                  <span>{p.title}</span>
                </span>
                <span style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>{p.reason}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {onRegeneratePlan && (
          <button type="button" onClick={onRegeneratePlan} className="btn btn-secondary btn-sm">
            <RefreshCw size={12} /> Regenerate Plan
          </button>
        )}
        <button
          type="button"
          disabled={applied}
          onClick={() => void handleApply()}
          className="btn btn-primary btn-sm"
        >
          {applied ? <CheckCircle2 size={13} /> : <Check size={13} />}
          {applied ? 'Plan Applied' : 'Apply Selected Plan'}
        </button>
      </div>
    </div>
  );
}

function ScheduleAnalysisCard({
  plan,
  onExecuteProposal,
}: {
  plan: ScheduleAnalysisStructured;
  onExecuteProposal: (proposal: RitActionProposal, confirmed?: boolean) => Promise<void>;
}) {
  const [scheduledIds, setScheduledIds] = useState<Set<string>>(new Set());

  const handleBookSlot = async (blk: ScheduleAnalysisStructured['recommendedBlocks'][number]) => {
    const proposal = makeProposal(
      'create_timetable_slot',
      `Schedule "${blk.title}"`,
      `${blk.date} (${blk.startTime}-${blk.endTime})`,
      blk
    );
    await onExecuteProposal(proposal, true);
    setScheduledIds((prev) => new Set(prev).add(blk.id));
  };

  return (
    <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <Clock size={14} color="var(--accent-primary)" />
        <span style={{ fontSize: '13px', fontWeight: 700 }}>
          Open Calendar Windows ({plan.requestedMinutes}m blocks)
        </span>
      </div>

      {plan.freeSlots.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {plan.freeSlots.slice(0, 6).map((slot, i) => (
            <span key={i} className="badge badge-silver font-tabular">
              {slot.dayLabel} {slot.startTime}-{slot.endTime} ({slot.durationMinutes}m)
            </span>
          ))}
        </div>
      )}

      {plan.recommendedBlocks.map((blk) => {
        const isDone = scheduledIds.has(blk.id);
        return (
          <div
            key={blk.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              padding: '8px 10px',
              borderRadius: '8px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-default)',
              fontSize: '12px',
            }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>{blk.title}</div>
              <div className="font-tabular" style={{ color: 'var(--text-secondary)', fontSize: '11.5px' }}>
                {blk.date} · {blk.startTime} - {blk.endTime}
              </div>
            </div>
            <button
              type="button"
              disabled={isDone}
              onClick={() => void handleBookSlot(blk)}
              className="btn btn-primary btn-sm"
            >
              {isDone ? 'Scheduled' : 'Add to Timetable'}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function GoalOrProjectCard({
  plan,
  onExecuteProposal,
}: {
  plan: GoalDecompositionStructured;
  onExecuteProposal: (proposal: RitActionProposal, confirmed?: boolean) => Promise<void>;
}) {
  const [milestones, setMilestones] = useState(plan.milestones);
  const [tasks, setTasks] = useState(plan.tasks);
  const [habitEnabled, setHabitEnabled] = useState(Boolean(plan.suggestedHabit?.enabled));
  const [committed, setCommitted] = useState(false);

  const handleCommit = async () => {
    const proposal = makeProposal(
      plan.type === 'project_plan' ? 'project_plan' : 'decompose_goal',
      `Commit "${plan.title}"`,
      `Creates goal, milestones, and sequenced tasks through ${plan.targetDate}.`,
      {
        ...plan,
        milestones,
        tasks,
        suggestedHabit: plan.suggestedHabit ? { ...plan.suggestedHabit, enabled: habitEnabled } : undefined,
      },
      { previewItems: milestones.filter((m) => m.selected !== false).map((m) => m.title) }
    );
    await onExecuteProposal(proposal, true);
    setCommitted(true);
  };

  return (
    <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Target size={14} color="var(--accent-primary)" />
          <span style={{ fontSize: '13.5px', fontWeight: 700 }}>{plan.title}</span>
        </div>
        <span className="badge badge-silver font-tabular">
          {plan.timeframeDays}d · Target {plan.targetDate}
        </span>
      </div>

      {plan.risks && plan.risks.length > 0 && (
        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
          Risks to watch: {plan.risks.join(' | ')}
        </div>
      )}

      <div>
        <div className="section-eyebrow" style={{ marginBottom: '6px' }}>
          Milestones ({milestones.filter((m) => m.selected !== false).length})
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {milestones.map((m) => (
            <label
              key={m.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '6px 10px',
                borderRadius: '8px',
                background: 'var(--bg-subtle)',
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={m.selected !== false}
                  onChange={() =>
                    setMilestones((prev) =>
                      prev.map((x) => (x.id === m.id ? { ...x, selected: x.selected === false } : x))
                    )
                  }
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span>{m.title}</span>
              </span>
              <span className="font-tabular" style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>
                {m.dueDate}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <div className="section-eyebrow" style={{ marginBottom: '6px' }}>
          Actionable Tasks ({tasks.filter((t) => t.selected !== false).length})
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          {tasks.map((t) => (
            <label
              key={t.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                padding: '6px 10px',
                borderRadius: '8px',
                background: 'var(--bg-subtle)',
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={t.selected !== false}
                  onChange={() =>
                    setTasks((prev) =>
                      prev.map((x) => (x.id === t.id ? { ...x, selected: x.selected === false } : x))
                    )
                  }
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span>
                  {t.title}
                  {t.dependsOnTitle ? (
                    <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}> (after step above)</span>
                  ) : null}
                </span>
              </span>
              <span className="font-tabular" style={{ color: 'var(--text-secondary)', fontSize: '11px' }}>
                {t.dueDate}
              </span>
            </label>
          ))}
        </div>
      </div>

      {plan.suggestedHabit && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={habitEnabled}
            onChange={(e) => setHabitEnabled(e.target.checked)}
            style={{ accentColor: 'var(--accent-primary)' }}
          />
          <span>
            Also start supporting habit: <strong>{plan.suggestedHabit.name}</strong> ({plan.suggestedHabit.targetMinutes}m {plan.suggestedHabit.frequency})
          </span>
        </label>
      )}

      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{plan.disclaimer}</div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          disabled={committed}
          onClick={() => void handleCommit()}
          className="btn btn-primary btn-sm"
        >
          {committed ? <CheckCircle2 size={13} /> : <Check size={13} />}
          {committed ? 'Committed to Life OS' : 'Commit Selected Plan'}
        </button>
      </div>
    </div>
  );
}

function HabitAnalysisCard({
  plan,
  onExecuteProposal,
}: {
  plan: HabitAnalysisStructured;
  onExecuteProposal: (proposal: RitActionProposal, confirmed?: boolean) => Promise<void>;
}) {
  const [adjustedIds, setAdjustedIds] = useState<Set<string>>(new Set());

  const handleEase = async (obs: HabitAnalysisStructured['observations'][number]) => {
    if (!obs.suggestedTargetValue) return;
    const proposal = makeProposal(
      'update_habit',
      `Adjust "${obs.name}" target to ${obs.suggestedTargetValue}`,
      obs.recommendation,
      { habitId: obs.habitId, targetValue: obs.suggestedTargetValue }
    );
    await onExecuteProposal(proposal, true);
    setAdjustedIds((prev) => new Set(prev).add(obs.habitId));
  };

  return (
    <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ fontSize: '13px', fontWeight: 700 }}>
        Habit Consistency Audit ({plan.periodDays}d window)
      </div>
      {plan.observations.map((obs) => (
        <div
          key={obs.habitId}
          style={{
            padding: '8px 10px',
            borderRadius: '8px',
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
            fontSize: '12px',
          }}
        >
          <div style={{ flex: 1, minWidth: '200px' }}>
            <div style={{ fontWeight: 600 }}>
              {obs.name} · <span className="font-tabular">{obs.adherencePct}%</span> ({obs.loggedCount} logs, {obs.streak}d streak)
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '11.5px', marginTop: '2px' }}>
              {obs.recommendation}
              {obs.weakestDay ? ` Lowest check-ins on ${obs.weakestDay}.` : ''}
            </div>
          </div>
          {obs.suggestedTargetValue && (
            <button
              type="button"
              disabled={adjustedIds.has(obs.habitId)}
              onClick={() => void handleEase(obs)}
              className="btn btn-secondary btn-sm"
            >
              {adjustedIds.has(obs.habitId) ? 'Updated' : `Ease to ${obs.suggestedTargetValue}`}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function WeeklyReviewCard({
  plan,
  onExecuteProposal,
}: {
  plan: WeeklyReviewStructured;
  onExecuteProposal: (proposal: RitActionProposal, confirmed?: boolean) => Promise<void>;
}) {
  const [selectedCarryIds, setSelectedCarryIds] = useState<Set<string>>(
    new Set(plan.carryoverTasks.map((t) => t.id))
  );
  const [carried, setCarried] = useState(false);

  const toggleCarry = (id: string) => {
    setSelectedCarryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCarryForward = async () => {
    const ids = Array.from(selectedCarryIds);
    if (ids.length === 0) return;
    const proposal = makeProposal(
      'apply_weekly_review',
      `Carry forward ${ids.length} unfinished task(s) to today`,
      `Moves selected carryover items onto ${plan.endDate}.`,
      { taskIds: ids, targetDate: plan.endDate },
      { previewItems: plan.carryoverTasks.filter((t) => selectedCarryIds.has(t.id)).map((t) => t.title) }
    );
    await onExecuteProposal(proposal, true);
    setCarried(true);
  };

  return (
    <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '13.5px', fontWeight: 700 }}>
          Weekly Evidence Review ({plan.startDate} to {plan.endDate})
        </span>
      </div>

      <div className="font-tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px' }}>
        <div style={{ padding: '8px', borderRadius: '8px', background: 'var(--bg-subtle)' }}>
          <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>Completed</div>
          <div style={{ fontSize: '15px', fontWeight: 700 }}>{plan.completedTasksCount} tasks</div>
        </div>
        <div style={{ padding: '8px', borderRadius: '8px', background: 'var(--bg-subtle)' }}>
          <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>Habit Rate</div>
          <div style={{ fontSize: '15px', fontWeight: 700 }}>{plan.habitConsistencyPct}%</div>
        </div>
        <div style={{ padding: '8px', borderRadius: '8px', background: 'var(--bg-subtle)' }}>
          <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>Workouts</div>
          <div style={{ fontSize: '15px', fontWeight: 700 }}>{plan.workoutsCount}</div>
        </div>
        <div style={{ padding: '8px', borderRadius: '8px', background: 'var(--bg-subtle)' }}>
          <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>Overdue</div>
          <div style={{ fontSize: '15px', fontWeight: 700 }}>{plan.overdueTasksCount}</div>
        </div>
      </div>

      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
        <strong style={{ color: 'var(--text-primary)' }}>Observed Progress:</strong> {plan.accomplishments.join(' · ')}
      </div>
      <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
        <strong style={{ color: 'var(--text-primary)' }}>Bottlenecks:</strong> {plan.bottlenecks.join(' · ')}
      </div>

      {plan.carryoverTasks.length > 0 && (
        <div>
          <div className="section-eyebrow" style={{ marginBottom: '6px' }}>
            Carry Forward Unfinished Tasks
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {plan.carryoverTasks.map((t) => (
              <label key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={selectedCarryIds.has(t.id)}
                  onChange={() => toggleCarry(t.id)}
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span>{t.title}</span>
              </label>
            ))}
          </div>
          <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              disabled={carried || selectedCarryIds.size === 0}
              onClick={() => void handleCarryForward()}
              className="btn btn-primary btn-sm"
            >
              {carried ? 'Carried Forward' : `Move ${selectedCarryIds.size} Task(s) to Today`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function NoteIntelligenceCard({
  plan,
  onExecuteProposal,
}: {
  plan: NoteIntelligenceStructured;
  onExecuteProposal: (proposal: RitActionProposal, confirmed?: boolean) => Promise<void>;
}) {
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(
    new Set(plan.extractedTasks.map((t) => t.id))
  );
  const [created, setCreated] = useState(false);

  const toggleTask = (id: string) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCreateTasks = async () => {
    const selected = plan.extractedTasks.filter((t) => selectedTaskIds.has(t.id));
    for (const t of selected) {
      const proposal = makeProposal(
        'create_task',
        `Create task: "${t.title}"`,
        `Extracted from "${plan.sourceNoteTitle}"`,
        { title: t.title, priority: t.priority, dueDate: t.dueDate, category: t.category }
      );
      await onExecuteProposal(proposal, true);
    }
    setCreated(true);
  };

  return (
    <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={13} color="var(--accent-primary)" />
          Note Intelligence · {plan.sourceNoteTitle}
        </span>
        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Original note untouched</span>
      </div>

      {plan.summaryPoints.length > 0 && (
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Summary:</strong> {plan.summaryPoints.join(' · ')}
        </div>
      )}

      {plan.decisions.length > 0 && (
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
          <strong style={{ color: 'var(--text-primary)' }}>Decisions:</strong> {plan.decisions.join(' · ')}
        </div>
      )}

      {plan.deadlines.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {plan.deadlines.map((d, i) => (
            <span key={i} className="badge badge-warning font-tabular">
              Deadline {d.date}: {d.label.slice(0, 32)}
            </span>
          ))}
        </div>
      )}

      {plan.suggestedTags.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Suggested tags:</span>
          {plan.suggestedTags.map((tag) => (
            <span key={tag} className="badge badge-silver">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {plan.extractedTasks.length > 0 && (
        <div>
          <div className="section-eyebrow" style={{ marginBottom: '6px' }}>
            Extracted Action Items ({selectedTaskIds.size})
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
            {plan.extractedTasks.map((t) => (
              <label
                key={t.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  background: 'var(--bg-subtle)',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    checked={selectedTaskIds.has(t.id)}
                    onChange={() => toggleTask(t.id)}
                    style={{ accentColor: 'var(--accent-primary)' }}
                  />
                  <span>{t.title}</span>
                </span>
                <span className="font-tabular" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  {t.dueDate || 'today'} · {t.priority}
                </span>
              </label>
            ))}
          </div>
          <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              disabled={created || selectedTaskIds.size === 0}
              onClick={() => void handleCreateTasks()}
              className="btn btn-primary btn-sm"
            >
              {created ? 'Tasks Created' : `Create ${selectedTaskIds.size} Selected Task(s)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ConfirmationWarningBadge() {
  return (
    <span className="badge badge-warning" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
      <ShieldAlert size={11} /> Confirmation Required
    </span>
  );
}
