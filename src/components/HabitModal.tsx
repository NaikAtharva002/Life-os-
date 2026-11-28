import React, { useState, useMemo } from 'react';
import { todayLocal } from '../lib/dates';
import {
  X,
  ChevronDown,
  ChevronRight,
  Bell,
  CheckCircle2,
  Hash,
  Timer,
  Repeat,
  Shield,
} from 'lucide-react';
import type { Habit, HabitType, HabitScheduleType } from '../types';
import useStore from '../store/useStore';

interface HabitModalProps {
  habit?: Habit;
  onClose: () => void;
}

const CATEGORY_OPTIONS = [
  'Productivity',
  'Fitness',
  'Health',
  'Learning',
  'Academics',
  'Career',
  'Finance',
  'Mindfulness',
  'Lifestyle',
  'Personal',
];

const EMOJI_OPTIONS = ['⚡', '🏃', '🧘', '💧', '📚', '💪', '🍎', '😴', '🎯', '🧠', '✍️', '🎵'];

const COLOR_OPTIONS = [
  '#6366F1',
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#F43F5E',
  '#8B5CF6',
  '#06B6D4',
  '#64748B',
];

const TRACKING_TYPES: { id: HabitType; label: string; desc: string; icon: React.ReactNode }[] = [
  { id: 'boolean', label: 'Checkoff', desc: 'Simple completed / missed toggle', icon: <CheckCircle2 size={14} /> },
  { id: 'numeric', label: 'Numeric', desc: 'Count with target (e.g. 20 pages)', icon: <Hash size={14} /> },
  { id: 'duration', label: 'Duration', desc: 'Minutes spent (e.g. 30 mins)', icon: <Timer size={14} /> },
  { id: 'frequency', label: 'Repetitions', desc: 'Times per day (e.g. 3 walks)', icon: <Repeat size={14} /> },
  { id: 'negative', label: 'Avoidance', desc: '0 incidents = full success', icon: <Shield size={14} /> },
];

const SCHEDULE_TYPES: { id: HabitScheduleType; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekdays', label: 'Specific Days' },
  { id: 'weekly_target', label: 'Weekly Goal' },
  { id: 'monthly_dates', label: 'Monthly' },
  { id: 'custom_interval', label: 'Interval' },
];

