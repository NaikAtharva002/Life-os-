import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, CheckCircle2, MapPin, ShieldCheck, Sparkles, Ticket, Users } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { downloadEventIcs } from '../../services/exportUtils';
import type { RegistrationRecord } from '../../types/domain';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export const RegisterModal: React.FC = () => {
  const {
    registerModalEvent,
    closeRegisterModal,
    student,
    registerForEvent,
    openPassModal,
    pushToast,
  } = usePlatform();

  const tiers = registerModalEvent?.ticketTiers ?? [
    {
      id: 'default-tier',
      name: registerModalEvent?.price ? 'Standard Entry Pass' : 'General Admission',
      price: registerModalEvent?.price ?? 0,
      description: 'Confirmed entry to the main venue with digital QR verification.',
      perks: ['VITB Digital Event Pass', 'Official Attendance Log'],
    },
  ];

  const [selectedTierId, setSelectedTierId] = useState(tiers[0]?.id ?? 'default-tier');
  const [teamName, setTeamName] = useState('');
  const [upiAccepted, setUpiAccepted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedReg, setConfirmedReg] = useState<RegistrationRecord | null>(null);

  useEffect(() => {
    if (registerModalEvent) {
      const firstTier = registerModalEvent.ticketTiers?.[0]?.id ?? 'default-tier';
      setSelectedTierId(firstTier);
      setTeamName('');
      setConfirmedReg(null);
      setSubmitting(false);
    }
  }, [registerModalEvent]);

  if (!registerModalEvent) return null;

  const selectedTier = tiers.find((t) => t.id === selectedTierId) ?? tiers[0];

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (registerModalEvent.isTeamEvent && !teamName.trim()) {
      pushToast({ title: 'Enter a team or squad name', tone: 'warning' });
      return;
    }

    setSubmitting(true);
    window.setTimeout(() => {
      const created = registerForEvent({
        eventId: registerModalEvent.id,
        ticketTierName: selectedTier.name,
        amountPaid: selectedTier.price,
        teamName: registerModalEvent.isTeamEvent ? teamName.trim() : undefined,
      });
      setSubmitting(false);
      setConfirmedReg(created);
    }, 520);
  };

  return (
    <Modal
      open={Boolean(registerModalEvent)}
      onClose={closeRegisterModal}
      title={confirmedReg ? 'You’re registered' : 'Confirm Registration'}
      subtitle={confirmedReg ? undefined : registerModalEvent.title}
      maxWidth="md"
    >
      {confirmedReg ? (
        <div className="p-6 sm:p-8 text-center">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]"
          >
            <CheckCircle2 className="h-8 w-8" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.3 }}
          >
            <h3 className="mt-4 text-[22px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
              Pass issued for {registerModalEvent.title}
            </h3>
            <p className="mt-1.5 text-[14px] text-[var(--text-secondary)]">
              Your Digital Event Pass is saved to My Registrations and ready for gate check-in.
            </p>

            <div className="mt-5 rounded-[14px] border border-[var(--border)] bg-[var(--bg-subtle)]/70 p-4 text-left space-y-2 text-[13px]">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Pass Reference</span>
                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                  {confirmedReg.passCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Attendee</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {confirmedReg.studentName} · {confirmedReg.studentId}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">When & Where</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {registerModalEvent.displayDate} · {registerModalEvent.venueName}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
              <Button
                variant="primary"
                size="md"
                fullWidth
                leftIcon={<Ticket className="h-4 w-4" />}
                onClick={() => {
                  const id = confirmedReg.id;
                  closeRegisterModal();
                  openPassModal(id);
                }}
              >
                Open Digital Pass
              </Button>
              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => {
                  downloadEventIcs(registerModalEvent, confirmedReg.passCode);
                  pushToast({ title: 'Added to calendar (.ics)', tone: 'success' });
                }}
              >
                Add to Calendar
              </Button>
            </div>
          </motion.div>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="p-5 sm:p-6 space-y-5">
          {/* Event Snapshot */}
          <div className="flex items-center gap-3.5 rounded-[14px] border border-[var(--border)] bg-[var(--bg-subtle)]/60 p-3">
            <img
              src={registerModalEvent.posterUrl}
              alt=""
              className="h-16 w-22 rounded-[10px] object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-[var(--accent-text)]">
                {registerModalEvent.clubName}
              </div>
              <div className="text-[14.5px] font-semibold text-[var(--text-primary)] truncate">
                {registerModalEvent.title}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> {registerModalEvent.displayDate}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {registerModalEvent.venueName}
                </span>
              </div>
            </div>
          </div>

          {/* Student Identity */}
          <div className="space-y-2">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              VIT Bhopal Student Profile
            </label>
            <div className="flex items-center justify-between rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2.5">
              <div>
                <div className="text-[14px] font-medium text-[var(--text-primary)]">{student.name}</div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {student.regNo} · {student.branch}
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--success)]">
                <ShieldCheck className="h-3.5 w-3.5" /> Verified
              </span>
            </div>
          </div>

          {/* Ticket Tier Selector */}
          <div className="space-y-2">
            <label className="text-[12.5px] font-medium text-[var(--text-secondary)]">
              Select Pass Type
            </label>
            <div className="space-y-2">
              {tiers.map((tier) => {
                const active = tier.id === selectedTier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedTierId(tier.id)}
                    className={[
                      'w-full rounded-[14px] border p-3.5 text-left transition-all',
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                        {tier.name}
                      </span>
                      <span className="font-mono-tabular text-[14px] font-semibold text-[var(--text-primary)]">
                        {tier.price === 0 ? 'Free' : `₹${tier.price}`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
                      {tier.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Team Name when required */}
          {registerModalEvent.isTeamEvent && (
            <div className="space-y-1.5">
              <label
                htmlFor="reg-team-name"
                className="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--text-secondary)]"
              >
                <Users className="h-3.5 w-3.5" />
                Team / Squad Name ({registerModalEvent.teamSizeLabel ?? 'Team Event'})
              </label>
              <input
                id="reg-team-name"
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="e.g., Campus Builders"
                className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          )}

          {/* Paid confirmation */}
          {selectedTier.price > 0 && (
            <div className="rounded-[12px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[13px]">
                <span className="text-[var(--text-secondary)]">Instant Campus UPI Checkout</span>
                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                  ₹{selectedTier.price}.00
                </span>
              </div>
              <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={upiAccepted}
                  onChange={(e) => setUpiAccepted(e.target.checked)}
                  className="rounded accent-[var(--accent)]"
                />
                Pay securely via VITB Campus UPI (instant digital pass verification)
              </label>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <div className="text-[13px] text-[var(--text-secondary)]">
              Total:{' '}
              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                {selectedTier.price === 0 ? 'Free' : `₹${selectedTier.price}`}
              </span>
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={submitting}
              disabled={selectedTier.price > 0 && !upiAccepted}
              leftIcon={<Sparkles className="h-4 w-4" />}
            >
              {selectedTier.price > 0 ? `Pay ₹${selectedTier.price} & Confirm` : 'Confirm Registration'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
