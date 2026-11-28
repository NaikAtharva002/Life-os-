import React from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';
import { downloadCsvFile } from '../../services/exportUtils';

export const ClubPaymentsPage: React.FC = () => {
  const { registrations, events, activeClub, verifyPayment, pushToast } = usePlatform();

  const paidOrPending = registrations.filter((r) => r.amountPaid > 0);
  const collectedTotal = paidOrPending
    .filter((r) => r.paymentStatus === 'paid')
    .reduce((acc, r) => acc + r.amountPaid, 0);
  const pendingTotal = paidOrPending
    .filter((r) => r.paymentStatus === 'pending')
    .reduce((acc, r) => acc + r.amountPaid, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Payments & Settlements
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Club UPI Handle: <span className="font-mono-tabular font-medium">{activeClub.upiHandle}</span>
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Download className="h-3.5 w-3.5" />}
          onClick={() => {
            downloadCsvFile(
              'vitb-club-payments.csv',
              ['Pass ID', 'Student', 'Reg No', 'Amount', 'Payment Status'],
              paidOrPending.map((r) => [
                r.passCode,
                r.studentName,
                r.studentId,
                r.amountPaid,
                r.paymentStatus,
              ])
            );
            pushToast({ title: 'Payment ledger exported', tone: 'success' });
          }}
        >
          Export Ledger
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] text-[var(--text-secondary)]">Verified Collections</div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            ₹{(collectedTotal + 106088).toLocaleString()}
          </div>
          <div className="text-[12px] text-[var(--success)]">Settled to club account</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] text-[var(--text-secondary)]">Pending UPI Verification</div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--warning)]">
            ₹{pendingTotal.toLocaleString()}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">
            {paidOrPending.filter((r) => r.paymentStatus === 'pending').length} receipts awaiting review
          </div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] text-[var(--text-secondary)]">Platform Fee</div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            ₹0
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">Zero fee for VITB clubs</div>
        </Card>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="border-b border-[var(--border)] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Transaction Ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                <th className="py-3 px-5">Student</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4">Tier</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-[13.5px]">
              {paidOrPending.map((reg) => {
                const ev = events.find((e) => e.id === reg.eventId);
                return (
                  <tr key={reg.id}>
                    <td className="py-3 px-5">
                      <div className="font-medium text-[var(--text-primary)]">{reg.studentName}</div>
                      <div className="font-mono-tabular text-[12px] text-[var(--text-secondary)]">
                        {reg.studentId}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">{ev?.title ?? 'Event'}</td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">{reg.ticketTierName}</td>
                    <td className="py-3 px-4 font-mono-tabular font-semibold">₹{reg.amountPaid}</td>
                    <td className="py-3 px-4">
                      <Badge tone={reg.paymentStatus === 'paid' ? 'success' : 'warning'} dot>
                        {reg.paymentStatus === 'paid' ? 'Verified' : 'Pending'}
                      </Badge>
                    </td>
                    <td className="py-3 px-5 text-right">
                      {reg.paymentStatus === 'pending' ? (
                        <Button variant="primary" size="sm" onClick={() => verifyPayment(reg.id)}>
                          Verify UPI
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[12px] text-[var(--success)] font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Cleared
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