export default function HabitModal({ habit, onClose }: HabitModalProps) {
  const addHabit = useStore((s) => s.addHabit);
  const updateHabit = useStore((s) => s.updateHabit);
  const habitRoutines = useStore((s) => s.habitRoutines);
  const allGoals = useStore((s) => s.goals);
  const goals = useMemo(() => allGoals.filter((g) => !g.isArchived), [allGoals]);

  // Minimal Primary Fields: Name, Frequency, Optional Reminder
  const [name, setName] = useState(habit?.name || '');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>(
    habit?.scheduleType || (habit?.frequency === 'weekly' ? 'weekly_target' : 'daily')
  );
  const [scheduleDays, setScheduleDays] = useState<number[]>(
    habit?.scheduleDays || (habit?.targetDays?.length ? habit.targetDays : [1, 2, 3, 4, 5])
  );
  const [weeklyTargetCount, setWeeklyTargetCount] = useState<number>(habit?.weeklyTargetCount || 3);
  const [monthlyDates, setMonthlyDates] = useState<string>(
    habit?.monthlyDates ? habit.monthlyDates.join(', ') : '1, 15'
  );
  const [customIntervalDays, setCustomIntervalDays] = useState<number>(habit?.customIntervalDays || 2);
  const [reminderEnabled, setReminderEnabled] = useState(habit?.reminderEnabled || false);
  const [reminderTime, setReminderTime] = useState(habit?.reminderTime || '08:00');

  // Progressive Disclosure ("More options")
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [description, setDescription] = useState(habit?.description || '');
  const [category, setCategory] = useState(habit?.category || 'Productivity');
  const [icon, setIcon] = useState(habit?.icon || '⚡');
  const [color, setColor] = useState(habit?.color || '#6366F1');
  const [routineId, setRoutineId] = useState(habit?.routineId || '');
  const [type, setType] = useState<HabitType>(habit?.type || 'boolean');
  const [targetValue, setTargetValue] = useState<number>(
    habit?.targetValue || (habit?.type === 'duration' ? 30 : habit?.type === 'numeric' ? 10 : 1)
  );
  const [unit, setUnit] = useState<string>(
    habit?.unit || (habit?.type === 'duration' ? 'mins' : habit?.type === 'numeric' ? 'pages' : 'times')
  );
  const [startDate, setStartDate] = useState(habit?.startDate || todayLocal());
  const [endDate, setEndDate] = useState(habit?.endDate || '');
  const [goalId, setGoalId] = useState(habit?.goalId || '');
  const [notes, setNotes] = useState(habit?.notes || '');

  const toggleScheduleDay = (dayIndex: number) => {
    if (scheduleDays.includes(dayIndex)) {
      if (scheduleDays.length > 1) {
        setScheduleDays(scheduleDays.filter((d) => d !== dayIndex).sort());
      }
    } else {
      setScheduleDays([...scheduleDays, dayIndex].sort());
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedMonthlyDates = monthlyDates
      .split(',')
      .map((d) => parseInt(d.trim(), 10))
      .filter((n) => !isNaN(n) && n >= 1 && n <= 31);

    const computedTargetDays = scheduleType === 'weekdays' ? scheduleDays : [0, 1, 2, 3, 4, 5, 6];

    const habitPayload: Partial<Habit> = {
      name: name.trim(),
      description: description.trim() || undefined,
      category,
      icon,
      color,
      type,
      targetValue: type === 'boolean' ? 1 : Number(targetValue) || 1,
      unit: type === 'boolean' ? 'times' : unit.trim() || 'units',
      scheduleType,
      scheduleDays: scheduleType === 'weekdays' ? scheduleDays : undefined,
      targetDays: computedTargetDays,
      weeklyTargetCount: scheduleType === 'weekly_target' ? Number(weeklyTargetCount) || 3 : undefined,
      monthlyDates: scheduleType === 'monthly_dates' ? parsedMonthlyDates : undefined,
      customIntervalDays: scheduleType === 'custom_interval' ? Number(customIntervalDays) || 2 : undefined,
      frequency: scheduleType === 'weekly_target' ? 'weekly' : 'daily',
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      goalId: goalId || undefined,
      routineId: routineId || undefined,
      reminderEnabled,
      reminderTime: reminderEnabled ? reminderTime : undefined,
      notes: notes.trim() || undefined,
    };

    if (habit) {
      updateHabit(habit.id, habitPayload);
    } else {
      addHabit(habitPayload as any);
    }
    onClose();
  };

  const daysLabels = [
    { idx: 0, label: 'Sun' },
    { idx: 1, label: 'Mon' },
    { idx: 2, label: 'Tue' },
    { idx: 3, label: 'Wed' },
    { idx: 4, label: 'Thu' },
    { idx: 5, label: 'Fri' },
    { idx: 6, label: 'Sat' },
  ];

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal"
        style={{
          maxWidth: showMoreOptions ? '600px' : '480px',
          width: '94vw',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '14px',
          overflow: 'hidden',
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-default)',
          padding: 0,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-default)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--bg-elevated)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '18px' }}>{icon}</span>
            <h2 className="modal-title" style={{ fontSize: '15.5px', fontWeight: 700, margin: 0 }}>
              {habit ? 'Edit Habit' : 'New Habit'}
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflowY: 'auto' }}>
          <div style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
            {/* 1. Habit Name */}
            <div>
              <label className="label" htmlFor="habit-name-input" style={{ fontWeight: 600 }}>
                Habit Name *
              </label>
              <input
                id="habit-name-input"
                type="text"
                className="input"
                placeholder="e.g. Read 20 pages, Morning walk, Drink 2L water"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                required
                style={{ fontSize: '14px' }}
              />
            </div>

            {/* 2. Frequency */}
            <div>
              <label className="label" style={{ fontWeight: 600 }}>Frequency</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {SCHEDULE_TYPES.map((st) => {
                  const isSelected = scheduleType === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setScheduleType(st.id)}
                      className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ fontSize: '12px' }}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              {scheduleType === 'weekdays' && (
                <div style={{ display: 'flex', gap: '5px', marginTop: '10px' }}>
                  {daysLabels.map((d) => {
                    const isSelected = scheduleDays.includes(d.idx);
                    return (
                      <button
                        key={d.idx}
                        type="button"
                        onClick={() => toggleScheduleDay(d.idx)}
                        style={{
                          flex: 1,
                          padding: '6px 0',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          borderRadius: '6px',
                          border: isSelected ? '1px solid var(--accent-primary)' : '1px solid var(--border-default)',
                          backgroundColor: isSelected ? 'var(--accent-primary)' : 'var(--bg-elevated)',
                          color: isSelected ? '#fff' : 'var(--text-secondary)',
                          cursor: 'pointer',
                        }}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {scheduleType === 'weekly_target' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', fontSize: '12.5px' }}>
                  <input
                    type="number"
                    min="1"
                    max="7"
                    className="input"
                    style={{ width: '80px' }}
                    value={weeklyTargetCount}
                    onChange={(e) => setWeeklyTargetCount(Math.min(7, Math.max(1, parseInt(e.target.value, 10) || 1)))}
                  />
                  <span style={{ color: 'var(--text-secondary)' }}>times per week</span>
                </div>
              )}

              {scheduleType === 'monthly_dates' && (
                <input
                  type="text"
                  className="input"
                  style={{ marginTop: '10px' }}
                  placeholder="Days of month, e.g. 1, 15"
                  value={monthlyDates}
                  onChange={(e) => setMonthlyDates(e.target.value)}
                />
              )}

              {scheduleType === 'custom_interval' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', fontSize: '12.5px' }}>
                  <span>Every</span>
                  <input
                    type="number"
                    min="2"
                    className="input"
                    style={{ width: '80px' }}
                    value={customIntervalDays}
                    onChange={(e) => setCustomIntervalDays(Math.max(2, parseInt(e.target.value, 10) || 2))}
                  />
                  <span>days</span>
                </div>
              )}
            </div>

            {/* 3. Optional Reminder */}
            <div
              style={{
                padding: '10px 12px',
                borderRadius: '8px',
                backgroundColor: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '12.5px', fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                />
                <Bell size={14} color="var(--accent-light)" />
                Daily reminder (optional)
              </label>
              {reminderEnabled && (
                <input
                  type="time"
                  aria-label="Habit reminder time"
                  className="input"
                  style={{ width: '130px', padding: '4px 8px' }}
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                />
              )}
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
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-elevated)',
                  border: '1px solid var(--border-default)',
                }}
              >
                <div>
                  <label className="label">Cue / Description</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="e.g. After morning coffee"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="label">Category</label>
                    <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
                      {CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">Routine Stack</label>
                    <select className="input" value={routineId} onChange={(e) => setRoutineId(e.target.value)}>
                      <option value="">None (Standalone)</option>
                      {habitRoutines.map((r) => (
                        <option key={r.id} value={r.id}>{r.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="label">Tracking Type</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '6px' }}>
                    {TRACKING_TYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setType(t.id);
                          if (t.id === 'duration' && unit === 'pages') setUnit('mins');
                          if (t.id === 'numeric' && unit === 'mins') setUnit('units');
                        }}
                        style={{
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: type === t.id ? '2px solid var(--accent-primary)' : '1px solid var(--border-default)',
                          backgroundColor: type === t.id ? 'var(--accent-subtle)' : 'var(--bg-surface)',
                          color: 'var(--text-primary)',
                          fontSize: '11.5px',
                          cursor: 'pointer',
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                        }}
                      >
                        {t.icon}
                        <span>{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {(type === 'numeric' || type === 'duration' || type === 'frequency') && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label className="label">Daily Target</label>
                      <input
                        type="number"
                        min="1"
                        className="input"
                        value={targetValue}
                        onChange={(e) => setTargetValue(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      />
                    </div>
                    <div>
                      <label className="label">Unit</label>
                      <input type="text" className="input" value={unit} onChange={(e) => setUnit(e.target.value)} />
                    </div>
                  </div>
                )}

                <div>
                  <label className="label">Icon &amp; Accent</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '6px' }}>
                    {EMOJI_OPTIONS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setIcon(em)}
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '6px',
                          border: icon === em ? '2px solid var(--accent-primary)' : '1px solid var(--border-default)',
                          backgroundColor: 'var(--bg-surface)',
                          cursor: 'pointer',
                        }}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          backgroundColor: c,
                          border: color === c ? '2px solid #fff' : 'none',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                </div>

                {goals.length > 0 && (
                  <div>
                    <label className="label">Link to Goal</label>
                    <select className="input" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                      <option value="">No Goal Link</option>
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>{g.title}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <label className="label">Start Date</label>
                    <input type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="label">End Date (optional)</label>
                    <input type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                  </div>
                </div>

                <div>
                  <label className="label">Notes</label>
                  <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '8px',
              padding: '12px 20px',
              borderTop: '1px solid var(--border-default)',
              backgroundColor: 'var(--bg-elevated)',
            }}
          >
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" disabled={!name.trim()} className="btn btn-primary btn-sm">
              {habit ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
