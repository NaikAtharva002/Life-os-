import React, { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';
import { getApiHealthInfo } from '../../services/apiClient';

export const ClubSettingsPage: React.FC = () => {
  const { activeClub, updateClubSettings, resetDemoData } = usePlatform();
  const [name, setName] = useState(activeClub.name);
  const [leadEmail, setLeadEmail] = useState(activeClub.leadEmail);
  const [upiHandle, setUpiHandle] = useState(activeClub.upiHandle);
  const [autoApproveVolunteers, setAutoApproveVolunteers] = useState(
    activeClub.autoApproveVolunteers
  );

  const apiHealth = getApiHealthInfo();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateClubSettings(activeClub.id, {
      name: name.trim(),
      leadEmail: leadEmail.trim(),
      upiHandle: upiHandle.trim(),
      autoApproveVolunteers,
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
          Club Settings
        </h1>
        <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
          Configure club profile, UPI payout handle, and backend API connectivity.
        </p>
      </div>

      <Card padding="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-[13px] font-medium text-[var(--text-primary)]">Club Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--text-primary)]">
                Coordinator Email
              </label>
              <input
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 text-[14px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-[var(--text-primary)]">
                Verified Club UPI Handle
              </label>
              <input
                value={upiHandle}
                onChange={(e) => setUpiHandle(e.target.value)}
                className="h-10 w-full rounded-[12px] border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 font-mono-tabular text-[14px]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-[12px] border border-[var(--border)] p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoApproveVolunteers}
              onChange={(e) => setAutoApproveVolunteers(e.target.checked)}
              className="rounded accent-[var(--accent)]"
            />
            <span className="text-[13.5px] text-[var(--text-primary)]">
              Automatically approve verified club members for event volunteer shifts
            </span>
          </label>

          <div className="pt-2 flex justify-end">
            <Button type="submit" variant="primary" size="md">
              Save Changes
            </Button>
          </div>
        </form>
      </Card>

      <Card padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-[14px] font-semibold text-[var(--text-primary)]">
            Backend Adapter & Storage
          </div>
          <div className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
            Active Source: <span className="font-mono-tabular">{apiHealth.baseUrl}</span>
          </div>
        </div>
        <Button variant="secondary" size="sm" onClick={resetDemoData}>
          Restore Default Preview Data
        </Button>
      </Card>
    </div>
  );
};
