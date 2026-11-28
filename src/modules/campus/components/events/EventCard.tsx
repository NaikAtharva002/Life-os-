import React from 'react';
import { motion } from 'framer-motion';
import { Bookmark, Calendar, CheckCircle2, MapPin, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePlatform } from '../../context/PlatformContext';
import type { EventItem } from '../../types/domain';
import { Button } from '../ui/Button';

interface EventCardProps {
  event: EventItem;
  variant?: 'featured' | 'standard' | 'carousel';
}

export const EventCard: React.FC<EventCardProps> = ({ event, variant = 'standard' }) => {
  const {
    bookmarkedIds,
    toggleBookmark,
    getStudentRegistrationForEvent,
    openRegisterModal,
    openPassModal,
  } = usePlatform();

  const existingReg = getStudentRegistrationForEvent(event.id);
  const isSaved = bookmarkedIds.includes(event.id);
  const seatsLeft = Math.max(0, event.capacity - event.registeredCount);
  const isAlmostFull = seatsLeft > 0 && seatsLeft <= Math.max(25, Math.round(event.capacity * 0.15));

  const handleActionClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (existingReg) {
      openPassModal(existingReg.id);
    } else {
      openRegisterModal(event);
    }
  };

  const handleBookmarkClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleBookmark(event.id);
  };

  if (variant === 'featured') {
    return (
      <motion.article
        whileHover={{ y: -3 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="group relative flex flex-col overflow-hidden rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)] transition-all duration-200"
      >
        <Link to={`/campus/events/${event.slug}`} className="block relative aspect-[16/10] overflow-hidden bg-[var(--bg-subtle)]">
          <img
            src={event.posterUrl}
            alt={event.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.035]"
          />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
            <span className="rounded-full bg-white/92 dark:bg-[#14161C]/90 backdrop-blur-md px-3 py-1 text-[12px] font-medium text-[var(--text-primary)] shadow-sm">
              {event.category}
            </span>
            <button
              type="button"
              onClick={handleBookmarkClick}
              aria-label={isSaved ? 'Remove bookmark' : 'Save event'}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/92 dark:bg-[#14161C]/90 backdrop-blur-md text-[var(--text-primary)] shadow-sm transition-transform active:scale-90"
            >
              <Bookmark
                className={`h-4 w-4 ${isSaved ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
              />
            </button>
          </div>
        </Link>

        <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2 text-[12.5px] font-medium text-[var(--text-secondary)]">
              <span className="truncate">{event.clubName}</span>
              <span className="font-mono-tabular shrink-0 text-[var(--text-primary)]">
                {event.price === 0 ? 'Free' : `₹${event.price}`}
              </span>
            </div>

            <Link to={`/campus/events/${event.slug}`} className="mt-2 block">
              <h3 className="text-[20px] sm:text-[22px] font-semibold tracking-[-0.025em] leading-[1.24] text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                {event.title}
              </h3>
            </Link>
            <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)] line-clamp-2">
              {event.tagline}
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-[13px] text-[var(--text-secondary)]">
              <div className="flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
                <Calendar className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>{event.displayDate}</span>
                <span className="text-[var(--text-tertiary)]">·</span>
                <span className="text-[var(--text-secondary)] font-normal">{event.displayTime}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[var(--text-tertiary)] shrink-0" />
                <span className="truncate max-w-[230px]">{event.venueName}</span>
              </div>
            </div>

            {existingReg ? (
              <Button
                variant="subtle"
                size="sm"
                leftIcon={<Ticket className="h-3.5 w-3.5" />}
                onClick={handleActionClick}
              >
                View Pass
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                disabled={!event.registrationOpen || seatsLeft === 0}
                onClick={handleActionClick}
              >
                {seatsLeft === 0 ? 'Waitlist' : 'Register'}
              </Button>
            )}
          </div>
        </div>
      </motion.article>
    );
  }

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={[
        'group flex flex-col overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-sm)] hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-md)] transition-all duration-200',
        variant === 'carousel' ? 'w-[288px] sm:w-[316px] shrink-0 snap-start' : 'w-full',
      ].join(' ')}
    >
      <Link
        to={`/campus/events/${event.slug}`}
        className="relative aspect-[16/10] overflow-hidden bg-[var(--bg-subtle)]"
      >
        <img
          src={event.posterUrl}
          alt={event.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
        />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <span className="rounded-full bg-white/92 dark:bg-[#14161C]/90 backdrop-blur-md px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--text-primary)] shadow-xs">
            {event.category}
          </span>
          <button
            type="button"
            onClick={handleBookmarkClick}
            aria-label={isSaved ? 'Remove bookmark' : 'Save event'}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/92 dark:bg-[#14161C]/90 backdrop-blur-md text-[var(--text-primary)] shadow-xs transition-transform active:scale-90"
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${isSaved ? 'fill-[var(--accent)] text-[var(--accent)]' : ''}`}
            />
          </button>
        </div>
        {isAlmostFull && !existingReg && (
          <div className="absolute bottom-2.5 left-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 dark:bg-[#14161C]/92 backdrop-blur-md px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--warning)] shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--warning)]" />
              {seatsLeft} seats left
            </span>
          </div>
        )}
        {existingReg && (
          <div className="absolute bottom-2.5 left-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 dark:bg-[#14161C]/92 backdrop-blur-md px-2.5 py-0.5 text-[11.5px] font-semibold text-[var(--success)] shadow-xs">
              <CheckCircle2 className="h-3 w-3" /> Registered
            </span>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
            <span className="truncate font-medium">{event.clubName}</span>
            <span className="font-mono-tabular shrink-0 font-medium text-[var(--text-primary)]">
              {event.price === 0 ? 'Free' : `₹${event.price}`}
            </span>
          </div>
          <Link to={`/campus/events/${event.slug}`} className="mt-1.5 block">
            <h3 className="text-[16px] font-semibold tracking-[-0.02em] leading-[1.3] text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors line-clamp-2">
              {event.title}
            </h3>
          </Link>
        </div>

        <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
          <div className="min-w-0 text-[12px] text-[var(--text-secondary)] space-y-0.5">
            <div className="font-medium text-[var(--text-primary)] truncate">
              {event.displayDate} · {event.startTime}
            </div>
            <div className="truncate">{event.venueName}</div>
          </div>

          <Button
            variant={existingReg ? 'subtle' : 'secondary'}
            size="sm"
            onClick={handleActionClick}
            className="shrink-0"
          >
            {existingReg ? 'Pass' : 'Register'}
          </Button>
        </div>
      </div>
    </motion.article>
  );
};
