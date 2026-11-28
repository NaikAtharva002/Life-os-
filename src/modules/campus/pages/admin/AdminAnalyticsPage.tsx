import React from 'react';
import { Card } from '../../components/ui/Card';
import { AreaTrendChart, CleanBarList } from '../../components/ui/Charts';
import { usePlatform } from '../../context/PlatformContext';

const SEMESTER_VOLUME = [
  { label: 'W1', value: 410 },
  { label: 'W2', value: 580 },
  { label: 'W3', value: 640 },
  { label: 'W4', value: 890 },
  { label: 'W5', value: 1120 },
  { label: 'W6', value: 1460 },
];

export const AdminAnalyticsPage: React.FC = () => {
  const { approvedEvents } = usePlatform();

  const categoryTotals = approvedEvents.reduce<Record<string, number>>((acc, ev) => {
    acc[ev.category] = (acc[ev.category] ?? 0) + ev.registeredCount;
    return acc;
  }, {});

  const categoryItems = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({
      label,
      value,
      hint: `${value.toLocaleString()} seats`,
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
          University Registration Analytics
        </h1>
        <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
          Cross-campus student participation trends by category and academic school.
        </p>
      </div>

      <Card padding="md" className="space-y-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Campus Participation Trajectory
          </h2>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Weekly registrations across all official VIT Bhopal clubs
          </p>
        </div>
        <AreaTrendChart data={SEMESTER_VOLUME} valueSuffix="registrations" />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md" className="space-y-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Registrations by Event Category
          </h2>
          <CleanBarList items={categoryItems} />
        </Card>

        <Card padding="md" className="space-y-4">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            Engagement by School
          </h2>
          <CleanBarList
            items={[
              { label: 'School of Computing Science (SCSE)', value: 1480, maxValue: 2600, hint: '57%' },
              { label: 'School of Electrical & Electronics', value: 460, maxValue: 2600, hint: '18%' },
              { label: 'School of Mechanical & Aerospace', value: 360, maxValue: 2600, hint: '14%' },
              { label: 'School of Bioengineering & BBA', value: 290, maxValue: 2600, hint: '11%' },
            ]}
          />
        </Card>
      </div>
    </div>
  );
};
