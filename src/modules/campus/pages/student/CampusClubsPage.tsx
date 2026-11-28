import React, { useMemo, useState } from 'react';
import { Calendar, Mail, Search, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';

export const CampusClubsPage: React.FC = () => {
  const { clubs, approvedEvents } = usePlatform();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(clubs.map((c) => c.category)))],
    [clubs]
  );

  const filteredClubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clubs.filter((c) => {
      if (selectedCategory !== 'All' && c.category !== selectedCategory) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.description.toLowerCase().includes(q) &&
        !c.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [clubs, query, selectedCategory]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            VIT Bhopal Student Clubs & Societies
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Browse verified student chapters, upcoming club events, and student coordinators.
          </p>
        </div>

        <div className="relative w-full sm:w-[280px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-tertiary)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clubs or domains..."
            className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] pl-9 pr-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${
              selectedCategory === cat
                ? 'bg-[var(--accent)] text-white'
                : 'border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredClubs.map((club) => {
          const upcoming = approvedEvents.filter((e) => e.clubId === club.id);
          return (
            <Card key={club.id} padding="md" className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[13px] font-semibold text-[var(--accent-text)] shrink-0">
                      {club.shortName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                          {club.name}
                        </h2>
                        {club.verified && <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />}
                      </div>
                      <div className="text-[12px] text-[var(--text-secondary)]">{club.category}</div>
                    </div>
                  </div>
                  <Badge tone="neutral">{club.memberCount} members</Badge>
                </div>

                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  {club.description}
                </p>
              </div>

              <div className="space-y-2 pt-3 border-t border-[var(--border)] text-[12.5px]">
                <div className="flex items-center justify-between text-[var(--text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    Lead: <strong className="text-[var(--text-primary)]">{club.studentLead}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" />
                    {club.leadEmail}
                  </span>
                </div>

                {upcoming.length > 0 && (
                  <div className="pt-1 space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                      Upcoming Events ({upcoming.length})
                    </div>
                    {upcoming.slice(0, 2).map((ev) => (
                      <Link
                        key={ev.id}
                        to={`/campus/events/${ev.slug}`}
                        className="flex items-center justify-between rounded-[9px] bg-[var(--bg-subtle)]/70 px-2.5 py-1.5 text-[12px] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <span className="font-medium text-[var(--text-primary)] truncate">{ev.title}</span>
                        <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] shrink-0 ml-2">
                          <Calendar className="h-3 w-3" />
                          {ev.displayDate}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
