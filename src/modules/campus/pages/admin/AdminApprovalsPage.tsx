import React, { useState } from 'react';
import { AlertTriangle, Calendar, CheckCircle2, MapPin, MessageSquare } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import type { EventItem } from '../../types/domain';

export const AdminApprovalsPage: React.FC = () => {
  const { events, conflicts, updateEventApproval } = usePlatform();
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [reviewTarget, setReviewTarget] = useState<EventItem | null>(null);
  const [note, setNote] = useState('');

  const list = events.filter((e) =>
    filter === 'pending'
      ? e.status === 'pending' || e.status === 'changes_requested'
      : e.status !== 'draft'
  );

  const handleActionWithNote = (status: 'changes_requested' | 'rejected') => {
    if (!reviewTarget) return;
    updateEventApproval(
      reviewTarget.id,
      status,
      note.trim() ||
        (status === 'changes_requested'
          ? 'Please shift the venue slot to avoid overlapping Auditorium 1 bookings.'
          : 'Proposal declined by Office of Student Welfare.')
    );
    setReviewTarget(null);
    setNote('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Event Approval Queue
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Verify venue availability, budgets, and club guidelines before publishing to students.
          </p>
        </div>

        <div className="inline-flex rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-1 self-start">
          <button
            type="button"
            onClick={() => setFilter('pending')}
            className={[
              'rounded-[9px] px-3 py-1.5 text-[13px] font-medium transition-colors',
              filter === 'pending'
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]',
            ].join(' ')}
          >
            Pending Review
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={[
              'rounded-[9px] px-3 py-1.5 text-[13px] font-medium transition-colors',
              filter === 'all'
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)]',
            ].join(' ')}
          >
            All Proposals
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5 text-[var(--success)]" />}
          title="Queue is clear"
          description="Every pending club event proposal has been processed."
        />
      ) : (
        <div className="space-y-4">
          {list.map((ev) => {
            const eventConflicts = conflicts.filter(
              (c) => c.eventA.id === ev.id || c.eventB.id === ev.id
            );

            return (
              <Card key={ev.id} padding="md" className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <img
                      src={ev.posterUrl}
                      alt=""
                      className="h-20 w-28 rounded-[12px] object-cover shrink-0 hidden sm:block"
                    />
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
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
                        <Badge tone="neutral">{ev.category}</Badge>
                        {eventConflicts.length > 0 && (
                          <Badge tone="warning">
                            <AlertTriangle className="h-3 w-3" /> Venue Overlap
                          </Badge>
                        )}
                      </div>

                      <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
                        {ev.title}
                      </h2>
                      <p className="text-[13.5px] text-[var(--text-secondary)]">{ev.about}</p>

                      <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12.5px] text-[var(--text-secondary)]">
                        <span className="font-medium text-[var(--text-primary)]">{ev.clubName}</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" /> {ev.displayDate} · {ev.startTime}–{ev.endTime}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {ev.venueName}
                        </span>
                        <span className="font-mono-tabular">
                          Cap: {ev.capacity} · Budget: ₹{(ev.budgetRequested ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {ev.status !== 'approved' && ev.status !== 'rejected' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<MessageSquare className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setReviewTarget(ev);
                          setNote('');
                        }}
                      >
                        Request Changes
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => updateEventApproval(ev.id, 'approved')}
                      >
                        Approve & Publish
                      </Button>
                    </div>
                  )}
                </div>

                {eventConflicts.length > 0 && (
                  <div className="rounded-[12px] border border-[var(--warning)]/35 bg-[var(--warning-soft)] px-4 py-2.5 text-[12.5px] text-[var(--warning)]">
                    Overlap notice: {eventConflicts[0].venueName} already has{' '}
                    <span className="font-semibold">
                      {eventConflicts[0].eventA.id === ev.id
                        ? eventConflicts[0].eventB.title
                        : eventConflicts[0].eventA.title}
                    </span>{' '}
                    booked on {ev.displayDate}.
                  </div>
                )}

                {ev.reviewerNote && (
                  <div className="rounded-[12px] bg-[var(--bg-subtle)] px-4 py-2.5 text-[12.5px] text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">DSW Note:</span>{' '}
                    {ev.reviewerNote}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Review Proposal"
        subtitle={reviewTarget?.title}
        maxWidth="sm"
      >
        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              Reviewer Feedback for Club Leads
            </label>
            <textarea
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Specify time slot adjustments, venue change, or budget notes..."
              className="w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-3 text-[13.5px]"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              fullWidth
              onClick={() => handleActionWithNote('rejected')}
            >
              Decline Proposal
            </Button>
            <Button
              variant="primary"
              size="sm"
              fullWidth
              onClick={() => handleActionWithNote('changes_requested')}
            >
              Send Revision Note
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
