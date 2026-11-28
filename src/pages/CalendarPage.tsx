import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, Clock, Download, List, GraduationCap, Plus } from 'lucide-react';
import useStore from '../store/useStore';
import { DomainPageLayout, EntityLinkChip } from '../components/layout';
import { useOSIntelligence } from '../hooks/useOSIntelligence';
import { exportEventsToICS } from '../services/calendarService';
import TaskCalendarView from '../components/TaskCalendarView';
import TaskModal from '../components/TaskModal';
import { EmptyState } from '../components/ui';
import type { CalendarEvent, Task } from '../types';

type CalendarTab = 'agenda' | 'month' | 'timetable';
type EventKindFilter = 'all' | CalendarEvent['kind'];

const KIND_LABELS: Record<EventKindFilter, string> = {
  all: 'All Events',
  task: 'Tasks',
  class: 'Classes',
  exam: 'Exams',
  assignment: 'Assignments',
  workout: 'Workouts',
  followup: 'Career',
  goal: 'Goal Deadlines',
};

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function CalendarPage() {
  const tasks = useStore((s) => s.tasks);
  const timetableSlots = useStore((s) => s.timetableSlots);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const setActiveView = useStore((s) => s.setActiveView);
  const addToast = useStore((s) => s.addToast);

  const { todayStr, calendarEvents } = useOSIntelligence();
  const [activeTab, setActiveTab] = useState<CalendarTab>('agenda');
  const [kindFilter, setKindFilter] = useState<EventKindFilter>('all');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [newTaskDate, setNewTaskDate] = useState<string | null>(null);

  const filteredEvents = useMemo(
    () =>
      calendarEvents.filter((ev) => (kindFilter === 'all' ? true : ev.kind === kindFilter)),
    [calendarEvents, kindFilter]
  );

  const todayEvents = useMemo(
    () => filteredEvents.filter((ev) => ev.date === todayStr),
    [filteredEvents, todayStr]
  );

  const upcomingEvents = useMemo(() => {
    const endDate = new Date(`${todayStr}T00:00:00`);
    endDate.setDate(endDate.getDate() + 14);
    const endIso = endDate.toISOString().slice(0, 10);
    return filteredEvents.filter((ev) => ev.date >= todayStr && ev.date <= endIso);
  }, [filteredEvents, todayStr]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of upcomingEvents) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return Array.from(map.entries());
  }, [upcomingEvents]);

  const handleExportICS = () => {
    const ics = exportEventsToICS(upcomingEvents);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LifeOS-Schedule-${todayStr}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({ type: 'success', title: 'Schedule Exported', message: 'Downloaded .ics calendar snapshot.' });
  };

  const subjectMap = useMemo(
    () => new Map(academicSubjects.map((s) => [s.id, s])),
    [academicSubjects]
  );

  return (
    <DomainPageLayout<CalendarTab>
      domain="life"
      title="Calendar & Unified Schedule"
      subtitle="Single chronological timeline combining tasks, classes, exams, assignments, workouts, and goal milestones."
      badge={`${upcomingEvents.length} upcoming (14d)`}
      actions={
        <>
          <button type="button" onClick={handleExportICS} className="btn btn-secondary btn-sm">
            <Download size={14} /> Export .ICS
          </button>
          <button type="button" onClick={() => setNewTaskDate(todayStr)} className="btn btn-primary btn-sm">
            <Plus size={14} /> Schedule Task
          </button>
        </>
      }
      metrics={[
        {
          id: 'today-events',
          label: 'Today',
          value: todayEvents.length,
          sublabel: 'scheduled items',
          icon: CalendarIcon,
          tone: 'accent',
        },
        {
          id: 'upcoming-14d',
          label: 'Next 14 Days',
          value: upcomingEvents.length,
          sublabel: 'unified events',
          icon: Clock,
        },
        {
          id: 'weekly-slots',
          label: 'Weekly Timetable',
          value: timetableSlots.length,
          sublabel: 'recurring slots',
          icon: GraduationCap,
        },
      ]}
      tabs={[
        { id: 'agenda', label: 'Unified Agenda', icon: List, badge: upcomingEvents.length },
        { id: 'month', label: 'Month Grid', icon: CalendarIcon },
        { id: 'timetable', label: 'Weekly Timetable', icon: Clock, badge: timetableSlots.length },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {/* Kind Filters */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        {(Object.keys(KIND_LABELS) as EventKindFilter[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKindFilter(k)}
            className={`tab-pill ${kindFilter === k ? 'active' : ''}`}
            style={{ fontSize: '12px', padding: '5px 10px' }}
          >
            {KIND_LABELS[k]}
          </button>
        ))}
      </div>

      {activeTab === 'agenda' && (
        groupedByDate.length === 0 ? (
          <EmptyState
            illustration="tasks"
            badge="Clear Horizon"
            title="No upcoming scheduled items in the next 14 days."
            description="Schedule tasks with due dates, add academic timetable slots, or set goal target dates."
            action={
              <button type="button" onClick={() => setNewTaskDate(todayStr)} className="btn btn-primary btn-sm">
                <Plus size={14} /> Schedule Task
              </button>
            }
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {groupedByDate.map(([date, events]) => (
              <section key={date} className="editorial-island">
                <div className="editorial-island-header" style={{ marginBottom: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span className="font-tabular" style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {date === todayStr ? `Today · ${date}` : date}
                    </span>
                    <span className="badge badge-silver font-tabular">{events.length}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewTaskDate(date)}
                    className="btn btn-ghost btn-sm"
                  >
                    <Plus size={12} /> Add on date
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-default)',
                        borderLeft: `3px solid ${ev.color || 'var(--accent-primary)'}`,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {ev.title}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'flex', gap: '8px', marginTop: '2px', flexWrap: 'wrap' }}>
                          <span style={{ textTransform: 'uppercase', fontWeight: 600 }}>{ev.kind}</span>
                          {ev.startTime && <span className="font-tabular">· {ev.startTime}{ev.endTime ? `–${ev.endTime}` : ''}</span>}
                          {ev.locationOrMeta && <span>· {ev.locationOrMeta}</span>}
                        </div>
                      </div>
                      <EntityLinkChip label="Open" targetView={ev.targetView} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )
      )}

      {activeTab === 'month' && (
        <TaskCalendarView
          tasks={tasks}
          onEditTask={(t) => setEditingTask(t)}
          onAddTaskForDate={(dateStr) => setNewTaskDate(dateStr)}
        />
      )}

      {activeTab === 'timetable' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          {DAY_NAMES.map((dayName, idx) => {
            const dayNum = idx + 1;
            const slots = timetableSlots
              .filter((s) => s.dayOfWeek === dayNum)
              .sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <div key={dayName} className="card card-sm" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>{dayName}</span>
                  <span className="badge badge-silver font-tabular">{slots.length}</span>
                </div>
                {slots.length === 0 ? (
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No scheduled sessions</div>
                ) : (
                  slots.map((slot) => {
                    const sub = subjectMap.get(slot.subjectId);
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setActiveView('academics')}
                        style={{
                          textAlign: 'left',
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-xs)',
                          background: 'var(--bg-subtle)',
                          border: '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {slot.subjectName || sub?.name || slot.courseCode || 'Class'}
                        </div>
                        <div className="font-tabular" style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {slot.startTime}–{slot.endTime} {slot.room ? `· ${slot.room}` : ''}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      )}

      {(editingTask || newTaskDate) && (
        <TaskModal
          task={editingTask || undefined}
          initialValues={newTaskDate ? { dueDate: newTaskDate } : undefined}
          onClose={() => {
            setEditingTask(null);
            setNewTaskDate(null);
          }}
        />
      )}
    </DomainPageLayout>
  );
}
