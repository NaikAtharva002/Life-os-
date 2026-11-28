import React from 'react';
import { CalendarPlus, Check, CheckCircle2, Copy, Printer, QrCode, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { usePlatform } from '../../context/PlatformContext';
import { downloadEventIcs } from '../../services/exportUtils';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export const DigitalPassModal: React.FC = () => {
  const {
    activePassRegId,
    closePassModal,
    registrations,
    events,
    pushToast,
    checkInByCode,
  } = usePlatform();
  const [copied, setCopied] = React.useState(false);

  const registration = registrations.find((r) => r.id === activePassRegId);
  const event = registration ? events.find((e) => e.id === registration.eventId) : undefined;

  if (!registration || !event) {
    return (
      <Modal open={Boolean(activePassRegId)} onClose={closePassModal} title="Digital Event Pass">
        <div className="p-6 text-center text-[14px] text-[var(--text-secondary)]">
          Pass details are no longer available.
        </div>
      </Modal>
    );
  }

  const statusTone =
    registration.passStatus === 'checked_in'
      ? 'accent'
      : registration.passStatus === 'confirmed'
      ? 'success'
      : registration.passStatus === 'pending_payment'
      ? 'warning'
      : 'danger';

  const statusLabel =
    registration.passStatus === 'checked_in'
      ? 'Checked In'
      : registration.passStatus === 'confirmed'
      ? 'Confirmed'
      : registration.passStatus === 'pending_payment'
      ? 'Payment Pending'
      : 'Cancelled';

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(registration.passCode);
      setCopied(true);
      pushToast({ title: 'Pass ID copied', description: registration.passCode, tone: 'default' });
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({ title: 'Copy failed', tone: 'warning' });
    }
  };

  const handleSimulateGateScan = () => {
    const res = checkInByCode(registration.passCode, event.id);
    if (!res.ok) {
      pushToast({ title: 'Gate verification notice', description: res.message, tone: 'warning' });
    }
  };

  const qrPayload = JSON.stringify({
    platform: 'VITB_EVENTS',
    passCode: registration.passCode,
    studentId: registration.studentId,
    eventId: event.id,
  });

  return (
    <Modal
      open={Boolean(activePassRegId)}
      onClose={closePassModal}
      title="VITB Digital Event Pass"
      subtitle="Apple Wallet-style campus entry credential"
      maxWidth="sm"
    >
      <div className="p-4 sm:p-6 space-y-4">
        {/* Tactile Apple Wallet Pass Card */}
        <div
          id="printable-digital-pass"
          className="overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--bg-surface)] shadow-[var(--shadow-md)]"
        >
          {/* Top Event Artwork */}
          <div className="relative h-40 overflow-hidden bg-[var(--bg-subtle)]">
            <img
              src={event.posterUrl}
              alt={event.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
            <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold tracking-tight text-[#17191F] shadow-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-[#315EF4]" />
                VITB PASS
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[11.5px] font-semibold text-[#17191F] shadow-xs">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    statusTone === 'accent'
                      ? 'bg-[#315EF4]'
                      : statusTone === 'success'
                      ? 'bg-[#16865A]'
                      : statusTone === 'warning'
                      ? 'bg-[#D99025]'
                      : 'bg-[#D93848]'
                  }`}
                />
                {statusLabel}
              </span>
            </div>
            <div className="absolute inset-x-0 bottom-0 p-4 text-white">
              <div className="text-[11.5px] font-medium text-white/80">{event.clubName}</div>
              <h3 className="mt-0.5 text-[18px] font-semibold tracking-[-0.02em] leading-snug line-clamp-2">
                {event.title}
              </h3>
            </div>
          </div>

          {/* Structured Pass Details */}
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                  Participant
                </div>
                <div className="mt-0.5 text-[14px] font-semibold text-[var(--text-primary)] truncate">
                  {registration.studentName}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                  Participant ID
                </div>
                <div className="mt-0.5 font-mono-tabular text-[13.5px] font-semibold text-[var(--text-primary)]">
                  {registration.studentId}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                  Date & Time
                </div>
                <div className="mt-0.5 text-[13.5px] font-medium text-[var(--text-primary)]">
                  {event.displayDate}
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">{event.displayTime}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                  Venue & Gate
                </div>
                <div className="mt-0.5 text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                  {event.venueName}
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">{registration.seatOrGate}</div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12.5px]">
              <span className="text-[var(--text-secondary)]">Tier</span>
              <span className="font-medium text-[var(--text-primary)]">
                {registration.ticketTierName}
                {registration.teamName ? ` · ${registration.teamName}` : ''}
              </span>
            </div>
          </div>

          {/* Perforated Ticket Cutout */}
          <div className="relative flex items-center px-4">
            <div className="h-5 w-5 -ml-6.5 rounded-full border border-[var(--border)] bg-[var(--bg-primary)] shrink-0" />
            <div className="w-full border-t border-dashed border-[var(--border-strong)] mx-2" />
            <div className="h-5 w-5 -mr-6.5 rounded-full border border-[var(--border)] bg-[var(--bg-primary)] shrink-0" />
          </div>

          {/* Large Scannable QR Code */}
          <div className="p-5 flex flex-col items-center text-center">
            <div className="rounded-[16px] bg-white p-3.5 border border-[#E9EBF0] shadow-[var(--shadow-xs)]">
              <QRCodeSVG
                value={qrPayload}
                size={156}
                bgColor="#FFFFFF"
                fgColor="#17191F"
                level="M"
              />
            </div>

            <button
              type="button"
              onClick={handleCopyCode}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 font-mono-tabular text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              <span>{registration.passCode}</span>
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--success)]" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--text-tertiary)]" />
              )}
            </button>
            <p className="mt-1.5 text-[12px] text-[var(--text-secondary)]">
              Present this QR code with your VIT Bhopal ID card at entry.
            </p>
          </div>
        </div>

        {/* Pass Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<CalendarPlus className="h-3.5 w-3.5" />}
            onClick={() => {
              downloadEventIcs(event, registration.passCode);
              pushToast({ title: 'Calendar invite downloaded (.ics)', tone: 'success' });
            }}
          >
            Add to Calendar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Printer className="h-3.5 w-3.5" />}
            onClick={() => window.print()}
          >
            Save / Print Pass
          </Button>
        </div>

        {registration.passStatus === 'confirmed' && (
          <Button
            variant="subtle"
            size="sm"
            fullWidth
            leftIcon={<QrCode className="h-3.5 w-3.5" />}
            onClick={handleSimulateGateScan}
          >
            Simulate Gate QR Check-in
          </Button>
        )}
        {registration.passStatus === 'checked_in' && (
          <div className="flex items-center justify-center gap-2 rounded-[12px] bg-[var(--success-soft)] px-3 py-2 text-[12.5px] font-medium text-[var(--success)]">
            <CheckCircle2 className="h-4 w-4" />
            Verified at venue gate {registration.checkedInAt ? `(${registration.checkedInAt})` : ''}
          </div>
        )}
      </div>
    </Modal>
  );
};
