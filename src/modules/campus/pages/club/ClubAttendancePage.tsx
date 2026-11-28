import React, { useState } from 'react';
import { CheckCircle2, QrCode, Search, XCircle } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';

export const ClubAttendancePage: React.FC = () => {
  const { events, registrations, checkInByCode } = usePlatform();
  const approved = events.filter((e) => e.status === 'approved');

  const [selectedEventId, setSelectedEventId] = useState(approved[0]?.id ?? 'evt-1');
  const [scanInput, setScanInput] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const selectedEvent = approved.find((e) => e.id === selectedEventId) ?? approved[0];
  const eventRegs = registrations.filter(
    (r) => r.eventId === selectedEventId && r.passStatus !== 'cancelled'
  );
  const checkedInHere = eventRegs.filter((r) => r.passStatus === 'checked_in').length;
  const totalHere = eventRegs.length;
  const pct = totalHere > 0 ? Math.round((checkedInHere / totalHere) * 100) : 0;

  const handleCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    const res = checkInByCode(scanInput, selectedEventId);
    setFeedback({ ok: res.ok, message: res.message });
    if (res.ok) setScanInput('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Gate Attendance & QR Check-in
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Scan Digital Pass IDs or student registration numbers for instant entry verification.
          </p>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => {
            setSelectedEventId(e.target.value);
            setFeedback(null);
          }}
          aria-label="Select active event"
          className="h-10 rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-[13.5px] font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          {approved.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card padding="lg" className="lg:col-span-5 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent)]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Verify Pass ID or Reg No
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                {selectedEvent?.venueName}
              </p>
            </div>
          </div>

          <form onSubmit={handleCheckIn} className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-tertiary)]" />
              <input
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="e.g. VITB-2026-AX94-10428 or 23BCE10428"
                className="h-11 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] pl-10 pr-3.5 font-mono-tabular text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <Button type="submit" variant="primary" size="md" fullWidth>
              Check In Participant
            </Button>
          </form>

          {feedback && (
            <div
              className={[
                'flex items-start gap-2.5 rounded-[12px] p-3.5 text-[13px] font-medium',
                feedback.ok
                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                  : 'bg-[var(--warning-soft)] text-[var(--warning)]',
              ].join(' ')}
            >
              {feedback.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--border)] space-y-2">
            <div className="flex justify-between text-[13px]">
              <span className="text-[var(--text-secondary)]">Roster Checked In</span>
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {checkedInHere} / {totalHere} ({pct}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--success)] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </Card>

        <Card padding="none" className="lg:col-span-7 overflow-hidden">
          <div className="border-b border-[var(--border)] px-5 py-4">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Event Check-in Roster
            </h2>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {eventRegs.length === 0 ? (
              <div className="p-8 text-center text-[13.5px] text-[var(--text-secondary)]">
                No direct sample records for this event yet. Register from Student Discover to test live check-in!
              </div>
            ) : (
              eventRegs.map((reg) => (
                <div
                  key={reg.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div>
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                      {reg.studentName}
                    </div>
                    <div className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
                      {reg.studentId} · {reg.passCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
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
                        ? `Checked In${reg.checkedInAt ? ` · ${reg.checkedInAt}` : ''}`
                        : reg.passStatus === 'confirmed'
                        ? 'Ready'
                        : 'Pending UPI'}
                    </Badge>
                    {reg.passStatus === 'confirmed' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const res = checkInByCode(reg.passCode, selectedEventId);
                          setFeedback({ ok: res.ok, message: res.message });
                        }}
                      >
                        Check in
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
