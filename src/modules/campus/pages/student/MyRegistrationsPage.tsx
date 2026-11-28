import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Bookmark, CalendarPlus, CheckCircle2, MapPin, QrCode, Ticket } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EventCard } from '../../components/events/EventCard';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EventCardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import { downloadEventIcs } from '../../services/exportUtils';

type RegTab = 'upcoming' | 'checked_in' | 'saved' | 'cancelled';

export const MyRegistrationsPage: React.FC = () => {
  const {
    registrations,
    events,
    student,
    bookmarkedIds,
    openPassModal,
    cancelRegistration,
    pushToast,
    simulationMode,
    setSimulationMode,
  } = usePlatform();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<RegTab>('upcoming');

  const myRegs = registrations.filter((r) => r.studentId === student.regNo);
  const upcomingRegs = myRegs.filter(
    (r) => r.passStatus === 'confirmed' || r.passStatus === 'pending_payment'
  );
  const checkedInRegs = myRegs.filter((r) => r.passStatus === 'checked_in');
  const cancelledRegs = myRegs.filter((r) => r.passStatus === 'cancelled');
  const savedEvents = events.filter((e) => bookmarkedIds.includes(e.id));

  const tabs: { id: RegTab; label: string; count: number }[] = [
    { id: 'upcoming', label: 'Upcoming Passes', count: upcomingRegs.length },
    { id: 'checked_in', label: 'Attended', count: checkedInRegs.length },
    { id: 'saved', label: 'Saved', count: savedEvents.length },
    { id: 'cancelled', label: 'Cancelled', count: cancelledRegs.length },
  ];

  const listToRender =
    activeTab === 'upcoming'
      ? upcomingRegs
      : activeTab === 'checked_in'
      ? checkedInRegs
      : cancelledRegs;

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-6 sm:pt-10 pb-24 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            My Registrations & Passes
          </h1>
          <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
            Your Apple Wallet-style entry passes, saved bookmarks, and attendance log.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={() => navigate('/campus')}>
          Personal Dashboard
        </Button>
      </div>

      {/* Animated Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] pb-3">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={[
                'relative inline-flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-[13.5px] font-medium transition-colors',
                active
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
              ].join(' ')}
            >
              {active && (
                <motion.span
                  layoutId="reg-tabs-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 rounded-[10px] bg-[var(--bg-surface)] border border-[var(--border)] shadow-[var(--shadow-xs)] -z-10"
                />
              )}
              <span>{tab.label}</span>
              <span className="font-mono-tabular rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {simulationMode === 'loading' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
        </div>
      ) : simulationMode === 'error' ? (
        <ErrorState onRetry={() => setSimulationMode('normal')} />
      ) : activeTab === 'saved' ? (
        simulationMode === 'empty' || savedEvents.length === 0 ? (
          <EmptyState
            icon={<Bookmark className="h-5 w-5" />}
            title="No saved events yet"
            description="Bookmark workshops or cultural showcases while browsing to keep them handy here."
            actionLabel="Browse Events"
            onAction={() => {
              setSimulationMode('normal');
              navigate('/campus/explore');
            }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )
      ) : simulationMode === 'empty' || listToRender.length === 0 ? (
        <EmptyState
          icon={<Ticket className="h-5 w-5" />}
          title={
            activeTab === 'upcoming'
              ? 'No upcoming passes'
              : activeTab === 'checked_in'
              ? 'No attended events recorded yet'
              : 'No cancelled registrations'
          }
          description="Explore VIT Bhopal campus events and reserve your seat in seconds."
          actionLabel="Explore Events"
          onAction={() => {
            setSimulationMode('normal');
            navigate('/campus/explore');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {listToRender.map((reg) => {
            const event = events.find((e) => e.id === reg.eventId);
            if (!event) return null;

            return (
              <div
                key={reg.id}
                className="flex flex-col justify-between rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-sm)]"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={event.posterUrl}
                    alt=""
                    className="h-20 w-24 rounded-[12px] object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        tone={
                          reg.passStatus === 'checked_in'
                            ? 'accent'
                            : reg.passStatus === 'confirmed'
                            ? 'success'
                            : reg.passStatus === 'pending_payment'
                            ? 'warning'
                            : 'neutral'
                        }
                        dot
                      >
                        {reg.passStatus === 'checked_in'
                          ? 'Checked In'
                          : reg.passStatus === 'confirmed'
                          ? 'Confirmed'
                          : reg.passStatus === 'pending_payment'
                          ? 'Pending Payment'
                          : 'Cancelled'}
                      </Badge>
                      <span className="font-mono-tabular text-[12px] text-[var(--text-tertiary)]">
                        {reg.amountPaid === 0 ? 'Free' : `₹${reg.amountPaid}`}
                      </span>
                    </div>

                    <Link
                      to={`/campus/events/${event.slug}`}
                      className="mt-2 block text-[17px] font-semibold tracking-[-0.02em] text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                    >
                      {event.title}
                    </Link>

                    <div className="mt-1 text-[13px] text-[var(--text-secondary)] space-y-0.5">
                      <div>
                        {event.displayDate} · {event.displayTime}
                      </div>
                      <div className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {event.venueName}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
                    {reg.passCode}
                  </div>

                  {reg.passStatus !== 'cancelled' && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
                        onClick={() => {
                          downloadEventIcs(event, reg.passCode);
                          pushToast({ title: 'Calendar file downloaded', tone: 'success' });
                        }}
                      >
                        .ics
                      </Button>
                      {reg.passStatus === 'confirmed' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => cancelRegistration(reg.id)}
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={
                          reg.passStatus === 'checked_in' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <QrCode className="h-3.5 w-3.5" />
                          )
                        }
                        onClick={() => openPassModal(reg.id)}
                      >
                        Open Pass
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
