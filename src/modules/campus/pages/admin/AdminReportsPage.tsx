import React from 'react';
import { Download } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { usePlatform } from '../../context/PlatformContext';
import { downloadCsvFile } from '../../services/exportUtils';

export const AdminReportsPage: React.FC = () => {
  const { approvedEvents, pushToast } = usePlatform();

  const handleExport = () => {
    downloadCsvFile(
      'vitb-institutional-attendance-report.csv',
      ['Event', 'Club', 'Date', 'Venue', 'Registered', 'Capacity', 'Turnout %'],
      approvedEvents.map((e) => [
        e.title,
        e.clubName,
        e.displayDate,
        e.venueName,
        e.registeredCount,
        e.capacity,
        `${Math.round((e.registeredCount / e.capacity) * 100)}%`,
      ])
    );
    pushToast({ title: 'Institutional attendance report exported (.csv)', tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Attendance & OD Credit Reports
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Audited venue turnout and official On-Duty attendance verification across events.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Download className="h-3.5 w-3.5" />}
          onClick={handleExport}
        >
          Export Audit CSV
        </Button>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                <th className="py-3 px-5">Event</th>
                <th className="py-3 px-4">Club</th>
                <th className="py-3 px-4">Date & Venue</th>
                <th className="py-3 px-4">Fill Rate</th>
                <th className="py-3 px-5 text-right">OD Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-[13.5px]">
              {approvedEvents.map((ev) => {
                const pct = Math.min(100, Math.round((ev.registeredCount / ev.capacity) * 100));
                return (
                  <tr key={ev.id} className="hover:bg-[var(--bg-hover)]/45 transition-colors">
                    <td className="py-3.5 px-5 font-semibold text-[var(--text-primary)]">
                      {ev.title}
                    </td>
                    <td className="py-3.5 px-4 text-[var(--text-secondary)]">{ev.clubName}</td>
                    <td className="py-3.5 px-4 text-[var(--text-secondary)]">
                      {ev.displayDate} · {ev.venueName}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular">
                      {ev.registeredCount}/{ev.capacity} ({pct}%)
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <Badge tone={ev.checkedInCount > 0 ? 'success' : 'neutral'} dot>
                        {ev.checkedInCount > 0
                          ? `${ev.checkedInCount} QR Verified`
                          : 'Awaiting Gate Scan'}
                      </Badge>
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
