import React, { useMemo, useState } from 'react';
import { Download, Search, Ticket } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';
import { downloadCsvFile } from '../../services/exportUtils';

export const ClubRegistrationsPage: React.FC = () => {
  const { registrations, events, verifyPayment, openPassModal, pushToast } = usePlatform();
  const [query, setQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registrations.filter((r) => {
      if (r.passStatus === 'cancelled') return false;
      if (eventFilter !== 'all' && r.eventId !== eventFilter) return false;
      if (
        q &&
        !r.studentName.toLowerCase().includes(q) &&
        !r.studentId.toLowerCase().includes(q) &&
        !r.passCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [eventFilter, query, registrations]);

  const handleExport = () => {
    downloadCsvFile(
      'vitb-club-registrations.csv',
      ['Pass ID', 'Name', 'Reg No', 'Branch', 'Event', 'Tier', 'Amount', 'Status'],
      filtered.map((r) => [
        r.passCode,
        r.studentName,
        r.studentId,
        r.branch,
        events.find((e) => e.id === r.eventId)?.title ?? r.eventId,
        r.ticketTierName,
        r.amountPaid,
        r.passStatus,
      ])
    );
    pushToast({ title: 'Exported registrations CSV', tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Registrations
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Search participants, verify pass tiers, and export attendance rosters.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Download className="h-3.5 w-3.5" />}
          onClick={handleExport}
        >
          Export CSV
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-tertiary)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by student name, Reg No (23BCE...), or Pass ID..."
            className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] pl-9 pr-3.5 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          aria-label="Filter by event"
          className="h-10 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="all">All Events</option>
          {events
            .filter((e) => e.status === 'approved')
            .map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching registrations"
          description="Try another registration number or clear the event filter."
          actionLabel="Clear filters"
          onAction={() => {
            setQuery('');
            setEventFilter('all');
          }}
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                  <th className="py-3 px-5">Student</th>
                  <th className="py-3 px-4">Pass ID</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Tier</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] text-[13.5px]">
                {filtered.map((reg) => {
                  const ev = events.find((e) => e.id === reg.eventId);
                  return (
                    <tr key={reg.id} className="hover:bg-[var(--bg-hover)]/45 transition-colors">
                      <td className="py-3 px-5">
                        <div className="font-medium text-[var(--text-primary)]">{reg.studentName}</div>
                        <div className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
                          {reg.studentId} · {reg.branch}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-[12px] text-[var(--text-secondary)]">
                        {reg.passCode}
                      </td>
                      <td className="py-3 px-4 text-[var(--text-primary)] max-w-[210px] truncate">
                        {ev?.title ?? 'Event'}
                      </td>
                      <td className="py-3 px-4 text-[var(--text-secondary)]">
                        {reg.ticketTierName}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          tone={
                            reg.passStatus === 'checked_in'
                              ? 'accent'
                              : reg.passStatus === 'confirmed'
                              ? 'success'
                              : 'warning'
                          }
                          dot
                        >
                          {reg.passStatus === 'checked_in'
                            ? 'Checked In'
                            : reg.passStatus === 'confirmed'
                            ? 'Confirmed'
                            : 'Pending UPI'}
                        </Badge>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {reg.paymentStatus === 'pending' && (
                            <Button
                              variant="subtle"
                              size="sm"
                              onClick={() => verifyPayment(reg.id)}
                            >
                              Approve
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<Ticket className="h-3.5 w-3.5" />}
                            onClick={() => openPassModal(reg.id)}
                          >
                            Pass
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
