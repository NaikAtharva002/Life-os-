import React from 'react';
import { Card } from '../../components/ui/Card';
import { AreaTrendChart, CleanBarList } from '../../components/ui/Charts';

const FUNNEL_DATA = [
  { label: 'Event Page Views', value: 4280, maxValue: 4280, hint: '4,280 (100%)' },
  { label: 'Started Registration', value: 1120, maxValue: 4280, hint: '1,120 (26.1%)' },
  { label: 'Pass Confirmed', value: 890, maxValue: 4280, hint: '890 (20.8%)' },
  { label: 'Checked In at Gate', value: 764, maxValue: 4280, hint: '764 (85.8% show)' },
];

const SCHOOL_BREAKDOWN = [
  { label: 'SCSE (Core & AI/ML)', value: 512, maxValue: 890, hint: '57%' },
  { label: 'SEEE (ECE & Robotics)', value: 164, maxValue: 890, hint: '18%' },
  { label: 'SMEC & Aerospace', value: 112, maxValue: 890, hint: '13%' },
  { label: 'Design, Bio & BBA', value: 102, maxValue: 890, hint: '12%' },
];

const WEEKLY_ATTENDANCE = [
  { label: 'W1', value: 140 },
  { label: 'W2', value: 215 },
  { label: 'W3', value: 192 },
  { label: 'W4', value: 310 },
  { label: 'W5', value: 386 },
  { label: 'W6', value: 468 },
];

export const ClubAnalyticsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
          Club Analytics
        </h1>
        <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
          Registration conversion funnel, student turnout rate, and school demographics.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] text-[var(--text-secondary)]">Average Show-Up Rate</div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            85.8%
          </div>
          <div className="text-[12px] text-[var(--success)]">+6.4% vs previous semester</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] text-[var(--text-secondary)]">Median Registration Time</div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            24 sec
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">Pre-filled VITB ID profile</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] text-[var(--text-secondary)]">Repeat Attendees</div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            61.2%
          </div>
          <div className="text-[12px] text-[var(--accent-text)]">Attended 2+ club events</div>
        </Card>
      </div>

      <Card padding="md" className="space-y-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Semester Attendance Trend
          </h2>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Verified QR gate check-ins over the last six weeks
          </p>
        </div>
        <AreaTrendChart data={WEEKLY_ATTENDANCE} valueSuffix="attendees" />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md" className="space-y-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Conversion Funnel
          </h2>
          <CleanBarList items={FUNNEL_DATA} />
        </Card>
        <Card padding="md" className="space-y-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Participation by School
          </h2>
          <CleanBarList items={SCHOOL_BREAKDOWN} />
        </Card>
      </div>
    </div>
  );
};
