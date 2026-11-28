import React, { useState } from 'react';
import { Building2, CheckCircle2, Users } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';

export const AdminVenuesPage: React.FC = () => {
  const { venues, events, conflicts } = usePlatform();
  const [selectedDate, setSelectedDate] = useState('2026-11-28');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Campus Venue Availability
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Inspect auditoriums, innovation labs, and outdoor venues across VIT Bhopal.
          </p>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          aria-label="Inspect venue availability date"
          className="h-10 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px] font-medium text-[var(--text-primary)]"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {venues.map((venue) => {
          const bookings = events.filter(
            (e) =>
              e.venueId === venue.id &&
              e.date === selectedDate &&
              e.status !== 'rejected' &&
              e.status !== 'draft'
          );
          const hasConflict = conflicts.some(
            (c) => c.venueId === venue.id && c.date === selectedDate
          );

          return (
            <Card key={venue.id} padding="md" className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                      <Building2 className="h-4.5 w-4.5" />
                    </div>
                    <div>
                      <h2 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
                        {venue.name}
                      </h2>
                      <div className="text-[12px] text-[var(--text-secondary)]">{venue.building}</div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <Users className="h-3.5 w-3.5" /> Capacity:{' '}
                    <strong className="font-mono-tabular text-[var(--text-primary)]">
                      {venue.capacity}
                    </strong>
                  </span>
                  <Badge
                    tone={
                      hasConflict
                        ? 'warning'
                        : bookings.length > 0
                        ? 'accent'
                        : 'success'
                    }
                    dot
                  >
                    {hasConflict
                      ? 'Overlap Conflict'
                      : bookings.length > 0
                      ? `${bookings.length} Booked`
                      : 'Available'}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {venue.amenities.map((am) => (
                    <span
                      key={am}
                      className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                    >
                      {am}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)] space-y-1.5">
                {bookings.length === 0 ? (
                  <div className="flex items-center gap-1.5 text-[12.5px] text-[var(--success)]">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Open for booking on {selectedDate}
                  </div>
                ) : (
                  bookings.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between text-[12px] rounded-[8px] bg-[var(--bg-subtle)]/70 px-2.5 py-1.5"
                    >
                      <span className="font-medium text-[var(--text-primary)] truncate pr-2">
                        {b.title}
                      </span>
                      <span className="font-mono-tabular text-[var(--text-secondary)] shrink-0">
                        {b.startTime}–{b.endTime}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
