import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  Ticket,
  Calendar as CalendarIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EventCard } from '../../components/events/EventCard';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { EventCardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import { TODAY_ISO } from '../../data/seedCatalog';
import type { EventItem } from '../../types/domain';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionTo?: string;
  actionLabel?: string;
  onPrev?: () => void;
  onNext?: () => void;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actionTo,
  actionLabel = 'View all',
  onPrev,
  onNext,
}) => (
  <div className="flex items-end justify-between gap-4 mb-5">
    <div>
      <h2 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{subtitle}</p>
      )}
    </div>
    <div className="flex items-center gap-2 shrink-0">
      {onPrev && onNext && (
        <div className="hidden sm:flex items-center gap-1.5 mr-1">
          <button
            type="button"
            onClick={onPrev}
            aria-label={`Scroll ${title} left`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label={`Scroll ${title} right`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
      {actionTo && (
        <Link
          to={actionTo}
          className="inline-flex items-center gap-1 text-[13.5px] font-medium text-[var(--accent-text)] hover:underline"
        >
          {actionLabel}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  </div>
);

const HorizontalCarousel: React.FC<{ events: EventItem[]; title: string; subtitle?: string; actionTo?: string }> = ({
  events,
  title,
  subtitle,
  actionTo,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollBy = (offset: number) => {
    scrollRef.current?.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <section>
      <SectionHeader
        title={title}
        subtitle={subtitle}
        actionTo={actionTo}
        onPrev={() => scrollBy(-340)}
        onNext={() => scrollBy(340)}
      />
      <div
        ref={scrollRef}
        className="flex gap-5 overflow-x-auto pb-2 snap-x snap-mandatory no-scrollbar"
      >
        {events.map((event) => (
          <EventCard key={event.id} event={event} variant="carousel" />
        ))}
      </div>
    </section>
  );
};

export const DiscoverPage: React.FC = () => {
  const {
    approvedEvents,
    studentRegistrations,
    openPassModal,
    simulationMode,
    setSimulationMode,
  } = usePlatform();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/campus/explore');
  };

  const quickSuggestions = searchQuery.trim()
    ? approvedEvents
        .filter(
          (ev) =>
            ev.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            ev.clubName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            ev.category.toLowerCase().includes(searchQuery.toLowerCase())
        )
        .slice(0, 4)
    : [];

  const featuredEvents = approvedEvents.filter((e) => e.featured).slice(0, 3);
  const happeningToday = approvedEvents.filter((e) => e.date === TODAY_ISO);
  const thisWeekend = approvedEvents.filter((e) =>
    ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-02', '2026-12-04'].includes(e.date)
  );
  const trendingCampus = approvedEvents.filter((e) => e.trending);
  const technicalEvents = approvedEvents.filter((e) => e.category === 'Technical');
  const culturalEvents = approvedEvents.filter(
    (e) => e.category === 'Cultural' || e.category === 'Literary'
  );
  const workshopEvents = approvedEvents.filter(
    (e) => e.category === 'Workshop' || e.category === 'Design & Media'
  );
  const myUpcomingEvents = studentRegistrations
    .map((reg) => ({
      reg,
      event: approvedEvents.find((e) => e.id === reg.eventId),
    }))
    .filter((item): item is { reg: typeof item.reg; event: EventItem } => Boolean(item.event));

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-5 sm:pt-8 pb-24 space-y-14 sm:space-y-16">
      {/* Editorial Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1 text-[12.5px] font-medium text-[var(--text-secondary)] shadow-[var(--shadow-xs)]">
            <span className="h-2 w-2 rounded-full bg-[var(--success)]" />
            <span>VIT Bhopal Campus · {approvedEvents.length} Live Events</span>
          </div>

          <h1 className="text-[36px] sm:text-[48px] lg:text-[54px] font-semibold tracking-[-0.035em] leading-[1.06] text-[var(--text-primary)]">
            Something exciting is happening on campus.
          </h1>

          <p className="max-w-xl text-[16px] sm:text-[18px] leading-[1.55] text-[var(--text-secondary)]">
            Discover events, meet people, explore opportunities and make your campus experience unforgettable.
          </p>

          {/* Hero Search Bar */}
          <div className="relative max-w-xl">
            <form
              onSubmit={handleHeroSearch}
              className={[
                'flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-[16px] border bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-md)] transition-all',
                searchFocused
                  ? 'border-[var(--accent)] ring-4 ring-[var(--accent-soft)]'
                  : 'border-[var(--border)]',
              ].join(' ')}
            >
              <div className="flex flex-1 items-center gap-2.5 px-2.5 h-11">
                <Search className="h-4.5 w-4.5 text-[var(--text-tertiary)] shrink-0" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Find events, workshops, hackathons..."
                  aria-label="Search campus events"
                  className="w-full bg-transparent text-[14.5px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                />
              </div>
              <Button type="submit" variant="primary" size="lg" className="sm:shrink-0">
                Explore Events
              </Button>
            </form>

            {searchFocused && quickSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-2 z-30 rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-lg)]">
                {quickSuggestions.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onMouseDown={() => navigate(`/campus/events/${ev.slug}`)}
                    className="flex w-full items-center gap-3 rounded-[10px] p-2 text-left hover:bg-[var(--bg-subtle)] transition-colors"
                  >
                    <img
                      src={ev.posterUrl}
                      alt=""
                      className="h-10 w-14 rounded-[8px] object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                        {ev.title}
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)] truncate">
                        {ev.displayDate} · {ev.venueName}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[12.5px] text-[var(--text-tertiary)] mr-1">Popular:</span>
            {(['Technical', 'Cultural', 'Workshop', 'Design & Media'] as const).map((cat) => (
              <Link
                key={cat}
                to={`/explore?cat=${encodeURIComponent(cat)}`}
                className="rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1 text-[12.5px] font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors"
              >
                {cat}
              </Link>
            ))}
          </div>
        </motion.div>

        {/* Right Editorial Campus Photograph */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6"
        >
          <div className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]">
            <div className="aspect-[4/3] overflow-hidden">
              <img
                src="/images/campus/hero-campus.jpg"
                alt="Students collaborating at the VIT Bhopal sandstone amphitheater plaza"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-[var(--border)] bg-[var(--bg-surface)] px-5 py-3.5">
              <div className="min-w-0">
                <div className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                  Next on Campus · Today 5:30 PM
                </div>
                <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                  Tech Frenzy (Expo) — samVITya&apos;26 Kickoff
                </div>
              </div>
              <Link
                to="/campus/events/tech-frenzy-samvitya-kickoff"
                className="inline-flex items-center gap-1 rounded-[10px] bg-[var(--accent-soft)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--accent-text)] hover:brightness-95 transition-all shrink-0"
              >
                Details <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* State Simulator Handling (Loading / Error / Empty) */}
      {simulationMode === 'loading' ? (
        <section className="space-y-6">
          <SectionHeader title="Featured on Campus" subtitle="Curated highlights from VIT Bhopal clubs" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>
        </section>
      ) : simulationMode === 'error' ? (
        <ErrorState onRetry={() => setSimulationMode('normal')} />
      ) : simulationMode === 'empty' ? (
        <EmptyState
          title="No campus events scheduled right now"
          description="Check back soon or reset the view state to explore upcoming VIT Bhopal club events."
          actionLabel="Restore Live Events"
          onAction={() => setSimulationMode('normal')}
        />
      ) : (
        <>
          {/* Featured Events */}
          <section>
            <SectionHeader
              title="Featured Events"
              subtitle="Flagship hackathons, twilight concerts, and keynotes across VIT Bhopal"
              actionTo="/campus/explore"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredEvents.map((event) => (
                <EventCard key={event.id} event={event} variant="featured" />
              ))}
            </div>
          </section>

          {/* 1. Happening Today */}
          <section>
            <SectionHeader
              title="Happening Today"
              subtitle="Friday, Nov 27 · AB1 Auditorium, AB2 Parking & Myntra 7 PM Deadline"
              actionTo="/campus/explore?time=today"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {happeningToday.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>

          {/* 2. This Weekend */}
          <section>
            <SectionHeader
              title="This Weekend & Coming Up"
              subtitle="IDP Virtual Fair (Nov 28), Health Hackathon 3.0 & Cranfield Aerospace"
              actionTo="/campus/explore?time=weekend"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {thisWeekend.slice(0, 3).map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>

          {/* 3. Trending on Campus */}
          <HorizontalCarousel
            title="Trending on Campus"
            subtitle="Fastest-filling events this week"
            actionTo="/campus/explore?sort=popular"
            events={trendingCampus}
          />

          {/* 4. Technical Events */}
          <section>
            <SectionHeader
              title="Technical Events"
              subtitle="Buildathons, AI systems, and engineering symposiums"
              actionTo="/campus/explore?cat=Technical"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {technicalEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>

          {/* 5. Cultural & Entertainment */}
          <HorizontalCarousel
            title="Cultural & Entertainment"
            subtitle="Amphitheatre music, film nights, and spoken word"
            actionTo="/campus/explore?cat=Cultural"
            events={culturalEvents}
          />

          {/* 6. Workshops & Learning */}
          <section>
            <SectionHeader
              title="Workshops & Learning"
              subtitle="Hands-on sessions in design engineering, robotics, and systems"
              actionTo="/campus/explore?cat=Workshop"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {workshopEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </section>

          {/* 7. Your Upcoming Events */}
          <section>
            <SectionHeader
              title="Your Upcoming Events"
              subtitle="Confirmed passes and upcoming sessions on your personal schedule"
              actionTo="/campus"
              actionLabel="Open dashboard"
            />
            {myUpcomingEvents.length === 0 ? (
              <EmptyState
                icon={<CalendarIcon className="h-5 w-5" />}
                title="No upcoming passes yet"
                description="Register for a campus event to see your Digital Pass and personalized timeline here."
                actionLabel="Browse Events"
                onAction={() => navigate('/campus/explore')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {myUpcomingEvents.slice(0, 3).map(({ reg, event }) => (
                  <div
                    key={reg.id}
                    className="flex flex-col justify-between rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-sm)]"
                  >
                    <div className="flex items-start gap-3.5">
                      <img
                        src={event.posterUrl}
                        alt=""
                        className="h-16 w-16 rounded-[12px] object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <Badge
                          tone={reg.passStatus === 'checked_in' ? 'accent' : 'success'}
                          dot
                        >
                          {reg.passStatus === 'checked_in' ? 'Checked In' : 'Confirmed Pass'}
                        </Badge>
                        <Link
                          to={`/campus/events/${event.slug}`}
                          className="mt-1.5 block text-[15px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                        >
                          {event.title}
                        </Link>
                        <p className="text-[12.5px] text-[var(--text-secondary)] truncate">
                          {event.displayDate} · {event.venueName}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11.5px] text-[var(--text-tertiary)]">
                        {reg.passCode}
                      </span>
                      <Button
                        variant="subtle"
                        size="sm"
                        leftIcon={<Ticket className="h-3.5 w-3.5" />}
                        onClick={() => openPassModal(reg.id)}
                      >
                        Digital Pass
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Subtle Workspace Footer */}
      <footer className="border-t border-[var(--border)] pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[13px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--accent)]" />
          <span className="font-medium text-[var(--text-primary)]">VITB Events</span>
          <span>· VIT Bhopal University Campus Platform</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/campus" className="hover:text-[var(--text-primary)] transition-colors">
            Student Dashboard
          </Link>
          <Link to="/campus/club" className="hover:text-[var(--text-primary)] transition-colors">
            Club Command Center
          </Link>
          <Link to="/campus/admin" className="hover:text-[var(--text-primary)] transition-colors">
            University Administration
          </Link>
        </div>
      </footer>
    </div>
  );
};
