import React, { useMemo, useState } from 'react';
import { QrCode, Calendar, MapPin, Ticket, CheckCircle2, Clock } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';

export const DigitalPassesPage: React.FC = () => {
  const { studentRegistrations, events, openPassModal } = usePlatform();
  const [filter, setFilter] = useState<'active' | 'checked_in' | 'all'>('active');

  const passes = useMemo(() => {
    return studentRegistrations.filter((r) => {
      if (filter === 'active') return r.passStatus === 'confirmed' || r.passStatus === 'pending_payment';
      if (filter === 'checked_in') return r.passStatus === 'checked_in';
      return r.passStatus !== 'cancelled';
    });
  }, [studentRegistrations, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Digital Event Passes & QR Codes
          </h1>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
            Present your pass QR at the venue gate for instant verification and On-Duty attendance credit.
          </p>
        </div>

        <div className="inline-flex rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] p-1 self-start">
          {[
            { id: 'active' as const, label: 'Active Passes' },
            { id: 'checked_in' as const, label: 'Checked In' },
            { id: 'all' as const, label: 'All Valid' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-[9px] px-3 py-1.5 text-[12.5px] font-medium transition-colors ${
                filter === tab.id
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {passes.length === 0 ? (
        <EmptyState
          icon={<QrCode className="h-5 w-5" />}
          title="No digital passes in this view"
          description="Register for an upcoming VIT Bhopal workshop, hackathon, or fest event to generate your QR pass."
          actionLabel="Discover Events"
          onAction={() => {}}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {passes.map((reg) => {
            const ev = events.find((e) => e.id === reg.eventId);
            if (!ev) return null;
            return (
              <Card key={reg.id} padding="md" className="flex flex-col justify-between space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge
                        tone={reg.passStatus === 'checked_in' ? 'success' : 'accent'}
                        dot
                      >
                        {reg.passStatus === 'checked_in' ? 'Checked In' : 'Active Gate Pass'}
                      </Badge>
                    </div>
                    <Link
                      to={`/campus/events/${ev.slug}`}
                      className="block text-[15.5px] font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                    >
                      {ev.title}
                    </Link>
                    <p className="text-[12px] text-[var(--text-secondary)]">
                      {ev.clubName} · {reg.ticketTierName}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 p-3 rounded-[12px] bg-[var(--bg-subtle)]/60 border border-[var(--border)]">
                  <div className="p-2 rounded-[10px] bg-white shrink-0">
                    <QRCodeSVG
                      value={JSON.stringify({
                        passCode: reg.passCode,
                        eventId: reg.eventId,
                        studentId: reg.studentId,
                      })}
                      size={68}
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-secondary)]">
                      Pass Code
                    </div>
                    <div className="font-mono-tabular text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                      {reg.passCode}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)] flex items-center gap-1">
                      {reg.paymentStatus === 'paid' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-[var(--warning)]" />
                      )}
                      <span>
                        {reg.amountPaid === 0
                          ? 'Free Entry'
                          : reg.paymentStatus === 'paid'
                          ? `₹${reg.amountPaid} Verified`
                          : `₹${reg.amountPaid} Pending`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-[12.5px] text-[var(--text-secondary)]">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>
                      {ev.displayDate} · {ev.displayTime}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{ev.venueName}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border)] flex items-center gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    fullWidth
                    leftIcon={<Ticket className="h-3.5 w-3.5" />}
                    onClick={() => openPassModal(reg.id)}
                  >
                    Open Full Pass & QR
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
