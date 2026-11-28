import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';
import type { EventCategory, EventItem } from '../../types/domain';

const POSTER_PRESETS = [
  { label: 'Hackathon Hall', url: '/images/campus/event-hackathon.jpg' },
  { label: 'Auditorium Keynote', url: '/images/campus/event-ai-summit.jpg' },
  { label: 'Design Studio', url: '/images/campus/event-design-workshop.jpg' },
  { label: 'Robotics Lab', url: '/images/campus/event-robotics.jpg' },
  { label: 'Amphitheatre Night', url: '/images/campus/event-cultural-night.jpg' },
  { label: 'Courtyard Mic', url: '/images/campus/event-openmic.jpg' },
];

const STEPS = [
  'Essentials',
  'Schedule & Venue',
  'Tickets & Capacity',
  'Agenda & Speakers',
  'Review & Submit',
];

export const ClubCreateEventPage: React.FC = () => {
  const { activeClub, venues, events, createClubEvent, pushToast } = usePlatform();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [category, setCategory] = useState<EventCategory>('Technical');
  const [posterUrl, setPosterUrl] = useState(POSTER_PRESETS[0].url);
  const [about, setAbout] = useState('');

  const [date, setDate] = useState('2026-12-08');
  const [startTime, setStartTime] = useState('15:00');
  const [endTime, setEndTime] = useState('18:00');
  const [venueId, setVenueId] = useState(venues[0].id);

  const [price, setPrice] = useState(0);
  const [capacity, setCapacity] = useState(180);
  const [isTeamEvent, setIsTeamEvent] = useState(false);
  const [budgetRequested, setBudgetRequested] = useState(12000);

  const [agendaItems, setAgendaItems] = useState([
    { time: '03:00 PM', title: 'Check-in & Opening Remarks', description: 'Welcome and briefing.' },
  ]);
  const [speakerName, setSpeakerName] = useState('Dr. Kavita Deshmukh');
  const [speakerRole, setSpeakerRole] = useState('Faculty Advisor · School of Computing');

  const selectedVenue = venues.find((v) => v.id === venueId) ?? venues[0];

  // Live venue conflict check
  const conflictMatch = useMemo(() => {
    const toMins = (t: string) => {
      const [h = '0', m = '0'] = t.split(':');
      return Number(h) * 60 + Number(m);
    };
    return events.find((e) => {
      if (e.status === 'rejected' || e.status === 'draft') return false;
      if (e.venueId !== venueId || e.date !== date) return false;
      return toMins(startTime) < toMins(e.endTime) && toMins(e.startTime) < toMins(endTime);
    });
  }, [date, endTime, events, startTime, venueId]);

  const validateCurrentStep = () => {
    if (step === 0) {
      if (!title.trim() || !tagline.trim()) {
        pushToast({ title: 'Enter an event title and tagline', tone: 'warning' });
        return false;
      }
    }
    if (step === 1) {
      if (startTime >= endTime) {
        pushToast({ title: 'End time must be after start time', tone: 'warning' });
        return false;
      }
    }
    if (step === 2) {
      if (capacity < 10) {
        pushToast({ title: 'Capacity must be at least 10 participants', tone: 'warning' });
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const formatDisplayDate = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

  const handleSubmit = (asDraft: boolean) => {
    const slugBase = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const created: EventItem = {
      id: `evt-${Date.now()}`,
      slug: `${slugBase || 'vitb-event'}-${Math.floor(Math.random() * 900 + 100)}`,
      title: title.trim() || 'Untitled Campus Event',
      tagline: tagline.trim() || 'Student-led campus workshop at VIT Bhopal.',
      category,
      clubId: activeClub.id,
      clubName: activeClub.name,
      clubVerified: activeClub.verified,
      posterUrl,
      date,
      startTime,
      endTime,
      displayDate: formatDisplayDate(date),
      displayTime: `${startTime} – ${endTime}`,
      venueId,
      venueName: selectedVenue.name,
      venueZone: selectedVenue.building,
      registrationDeadline: date,
      displayDeadline: `${formatDisplayDate(date)} · Morning`,
      price: Number(price) || 0,
      capacity: Number(capacity) || 120,
      registeredCount: 0,
      checkedInCount: 0,
      featured: false,
      trending: false,
      isTeamEvent,
      teamSizeLabel: isTeamEvent ? 'Teams of 2–4' : undefined,
      status: asDraft ? 'draft' : 'pending',
      registrationOpen: false,
      about:
        about.trim() ||
        'Created via the VITB Club Command Center. Join peers across schools for an interactive session at VIT Bhopal.',
      highlights: ['VIT Bhopal official digital QR pass entry', 'Attendance credit logged at check-in'],
      agenda: agendaItems.map((a, i) => ({ id: `ag-new-${i}`, ...a })),
      speakers: speakerName.trim()
        ? [
            {
              id: 'sp-new-1',
              name: speakerName.trim(),
              role: speakerRole.trim() || 'Speaker',
              organization: activeClub.shortName,
              topic: title.trim() || 'Keynote Session',
              initials: speakerName
                .trim()
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase(),
            },
          ]
        : [],
      faqs: [
        {
          id: 'fq-new-1',
          question: 'Do I need to carry my student ID?',
          answer: 'Yes, carry your VIT Bhopal ID along with your Digital Pass QR.',
        },
      ],
      rules: ['Present your confirmed Digital Pass at the venue gate 15 minutes prior.'],
      budgetRequested,
      submittedAt: 'Just now',
      tags: [category, activeClub.shortName],
    };

    createClubEvent(created);
    navigate('/campus/club/events');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
          Create Campus Event
        </h1>
        <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
          Design your event page and submit venue details for institutional approval.
        </p>
      </div>

      {/* Progress Stepper */}
      <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)]">
        <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          {STEPS.map((label, idx) => {
            const done = idx < step;
            const current = idx === step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx < step && setStep(idx)}
                className="flex items-center gap-2.5 shrink-0 text-left"
              >
                <span
                  className={[
                    'flex h-7 w-7 items-center justify-center rounded-full font-mono-tabular text-[12px] font-semibold transition-colors',
                    done
                      ? 'bg-[var(--success)] text-white'
                      : current
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-tertiary)]',
                  ].join(' ')}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span
                  className={[
                    'text-[13px] font-medium',
                    current ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]',
                  ].join(' ')}
                >
                  {label}
                </span>
                {idx < STEPS.length - 1 && (
                  <span className="hidden md:block h-px w-8 bg-[var(--border)] mx-1" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Area */}
        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              {step === 0 && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[var(--text-primary)]">
                      Event Title
                    </label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Spatial Web & Three.js Jam"
                      className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[var(--text-primary)]">
                      Short Tagline
                    </label>
                    <input
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="One concise sentence explaining why students should attend"
                      className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Category
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as EventCategory)}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        {(
                          [
                            'Technical',
                            'Cultural',
                            'Workshop',
                            'Design & Media',
                            'Sports & Esports',
                            'Literary',
                          ] as EventCategory[]
                        ).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Poster Artwork
                      </label>
                      <select
                        value={posterUrl}
                        onChange={(e) => setPosterUrl(e.target.value)}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        {POSTER_PRESETS.map((p) => (
                          <option key={p.url} value={p.url}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[var(--text-primary)]">
                      About the Event
                    </label>
                    <textarea
                      rows={4}
                      value={about}
                      onChange={(e) => setAbout(e.target.value)}
                      placeholder="Describe what attendees will build, learn, or experience..."
                      className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-3.5 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[var(--text-primary)]">
                      Campus Venue
                    </label>
                    <select
                      value={venueId}
                      onChange={(e) => setVenueId(e.target.value)}
                      className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    >
                      {venues.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} (Cap: {v.capacity})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">Date</label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Start Time
                      </label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        End Time
                      </label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>

                  {conflictMatch ? (
                    <div className="flex items-start gap-2.5 rounded-[12px] border border-[var(--warning)]/40 bg-[var(--warning-soft)] p-3.5 text-[13px] text-[var(--warning)]">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Venue overlap detected:</span>{' '}
                        {conflictMatch.title} ({conflictMatch.startTime}–{conflictMatch.endTime}) is
                        scheduled in {selectedVenue.name} on {formatDisplayDate(date)}.
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-[12px] bg-[var(--success-soft)] p-3.5 text-[13px] font-medium text-[var(--success)]">
                      <CheckCircle2 className="h-4 w-4" />
                      {selectedVenue.name} is free during this slot.
                    </div>
                  )}
                </>
              )}

              {step === 2 && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Ticket Price (₹ · 0 for Free)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={price}
                        onChange={(e) => setPrice(Number(e.target.value))}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 font-mono-tabular text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Seat Capacity (Max {selectedVenue.capacity})
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={selectedVenue.capacity}
                        value={capacity}
                        onChange={(e) => setCapacity(Number(e.target.value))}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 font-mono-tabular text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[13px] font-medium text-[var(--text-primary)]">
                      Requested Institutional Budget (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={budgetRequested}
                      onChange={(e) => setBudgetRequested(Number(e.target.value))}
                      className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 font-mono-tabular text-[14px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                  <label className="flex items-center gap-2.5 rounded-[12px] border border-[var(--border)] p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isTeamEvent}
                      onChange={(e) => setIsTeamEvent(e.target.checked)}
                      className="rounded accent-[var(--accent)]"
                    />
                    <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                      Require team / squad registration (2–4 members)
                    </span>
                  </label>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Agenda Blocks
                      </label>
                      <Button
                        variant="subtle"
                        size="sm"
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                        onClick={() =>
                          setAgendaItems((prev) => [
                            ...prev,
                            { time: '04:30 PM', title: 'Hands-on Breakout', description: 'Interactive lab.' },
                          ])
                        }
                      >
                        Add slot
                      </Button>
                    </div>
                    {agendaItems.map((slot, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-[12px] border border-[var(--border)] p-3"
                      >
                        <input
                          value={slot.time}
                          onChange={(e) => {
                            const copy = [...agendaItems];
                            copy[idx].time = e.target.value;
                            setAgendaItems(copy);
                          }}
                          className="sm:col-span-3 h-9 rounded-[9px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 font-mono-tabular text-[13px]"
                        />
                        <input
                          value={slot.title}
                          onChange={(e) => {
                            const copy = [...agendaItems];
                            copy[idx].title = e.target.value;
                            setAgendaItems(copy);
                          }}
                          className="sm:col-span-8 h-9 rounded-[9px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-[13px]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setAgendaItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove agenda item"
                          className="sm:col-span-1 flex items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border)]">
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Primary Speaker / Host
                      </label>
                      <input
                        value={speakerName}
                        onChange={(e) => setSpeakerName(e.target.value)}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[13px] font-medium text-[var(--text-primary)]">
                        Role / Affiliation
                      </label>
                      <input
                        value={speakerRole}
                        onChange={(e) => setSpeakerRole(e.target.value)}
                        className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px]"
                      />
                    </div>
                  </div>
                </>
              )}

              {step === 4 && (
                <div className="space-y-4">
                  <div className="rounded-[14px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-4 space-y-2 text-[13.5px]">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Event Title</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {title || 'Untitled Event'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Schedule</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {formatDisplayDate(date)} · {startTime} – {endTime}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Venue</span>
                      <span className="font-medium text-[var(--text-primary)]">{selectedVenue.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Fee & Capacity</span>
                      <span className="font-mono-tabular font-medium text-[var(--text-primary)]">
                        {price === 0 ? 'Free' : `₹${price}`} · {capacity} seats
                      </span>
                    </div>
                  </div>

                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                    Submitting routes this proposal to the Office of Student Welfare Approval Queue.
                    Once approved, it publishes immediately to Student Discover.
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center justify-between pt-4 border-t border-[var(--border)]">
            <Button
              variant="secondary"
              size="sm"
              disabled={step === 0}
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Previous
            </Button>

            {step < STEPS.length - 1 ? (
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={handleNext}
              >
                Continue
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => handleSubmit(true)}>
                  Save Draft
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={() => handleSubmit(false)}
                >
                  Submit for Approval
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Live Student Card Preview */}
        <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-20">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
            Live Discover Card Preview
          </div>
          <div className="overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]">
            <div className="relative aspect-[16/10] bg-[var(--bg-subtle)]">
              <img src={posterUrl} alt="" className="h-full w-full object-cover" />
              <div className="absolute top-3 left-3">
                <span className="rounded-full bg-white/92 dark:bg-[#14161C]/90 px-3 py-1 text-[12px] font-medium text-[var(--text-primary)]">
                  {category}
                </span>
              </div>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
                <span className="font-medium">{activeClub.name}</span>
                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                  {price === 0 ? 'Free' : `₹${price}`}
                </span>
              </div>
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                {title.trim() || 'Your Event Title'}
              </h3>
              <p className="text-[13.5px] text-[var(--text-secondary)]">
                {tagline.trim() || 'Add a concise tagline to preview how students see your event.'}
              </p>
              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-[12.5px] text-[var(--text-secondary)]">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
                    <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                    {formatDisplayDate(date)} · {startTime}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {selectedVenue.name}
                  </div>
                </div>
                <Badge tone="neutral">{capacity} seats</Badge>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
