import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CalendarCheck2, Clock, MapPin } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { usePlatform } from '../../context/PlatformContext';
import type { EventItem } from '../../types/domain';

const CAMPUS_DAYS = [
  { iso: '2026-11-27', label: 'Fri, Nov 27' },
  { iso: '2026-11-28', label: 'Sat, Nov 28' },
  { iso: '2026-11-30', label: 'Mon, Nov 30' },
  { iso: '2026-12-02', label: 'Wed, Dec 2' },
  { iso: '2026-12-04', label: 'Fri, Dec 4' },
  { iso: '2026-12-05', label: 'Sat, Dec 5' },
  { iso: '2026-12-06', label: 'Sun, Dec 6' },
];

const HOURS = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00'];

function toMinutes(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

const MIN_HOUR = 8 * 60; // 08:00
const MAX_HOUR = 22 * 60; // 22:00
const SPAN = MAX_HOUR - MIN_HOUR;

export const AdminCalendarPage: React.FC = () => {
  const { events, venues, conflicts, rescheduleEventSlot } = usePlatform();
  const [selectedDay, setSelectedDay] = useState('2026-12-04'); // Defaults to day showing overlap!
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [newDate, setNewDate] = useState('');
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [newVenueId, setNewVenueId] = useState('');

  const activeEvents = useMemo(
    () => events.filter((e) => e.status !== 'rejected' && e.status !== 'draft'),
    [events]
  );

  const dayEvents = useMemo(
    () => activeEvents.filter((e) => e.date === selectedDay),
    [activeEvents, selectedDay]
  );

  const dayConflicts = useMemo(
    () => conflicts.filter((c) => c.date === selectedDay),
    [conflicts, selectedDay]
  );

  const openReschedule = (ev: EventItem) => {
    setEditingEvent(ev);
    setNewDate(ev.date);
    setNewStart(ev.startTime);
    setNewEnd(ev.endTime);
    setNewVenueId(ev.venueId);
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    rescheduleEventSlot(editingEvent.id, newDate, newStart, newEnd, newVenueId);
    setEditingEvent(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Campus Event Calendar & Venue Matrix
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Inspect daily schedules across every VIT Bhopal venue and resolve overlapping bookings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {conflicts.length > 0 ? (
            <Badge tone="warning" dot>
              {conflicts.length} Conflict{conflicts.length > 1 ? 's' : ''} Active
            </Badge>
          ) : (
            <Badge tone="success" dot>
              Zero Venue Conflicts
            </Badge>
          )}
        </div>
      </div>

      {/* Day Selector Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {CAMPUS_DAYS.map((day) => {
          const count = activeEvents.filter((e) => e.date === day.iso).length;
          const hasDayConflict = conflicts.some((c) => c.date === day.iso);
          const active = selectedDay === day.iso;

          return (
            <button
              key={day.iso}
              type="button"
              onClick={() => setSelectedDay(day.iso)}
              className={[
                'relative flex items-center gap-2 rounded-[12px] border px-3.5 py-2 text-[13px] font-medium transition-all',
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] shadow-xs'
                  : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              <span>{day.label}</span>
              <span className="font-mono-tabular rounded-full bg-[var(--bg-surface)]/80 px-1.5 py-0.5 text-[11px] text-[var(--text-primary)]">
                {count}
              </span>
              {hasDayConflict && (
                <span
                  title="Venue overlap detected"
                  className="h-2 w-2 rounded-full bg-[var(--warning)]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Subtle Conflict Callout for Selected Day */}
      {dayConflicts.length > 0 && (
        <div className="rounded-[14px] border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-[13px]">
            <AlertTriangle className="h-4.5 w-4.5 text-[var(--warning)] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[var(--text-primary)]">
                Overlap on {dayConflicts[0].venueName}:
              </span>{' '}
              <span className="text-[var(--text-secondary)]">
                &ldquo;{dayConflicts[0].eventA.title}&rdquo; ({dayConflicts[0].eventA.startTime}–
                {dayConflicts[0].eventA.endTime}) overlaps with &ldquo;{dayConflicts[0].eventB.title}&rdquo; (
                {dayConflicts[0].eventB.startTime}–{dayConflicts[0].eventB.endTime}). Click an
                amber event block below to reschedule.
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Visual Venue Timeline Matrix */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[780px]">
            {/* Timeline Hour Header */}
            <div className="grid grid-cols-12 border-b border-[var(--border)] bg-[var(--bg-subtle)]/50">
              <div className="col-span-3 px-4 py-3 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                Campus Venue
              </div>
              <div className="col-span-9 relative px-4 py-3 flex justify-between text-[11px] font-mono-tabular text-[var(--text-tertiary)]">
                {HOURS.map((h) => (
                  <span key={h}>{h}</span>
                ))}
              </div>
            </div>

            {/* Venue Swimlanes */}
            <div className="divide-y divide-[var(--border)]">
              {venues.map((venue) => {
                const venueDayEvents = dayEvents.filter((e) => e.venueId === venue.id);
                const venueHasConflict = dayConflicts.some((c) => c.venueId === venue.id);

                return (
                  <div
                    key={venue.id}
                    className={[
                      'grid grid-cols-12 items-stretch transition-colors',
                      venueHasConflict ? 'bg-[var(--warning-soft)]/30' : '',
                    ].join(' ')}
                  >
                    <div className="col-span-3 border-r border-[var(--border)] px-4 py-4 flex flex-col justify-center">
                      <div className="flex items-center gap-2">
                        <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                          {venue.name}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[var(--text-secondary)] font-mono-tabular">
                        Cap {venue.capacity} · {venue.type}
                      </div>
                    </div>

                    <div className="col-span-9 relative py-3 px-2 min-h-[76px] flex flex-col justify-center gap-1.5">
                      {venueDayEvents.length === 0 ? (
                        <div className="px-3 text-[12px] text-[var(--text-tertiary)]">
                          Available all day
                        </div>
                      ) : (
                        venueDayEvents.map((ev) => {
                          const startM = Math.max(MIN_HOUR, toMinutes(ev.startTime));
                          const endM = Math.min(MAX_HOUR, toMinutes(ev.endTime));
                          const leftPct = ((startM - MIN_HOUR) / SPAN) * 100;
                          const widthPct = Math.max(14, ((endM - startM) / SPAN) * 100);
                          const isConflicting = dayConflicts.some(
                            (c) => c.eventA.id === ev.id || c.eventB.id === ev.id
                          );

                          return (
                            <motion.button
                              key={ev.id}
                              type="button"
                              layout
                              onClick={() => openReschedule(ev)}
                              style={{
                                marginLeft: `${leftPct}%`,
                                width: `${Math.min(widthPct, 100 - leftPct)}%`,
                              }}
                              className={[
                                'rounded-[10px] border px-3 py-1.5 text-left transition-all hover:shadow-sm',
                                isConflicting
                                  ? 'border-[var(--warning)] bg-[var(--warning-soft)] text-[var(--text-primary)]'
                                  : ev.status === 'pending'
                                  ? 'border-dashed border-[var(--accent)] bg-[var(--accent-soft)]/60 text-[var(--text-primary)]'
                                  : 'border-[var(--accent)]/35 bg-[var(--accent-soft)] text-[var(--text-primary)]',
                              ].join(' ')}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[12.5px] font-semibold truncate">
                                  {ev.title}
                                </span>
                                {isConflicting && (
                                  <AlertTriangle className="h-3.5 w-3.5 text-[var(--warning)] shrink-0" />
                                )}
                              </div>
                              <div className="font-mono-tabular text-[11px] text-[var(--text-secondary)] truncate">
                                {ev.startTime}–{ev.endTime} · {ev.clubName}
                              </div>
                            </motion.button>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 text-[12px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[4px] bg-[var(--accent-soft)] border border-[var(--accent)]/40" />
          Approved Booking
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[4px] bg-[var(--accent-soft)]/60 border border-dashed border-[var(--accent)]" />
          Pending Approval
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[4px] bg-[var(--warning-soft)] border border-[var(--warning)]" />
          Overlapping / Conflicting Slot (click to reschedule)
        </span>
      </div>

      {/* Reschedule / Resolve Conflict Modal */}
      <Modal
        open={Boolean(editingEvent)}
        onClose={() => setEditingEvent(null)}
        title="Adjust Event Venue & Time"
        subtitle={editingEvent?.title}
        maxWidth="sm"
      >
        <form onSubmit={handleSaveSlot} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              <MapPin className="h-3.5 w-3.5" /> Assign Venue
            </label>
            <select
              value={newVenueId}
              onChange={(e) => setNewVenueId(e.target.value)}
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px]"
            >
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} (Cap {v.capacity})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
              <CalendarCheck2 className="h-3.5 w-3.5" /> Date
            </label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]">
                <Clock className="h-3.5 w-3.5" /> Start
              </label>
              <input
                type="time"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">End</label>
              <input
                type="time"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditingEvent(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Update Slot
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
