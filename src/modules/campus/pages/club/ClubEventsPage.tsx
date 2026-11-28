import React, { useState } from 'react';
import { ExternalLink, Plus, Search } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import type { ApprovalStatus } from '../../types/domain';

export const ClubEventsPage: React.FC = () => {
  const { events, activeClub, toggleEventRegistrationOpen } = usePlatform();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<'all' | ApprovalStatus>('all');
  const [query, setQuery] = useState('');

  const clubEvents = events.filter((e) => {
    if (e.clubId !== activeClub.id) return false;
    if (statusFilter !== 'all' && e.status !== statusFilter) return false;
    if (query.trim() && !e.title.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Club Events
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Manage published events, open/close registration, and track institutional approval.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => navigate('/campus/club/create')}
        >
          New Event
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'approved', 'pending', 'changes_requested', 'draft'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={[
                'rounded-full px-3 py-1.5 text-[12.5px] font-medium capitalize transition-colors',
                statusFilter === st
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-secondary)]',
              ].join(' ')}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-[260px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-tertiary)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search club events..."
            className="h-9 w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-surface)] pl-9 pr-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>

      {clubEvents.length === 0 ? (
        <EmptyState
          title="No events in this status"
          description="Create a new event proposal or switch status filters."
          actionLabel="Create Event"
          onAction={() => navigate('/campus/club/create')}
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                  <th className="py-3 px-5">Event</th>
                  <th className="py-3 px-4">Date & Venue</th>
                  <th className="py-3 px-4">Registrations</th>
                  <th className="py-3 px-4">Approval</th>
                  <th className="py-3 px-4">Intake</th>
                  <th className="py-3 px-5 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-[13.5px]">
                {clubEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[var(--bg-hover)]/45 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <img
                          src={ev.posterUrl}
                          alt=""
                          className="h-10 w-14 rounded-[8px] object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--text-primary)] truncate max-w-[260px]">
                            {ev.title}
                          </div>
                          <div className="text-[12px] text-[var(--text-secondary)]">
                            {ev.category} · {ev.price === 0 ? 'Free' : `₹${ev.price}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[var(--text-secondary)]">
                      <div className="font-medium text-[var(--text-primary)]">{ev.displayDate}</div>
                      <div className="text-[12px] truncate max-w-[190px]">{ev.venueName}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular">
                      {ev.registeredCount} / {ev.capacity}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        tone={
                          ev.status === 'approved'
                            ? 'success'
                            : ev.status === 'pending'
                            ? 'warning'
                            : ev.status === 'rejected'
                            ? 'danger'
                            : 'neutral'
                        }
                        dot
                      >
                        {ev.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        disabled={ev.status !== 'approved'}
                        onClick={() => toggleEventRegistrationOpen(ev.id)}
                        className={[
                          'rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors disabled:opacity-40',
                          ev.registrationOpen
                            ? 'bg-[var(--success-soft)] text-[var(--success)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
                        ].join(' ')}
                      >
                        {ev.registrationOpen ? 'Open' : 'Paused'}
                      </button>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <Link
                        to={`/campus/events/${ev.slug}`}
                        className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-text)] hover:underline"
                      >
                        Preview <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
