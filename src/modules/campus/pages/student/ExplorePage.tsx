import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { EventCard } from '../../components/events/EventCard';
import { Button } from '../../components/ui/Button';
import { EventCardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import { TODAY_ISO } from '../../data/seedCatalog';
import type { EventCategory } from '../../types/domain';

const CATEGORIES: ('All' | EventCategory)[] = [
  'All',
  'Technical',
  'Cultural',
  'Workshop',
  'Design & Media',
  'Sports & Esports',
  'Literary',
];

export const ExplorePage: React.FC = () => {
  const { approvedEvents, simulationMode, setSimulationMode } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') ?? '';
  const initialCat = (searchParams.get('cat') as 'All' | EventCategory) || 'All';
  const initialTime = (searchParams.get('time') as 'all' | 'today' | 'weekend' | 'december') || 'all';
  const initialSort = (searchParams.get('sort') as 'recommended' | 'soonest' | 'popular') || 'recommended';

  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<'All' | EventCategory>(
    CATEGORIES.includes(initialCat) ? initialCat : 'All'
  );
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'weekend' | 'december'>(initialTime);
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'recommended' | 'soonest' | 'popular'>(initialSort);

  const resetFilters = () => {
    setQuery('');
    setCategory('All');
    setTimeFilter('all');
    setPriceFilter('all');
    setSortBy('recommended');
    setSearchParams({});
  };

  const hasActiveFilters =
    query.trim() !== '' ||
    category !== 'All' ||
    timeFilter !== 'all' ||
    priceFilter !== 'all';

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = approvedEvents.filter((ev) => {
      if (category !== 'All' && ev.category !== category) return false;
      if (timeFilter === 'today' && ev.date !== TODAY_ISO) return false;
      if (
        timeFilter === 'weekend' &&
        !['2026-11-28', '2026-11-29', '2026-12-05', '2026-12-06'].includes(ev.date)
      )
        return false;
      if (timeFilter === 'december' && !ev.date.startsWith('2026-12')) return false;
      if (priceFilter === 'free' && ev.price !== 0) return false;
      if (priceFilter === 'paid' && ev.price === 0) return false;
      if (q) {
        const hay = `${ev.title} ${ev.tagline} ${ev.clubName} ${ev.venueName} ${ev.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'soonest') return a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);
      if (sortBy === 'popular') return b.registeredCount - a.registeredCount;
      return Number(b.featured) - Number(a.featured) || a.date.localeCompare(b.date);
    });
  }, [approvedEvents, category, priceFilter, query, sortBy, timeFilter]);

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-6 sm:pt-10 pb-24 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.03em] text-[var(--text-primary)]">
            Explore Campus Events
          </h1>
          <p className="mt-1 text-[15px] text-[var(--text-secondary)]">
            Filter upcoming workshops, hackathons, cultural showcases, and sports tournaments at VIT Bhopal.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-[300px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-tertiary)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, club, venue..."
              aria-label="Filter events"
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] pl-10 pr-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] focus:outline-none shadow-[var(--shadow-xs)]"
            />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-[16px] border border-[var(--border)] bg-[var(--bg-surface)] p-4 shadow-[var(--shadow-xs)] space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={[
                  'rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all',
                  active
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                ].join(' ')}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border)]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-tertiary)] mr-1">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Filters:
            </span>

            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as typeof timeFilter)}
              aria-label="Filter by date"
              className="h-8 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="all">Any date</option>
              <option value="today">Happening today</option>
              <option value="weekend">This weekend</option>
              <option value="december">December</option>
            </select>

            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as typeof priceFilter)}
              aria-label="Filter by price"
              className="h-8 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="all">Free & Paid</option>
              <option value="free">Free entry</option>
              <option value="paid">Paid pass</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort events"
              className="h-8 rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-[12.5px] font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="recommended">Recommended</option>
              <option value="soonest">Soonest first</option>
              <option value="popular">Most popular</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono-tabular text-[12.5px] text-[var(--text-secondary)]">
              {filteredEvents.length} {filteredEvents.length === 1 ? 'event' : 'events'}
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={resetFilters}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {simulationMode === 'loading' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <EventCardSkeleton key={idx} />
          ))}
        </div>
      ) : simulationMode === 'error' ? (
        <ErrorState onRetry={() => setSimulationMode('normal')} />
      ) : simulationMode === 'empty' || filteredEvents.length === 0 ? (
        <EmptyState
          title="No events match those filters"
          description="Try clearing your search query or switching to another category to see everything happening at VIT Bhopal."
          actionLabel="Reset all filters"
          onAction={() => {
            resetFilters();
            setSimulationMode('normal');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
};
