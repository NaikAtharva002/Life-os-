import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EventCard } from '../../components/events/EventCard';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';

const WEEK_DATES = [
  { iso: '2026-11-27', day: 'Fri', num: '27' },
  { iso: '2026-11-28', day: 'Sat', num: '28' },
  { iso: '2026-11-30', day: 'Mon', num: '30' },
  { iso: '2026-12-02', day: 'Wed', num: '02' },
  { iso: '2026-12-04', day: 'Fri', num: '04' },
  { iso: '2026-12-05', day: 'Sat', num: '05' },
];

export const StudentDashboardPage: React.FC = () => {
  const {
    student,
    approvedEvents,
    studentRegistrations,
    activities,
    deadlines,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    openPassModal,
    simulationMode,
    setSimulationMode,
  } = usePlatform();
  const navigate = useNavigate();

  const [selectedDayIso, setSelectedDayIso] = useState('2026-11-27');

  const registeredPairs = useMemo(
    () =>
      studentRegistrations
        .map((reg) => ({
          reg,
          event: approvedEvents.find((e) => e.id === reg.eventId),
        }))
        .filter((x): x is { reg: typeof x.reg; event: NonNullable<typeof x.event> } =>
          Boolean(x.event)
        ),
    [approvedEvents, studentRegistrations]
  );

  const recommendedEvents = useMemo(() => {
    const regIds = new Set(studentRegistrations.map((r) => r.eventId));
    return approvedEvents
      .filter((e) => !regIds.has(e.id) && student.interests.includes(e.category))
      .slice(0, 3);
  }, [approvedEvents, student.interests, studentRegistrations]);

  const personalDayEvents = registeredPairs.filter((p) => p.event.date === selectedDayIso);

  if (simulationMode === 'loading') {
    return (
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-8 pb-24">
        <DashboardSkeleton />
      </div>
    );
  }

  if (simulationMode === 'error') {
    return (
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-8 pb-24">
        <ErrorState onRetry={() => setSimulationMode('normal')} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-6 sm:pt-10 pb-24 space-y-10">
      {/* Personal Greeting Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[13px] font-medium text-[var(--text-secondary)]">
            {student.name} · <span className="font-mono-tabular">{student.regNo}</span> ·{' '}
            {student.branch}
          </div>
          <h1 className="mt-1.5 text-[28px] sm:text-[38px] font-semibold tracking-[-0.03em] leading-[1.12] text-[var(--text-primary)]">
            Good morning! Ready for what&apos;s happening?
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button variant="secondary" size="sm" onClick={() => navigate('/campus/calendar')}>
            Full Calendar
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/campus/explore')}>
            Discover More
          </Button>
        </div>
      </div>

      {/* Main Two-Column Clean Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Primary Column (8 cols) */}
        <div className="lg:col-span-8 space-y-8">
          {/* 1. Digital Passes Wallet Strip */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Digital Passes
              </h2>
              <Link
                to="/campus/registrations"
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-text)] hover:underline"
              >
                All passes <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {simulationMode === 'empty' || registeredPairs.length === 0 ? (
              <EmptyState
                icon={<Ticket className="h-5 w-5" />}
                title="No active digital passes"
                description="Once you register for an event on campus, your scannable Apple Wallet-style pass appears here."
                actionLabel="Explore Events"
                onAction={() => {
                  setSimulationMode('normal');
                  navigate('/campus/explore');
                }}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {registeredPairs.map(({ reg, event }) => (
                  <motion.button
                    key={reg.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    onClick={() => openPassModal(reg.id)}
                    className="group relative flex flex-col justify-between overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] text-left shadow-[var(--shadow-sm)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)] transition-all"
                  >
                    <div className="relative h-24 w-full overflow-hidden bg-[var(--bg-subtle)]">
                      <img
                        src={event.posterUrl}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
                      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 dark:bg-[#14161C]/92 backdrop-blur-md px-2.5 py-0.5 text-[11.5px] font-semibold shadow-xs text-[var(--text-primary)]">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              reg.passStatus === 'checked_in'
                                ? 'bg-[var(--accent)]'
                                : 'bg-[var(--success)]'
                            }`}
                          />
                          {reg.passStatus === 'checked_in' ? 'Checked In' : 'Confirmed'}
                        </span>
                        <QrCode className="h-4 w-4 text-white/95 drop-shadow-sm" />
                      </div>
                      <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                        <div className="text-[14.5px] font-semibold leading-snug truncate">
                          {event.title}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-2 text-[12.5px]">
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {event.displayDate} · {event.startTime}
                        </div>
                        <div className="text-[var(--text-secondary)] truncate">{event.venueName}</div>
                      </div>
                      <span className="font-mono-tabular rounded-[8px] bg-[var(--accent-soft)] px-2.5 py-1 text-[11.5px] font-semibold text-[var(--accent-text)] shrink-0">
                        Open QR
                      </span>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
          </section>

          {/* 2. Upcoming Registered Events */}
          <section className="space-y-4">
            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              Upcoming Registered Events
            </h2>
            <Card padding="none" className="divide-y divide-[var(--border)] overflow-hidden">
              {registeredPairs.length === 0 ? (
                <div className="p-8 text-center text-[14px] text-[var(--text-secondary)]">
                  No upcoming events on your schedule.
                </div>
              ) : (
                registeredPairs.map(({ reg, event }) => (
                  <div
                    key={reg.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 hover:bg-[var(--bg-hover)]/50 transition-colors"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <img
                        src={event.posterUrl}
                        alt=""
                        className="h-14 w-18 rounded-[10px] object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11.5px] font-medium text-[var(--accent-text)]">
                            {event.clubName}
                          </span>
                          <span className="text-[var(--text-tertiary)]">·</span>
                          <span className="font-mono-tabular text-[11.5px] text-[var(--text-secondary)]">
                            {reg.ticketTierName}
                          </span>
                        </div>
                        <Link
                          to={`/campus/events/${event.slug}`}
                          className="mt-0.5 block text-[15.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                        >
                          {event.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12.5px] text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" /> {event.displayDate} · {event.displayTime}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" /> {event.venueName}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openPassModal(reg.id)}
                      >
                        View Pass
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </Card>
          </section>

          {/* 3. Recommended Events */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4.5 w-4.5 text-[var(--accent)]" />
                <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                  Recommended for You
                </h2>
              </div>
              <Link
                to="/campus/explore"
                className="text-[13px] font-medium text-[var(--accent-text)] hover:underline"
              >
                Explore all
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {recommendedEvents.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          </section>
        </div>

        {/* Right Secondary Column (4 cols): Personal Calendar, Notifications, Activity */}
        <div className="lg:col-span-4 space-y-6">
          {/* Personal Event Calendar */}
          <Card padding="md" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                  Personal Calendar
                </h2>
              </div>
              <Link to="/campus/calendar" className="text-[12px] font-medium text-[var(--accent-text)] hover:underline">
                Month view
              </Link>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {WEEK_DATES.map((d) => {
                const count = registeredPairs.filter((p) => p.event.date === d.iso).length;
                const active = selectedDayIso === d.iso;
                return (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setSelectedDayIso(d.iso)}
                    className={[
                      'flex flex-col items-center rounded-[12px] border py-2 transition-all',
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]',
                    ].join(' ')}
                  >
                    <span className="text-[10.5px] font-medium">{d.day}</span>
                    <span className="mt-0.5 font-mono-tabular text-[14px] font-semibold text-[var(--text-primary)]">
                      {d.num}
                    </span>
                    <span
                      className={[
                        'mt-1 h-1.5 w-1.5 rounded-full',
                        count > 0 ? 'bg-[var(--accent)]' : 'bg-transparent',
                      ].join(' ')}
                    />
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[var(--border)] space-y-2">
              {personalDayEvents.length === 0 ? (
                <p className="py-3 text-center text-[13px] text-[var(--text-secondary)]">
                  No registered events on this date.
                </p>
              ) : (
                personalDayEvents.map(({ reg, event }) => (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between gap-3 rounded-[12px] bg-[var(--bg-subtle)]/60 p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                        {event.title}
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)]">
                        {event.startTime} · {event.venueName}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openPassModal(reg.id)}
                      className="text-[12px] font-semibold text-[var(--accent-text)] hover:underline shrink-0"
                    >
                      Pass
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Upcoming Deadlines (Courses, Hackathons, Case Challenges) */}
          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[var(--warning)]" />
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                  Upcoming Deadlines
                </h2>
              </div>
              <Badge tone="neutral">{deadlines.length}</Badge>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {deadlines.map((dl) => (
                <div key={dl.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={dl.urgent ? 'warning' : 'neutral'}>{dl.category}</Badge>
                    <span className="font-mono-tabular text-[11.5px] font-medium text-[var(--text-primary)]">
                      {dl.displayDue}
                    </span>
                  </div>
                  {dl.linkSlug ? (
                    <Link
                      to={`/campus/events/${dl.linkSlug}`}
                      className="block text-[13.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                    >
                      {dl.title}
                    </Link>
                  ) : (
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {dl.title}
                    </div>
                  )}
                  <div className="text-[12px] text-[var(--text-secondary)]">{dl.source}</div>
                </div>
              ))}
            </div>
          </Card>

          {/* Notifications */}
          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--accent)]" />
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                  Notifications
                </h2>
                {unreadNotificationsCount > 0 && (
                  <Badge tone="accent">{unreadNotificationsCount}</Badge>
                )}
              </div>
              {unreadNotificationsCount > 0 && (
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent-text)] hover:underline"
                >
                  <Check className="h-3 w-3" /> Read all
                </button>
              )}
            </div>

            <div className="divide-y divide-[var(--border)]">
              {notifications.slice(0, 4).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    if (n.linkTo) navigate(n.linkTo);
                  }}
                  className="flex w-full items-start gap-3 px-5 py-3.5 text-left hover:bg-[var(--bg-hover)]/60 transition-colors"
                >
                  <span
                    className={[
                      'mt-1.5 h-2 w-2 rounded-full shrink-0',
                      n.read ? 'bg-[var(--border-strong)]' : 'bg-[var(--accent)]',
                    ].join(' ')}
                  />
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">{n.title}</div>
                    <p className="mt-0.5 text-[12px] text-[var(--text-secondary)] line-clamp-2">
                      {n.body}
                    </p>
                    <span className="mt-1 block text-[11px] text-[var(--text-tertiary)]">
                      {n.timestamp}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </Card>

          {/* Recent Activity */}
          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-[var(--border)] px-5 py-4">
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)]">
                Recent Activity
              </h2>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {activities.slice(0, 4).map((act) => (
                <div key={act.id} className="flex items-start gap-3 px-5 py-3.5">
                  <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--accent)] shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      {act.title}
                    </div>
                    <div className="text-[12px] text-[var(--text-secondary)] truncate">
                      {act.subtitle}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-tertiary)]">
                      {act.timestamp}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
