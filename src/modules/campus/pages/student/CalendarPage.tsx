import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarPlus, ChevronLeft, ChevronRight, MapPin, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import { downloadEventIcs } from '../../services/exportUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const CalendarPage: React.FC = () => {
  const {
    approvedEvents,
    getStudentRegistrationForEvent,
    openRegisterModal,
    openPassModal,
    pushToast,
  } = usePlatform();

  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(10); // 0-indexed: 10 = Nov 2026 matching seed events
  const [selectedDate, setSelectedDate] = useState('2026-11-27');
  const [onlyRegistered, setOnlyRegistered] = useState(false);

  const currentMonth = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const days = new Date(viewYear, viewMonth + 1, 0).getDate();
    return {
      year: viewYear,
      month: viewMonth,
      label: `${MONTH_NAMES[viewMonth]} ${viewYear}`,
      days,
      startOffset: firstDay.getDay(),
    };
  }, [viewYear, viewMonth]);

  const stepMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const eventsByDate = useMemo(() => {
    const map = new Map<string, typeof approvedEvents>();
    approvedEvents.forEach((ev) => {
      if (onlyRegistered && !getStudentRegistrationForEvent(ev.id)) return;
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    });
    return map;
  }, [approvedEvents, getStudentRegistrationForEvent, onlyRegistered]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  const formattedSelectedDate = new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const cells = Array.from({ length: currentMonth.startOffset + currentMonth.days }, (_, idx) => {
    if (idx < currentMonth.startOffset) return null;
    const day = idx - currentMonth.startOffset + 1;
    const mm = String(currentMonth.month + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return { day, iso: `${currentMonth.year}-${mm}-${dd}` };
  });

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-6 sm:pt-10 pb-24 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            Campus Calendar
          </h1>
          <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
            Browse every approved workshop, concert, and hackathon across VIT Bhopal venues.
          </p>
        </div>

        <div className="inline-flex rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-1 shadow-[var(--shadow-xs)] self-start">
          <button
            type="button"
            onClick={() => setOnlyRegistered(false)}
            className={[
              'rounded-[9px] px-3 py-1.5 text-[13px] font-medium transition-colors',
              !onlyRegistered
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]',
            ].join(' ')}
          >
            All Campus Events
          </button>
          <button
            type="button"
            onClick={() => setOnlyRegistered(true)}
            className={[
              'rounded-[9px] px-3 py-1.5 text-[13px] font-medium transition-colors',
              onlyRegistered
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]',
            ].join(' ')}
          >
            My Schedule
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Month Grid */}
        <div className="lg:col-span-8 rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-[var(--shadow-sm)]">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              {currentMonth.label}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous month"
                className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next month"
                className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-1.5 text-center text-[11.5px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]"
              >
                {day}
              </div>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentMonth.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-7 gap-1.5"
            >
              {cells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} className="h-20 sm:h-24" />;
                const dayEvents = eventsByDate.get(cell.iso) ?? [];
                const isSelected = selectedDate === cell.iso;
                const isToday = cell.iso === '2026-11-27';

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso)}
                    className={[
                      'relative flex h-20 sm:h-24 flex-col items-start justify-between rounded-[12px] border p-2 text-left transition-all',
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50 shadow-xs'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]',
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'inline-flex h-6 w-6 items-center justify-center rounded-full font-mono-tabular text-[12px] font-medium',
                        isToday
                          ? 'bg-[var(--accent)] text-white'
                          : isSelected
                          ? 'text-[var(--accent-text)] font-semibold'
                          : 'text-[var(--text-primary)]',
                      ].join(' ')}
                    >
                      {cell.day}
                    </span>

                    {dayEvents.length > 0 && (
                      <div className="w-full space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className="hidden sm:block truncate rounded-[5px] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--text-primary)]"
                          >
                            {ev.title}
                          </div>
                        ))}
                        <div className="flex sm:hidden items-center gap-1">
                          {dayEvents.slice(0, 3).map((ev) => (
                            <span
                              key={ev.id}
                              className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Selected Day Schedule Panel */}
        <div className="lg:col-span-4 rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)] space-y-4">
          <div className="border-b border-[var(--border)] pb-3.5">
            <div className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
              Daily Schedule
            </div>
            <h3 className="mt-0.5 text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              {formattedSelectedDate}
            </h3>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={selectedDate}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              {selectedDayEvents.length === 0 ? (
                <EmptyState
                  title="No events on this date"
                  description={
                    onlyRegistered
                      ? 'You have no registered events scheduled for this day.'
                      : 'Select a highlighted day on the calendar to preview campus activities.'
                  }
                />
              ) : (
                selectedDayEvents.map((ev) => {
                  const reg = getStudentRegistrationForEvent(ev.id);
                  return (
                    <div
                      key={ev.id}
                      className="rounded-[14px] border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="accent">{ev.category}</Badge>
                        <span className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
                          {ev.startTime} – {ev.endTime}
                        </span>
                      </div>

                      <Link
                        to={`/campus/events/${ev.slug}`}
                        className="block text-[15px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                      >
                        {ev.title}
                      </Link>

                      <div className="flex items-center gap-1.5 text-[12.5px] text-[var(--text-secondary)]">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{ev.venueName}</span>
                      </div>

                      <div className="pt-1 flex items-center gap-2">
                        {reg ? (
                          <Button
                            variant="subtle"
                            size="sm"
                            fullWidth
                            leftIcon={<Ticket className="h-3.5 w-3.5" />}
                            onClick={() => openPassModal(reg.id)}
                          >
                            View Pass
                          </Button>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            fullWidth
                            onClick={() => openRegisterModal(ev)}
                          >
                            Register
                          </Button>
                        )}
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-label="Export to calendar"
                          onClick={() => {
                            downloadEventIcs(ev, reg?.passCode);
                            pushToast({ title: 'Calendar file (.ics) downloaded', tone: 'success' });
                          }}
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
