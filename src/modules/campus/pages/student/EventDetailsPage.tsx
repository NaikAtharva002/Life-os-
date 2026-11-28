import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import { downloadEventIcs } from '../../services/exportUtils';

export const EventDetailsPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    events,
    bookmarkedIds,
    toggleBookmark,
    getStudentRegistrationForEvent,
    openRegisterModal,
    openPassModal,
    cancelRegistration,
    pushToast,
  } = usePlatform();

  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const event = events.find((e) => e.slug === slug);

  if (!event) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-16">
        <EmptyState
          title="Event not found"
          description="This campus event link may have expired or been moved."
          actionLabel="Back to Discover"
          onAction={() => navigate('/campus')}
        />
      </div>
    );
  }

  const existingReg = getStudentRegistrationForEvent(event.id);
  const isSaved = bookmarkedIds.includes(event.id);
  const seatsLeft = Math.max(0, event.capacity - event.registeredCount);
  const fillPercent = Math.min(100, Math.round((event.registeredCount / event.capacity) * 100));

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      pushToast({ title: 'Event link copied to clipboard', tone: 'success' });
    } catch {
      pushToast({ title: 'Link ready to share', description: event.title, tone: 'default' });
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-4 sm:px-6 pt-5 sm:pt-8 pb-32 md:pb-20">
      {/* Top Action Row */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-[13.5px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Share2 className="h-3.5 w-3.5" />}
            onClick={handleShare}
          >
            Share
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              <Bookmark
                className={`h-3.5 w-3.5 ${isSaved ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
              />
            }
            onClick={() => toggleBookmark(event.id)}
          >
            {isSaved ? 'Saved' : 'Save'}
          </Button>
        </div>
      </div>

      {/* Immersive Event Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]"
      >
        <div className="aspect-[16/9] sm:aspect-[21/9] max-h-[440px] w-full overflow-hidden bg-[var(--bg-subtle)]">
          <img
            src={event.posterUrl}
            alt={event.title}
            className="h-full w-full object-cover"
          />
        </div>
      </motion.div>

      {/* Main Content + Sticky Desktop Registration Panel */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Editorial Column */}
        <div className="lg:col-span-8 space-y-10">
          {/* Header Block */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{event.category}</Badge>
              {event.isTeamEvent && (
                <Badge tone="neutral">
                  <Users className="h-3 w-3" /> {event.teamSizeLabel ?? 'Team Event'}
                </Badge>
              )}
              {event.status !== 'approved' && (
                <Badge tone="warning" dot>
                  Pending Institutional Approval
                </Badge>
              )}
            </div>

            <h1 className="text-[30px] sm:text-[42px] font-semibold tracking-[-0.03em] leading-[1.1] text-[var(--text-primary)]">
              {event.title}
            </h1>

            <p className="text-[16px] sm:text-[18px] leading-relaxed text-[var(--text-secondary)]">
              {event.tagline}
            </p>

            {/* Organizing Club Row */}
            <div className="inline-flex items-center gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2.5 shadow-[var(--shadow-xs)]">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[13px] font-semibold text-[var(--accent-text)]">
                {event.clubName.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <div className="text-[11.5px] text-[var(--text-tertiary)]">Organized by</div>
                <div className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--text-primary)]">
                  <span>{event.clubName}</span>
                  {event.clubVerified && (
                    <ShieldCheck className="h-4 w-4 text-[var(--accent)]" aria-label="Verified Club" />
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Key Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                <Calendar className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="text-[12px] text-[var(--text-tertiary)]">Date & Time</div>
                <div className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  {event.displayDate}
                </div>
                <div className="text-[13px] text-[var(--text-secondary)]">{event.displayTime}</div>
              </div>
            </div>

            <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--bg-subtle)] text-[var(--text-primary)] shrink-0">
                <MapPin className="h-4.5 w-4.5" />
              </div>
              <div>
                <div className="text-[12px] text-[var(--text-tertiary)]">Campus Venue</div>
                <div className="text-[14.5px] font-semibold text-[var(--text-primary)]">
                  {event.venueName}
                </div>
                <div className="text-[13px] text-[var(--text-secondary)]">
                  {event.venueZone} · VIT Bhopal
                </div>
              </div>
            </div>
          </div>

          {/* About the Event */}
          <section className="space-y-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
              About this event
            </h2>
            <p className="text-[15.5px] leading-[1.7] text-[var(--text-secondary)]">
              {event.about}
            </p>
            {event.highlights.length > 0 && (
              <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                  <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                  Highlights
                </div>
                <ul className="space-y-2">
                  {event.highlights.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[14px] text-[var(--text-secondary)]">
                      <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Schedule & Agenda */}
          {event.agenda.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Schedule & Agenda
              </h2>
              <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)]">
                {event.agenda.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6 p-4 sm:p-5"
                  >
                    <div className="font-mono-tabular text-[13px] font-semibold text-[var(--accent-text)] sm:w-32 shrink-0">
                      {slot.time}
                    </div>
                    <div className="space-y-1 flex-1">
                      <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                        {slot.title}
                      </div>
                      <p className="text-[13.5px] text-[var(--text-secondary)]">
                        {slot.description}
                      </p>
                      {(slot.speaker || slot.room) && (
                        <div className="pt-1 flex flex-wrap gap-3 text-[12px] text-[var(--text-tertiary)]">
                          {slot.speaker && <span>Speaker: {slot.speaker}</span>}
                          {slot.room && <span>Location: {slot.room}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Speakers & Artists */}
          {event.speakers.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Speakers & Artists
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {event.speakers.map((sp) => (
                  <div
                    key={sp.id}
                    className="flex items-start gap-3.5 rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[14px] font-semibold text-[var(--accent-text)] shrink-0">
                      {sp.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                        {sp.name}
                      </div>
                      <div className="text-[13px] text-[var(--text-secondary)]">
                        {sp.role} · {sp.organization}
                      </div>
                      <div className="mt-1.5 text-[12.5px] font-medium text-[var(--accent-text)]">
                        {sp.topic}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* FAQs */}
          {event.faqs.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Frequently Asked Questions
              </h2>
              <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] divide-y divide-[var(--border)] overflow-hidden">
                {event.faqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div key={faq.id}>
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <span className="text-[14.5px] font-medium text-[var(--text-primary)]">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 text-[var(--text-secondary)] shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="px-5 pb-4 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                              {faq.answer}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Rules */}
          {event.rules.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                Event Guidelines & Rules
              </h2>
              <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                {event.rules.map((rule, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-[14px] text-[var(--text-secondary)]">
                    <ShieldAlert className="h-4 w-4 text-[var(--text-tertiary)] shrink-0 mt-0.5" />
                    <span>{rule}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Desktop Sticky Registration Panel */}
        <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24">
          <div className="rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-md)] space-y-5">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[12px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                  Registration Fee
                </div>
                <div className="mt-1 font-mono-tabular text-[28px] font-semibold tracking-tight text-[var(--text-primary)]">
                  {event.price === 0 ? 'Free' : `₹${event.price}`}
                </div>
              </div>
              <Badge tone={seatsLeft > 20 ? 'success' : seatsLeft > 0 ? 'warning' : 'danger'} dot>
                {seatsLeft > 0 ? `${seatsLeft} seats left` : 'Full'}
              </Badge>
            </div>

            {/* Capacity Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[12px] text-[var(--text-secondary)]">
                <span>{event.registeredCount} registered</span>
                <span className="font-mono-tabular">{event.capacity} capacity</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                  style={{ width: `${fillPercent}%` }}
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-[12px] bg-[var(--bg-subtle)]/70 p-3.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5" /> Deadline
                </span>
                <span className="font-medium text-[var(--text-primary)]">{event.displayDeadline}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--text-secondary)]">Entry Requirement</span>
                <span className="font-medium text-[var(--text-primary)]">VITB Digital Pass</span>
              </div>
            </div>

            {existingReg ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 rounded-[12px] bg-[var(--success-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Confirmed · {existingReg.ticketTierName}</span>
                </div>
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  leftIcon={<Ticket className="h-4 w-4" />}
                  onClick={() => openPassModal(existingReg.id)}
                >
                  Open Digital Pass
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth
                    leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
                    onClick={() => {
                      downloadEventIcs(event, existingReg.passCode);
                      pushToast({ title: 'Calendar invite downloaded', tone: 'success' });
                    }}
                  >
                    Add .ics
                  </Button>
                  {!confirmCancel ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      fullWidth
                      onClick={() => setConfirmCancel(true)}
                    >
                      Cancel spot
                    </Button>
                  ) : (
                    <Button
                      variant="danger"
                      size="sm"
                      fullWidth
                      onClick={() => {
                        cancelRegistration(existingReg.id);
                        setConfirmCancel(false);
                      }}
                    >
                      Confirm cancel
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={event.status !== 'approved' || !event.registrationOpen || seatsLeft === 0}
                  onClick={() => openRegisterModal(event)}
                >
                  {event.status !== 'approved'
                    ? 'Pending Approval'
                    : seatsLeft === 0
                    ? 'Registration Full'
                    : 'Register Now'}
                </Button>
                <p className="text-center text-[12px] text-[var(--text-tertiary)]">
                  Instant QR Digital Pass issued upon confirmation
                </p>
              </div>
            )}

            <div className="border-t border-[var(--border)] pt-3.5 text-center">
              <Link
                to="/campus"
                className="text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
              >
                Manage all passes in Student Dashboard
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Fixed Bottom Register Bar on Mobile */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-50 border-t border-[var(--border)] bg-[var(--nav-bg)] backdrop-blur-lg px-4 py-3 shadow-[var(--shadow-lg)]">
        <div className="mx-auto flex max-w-[600px] items-center justify-between gap-4">
          <div>
            <div className="font-mono-tabular text-[18px] font-semibold text-[var(--text-primary)]">
              {event.price === 0 ? 'Free' : `₹${event.price}`}
            </div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              {existingReg ? 'Pass Confirmed' : `${seatsLeft} seats left`}
            </div>
          </div>

          {existingReg ? (
            <Button
              variant="primary"
              size="md"
              leftIcon={<Ticket className="h-4 w-4" />}
              onClick={() => openPassModal(existingReg.id)}
            >
              View Pass
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              disabled={event.status !== 'approved' || !event.registrationOpen || seatsLeft === 0}
              onClick={() => openRegisterModal(event)}
            >
              Register Now
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
