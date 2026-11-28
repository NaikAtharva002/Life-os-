import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { AreaTrendChart, CleanBarList } from '../../components/ui/Charts';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { ErrorState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';

const CAMPUS_TREND = [
  { label: 'Aug', value: 1420 },
  { label: 'Sep', value: 2180 },
  { label: 'Oct', value: 2890 },
  { label: 'Nov', value: 3640 },
];

export const AdminOverviewPage: React.FC = () => {
  const {
    events,
    clubs,
    venues,
    conflicts,
    updateEventApproval,
    simulationMode,
    setSimulationMode,
  } = usePlatform();
  const navigate = useNavigate();

  if (simulationMode === 'loading') return <DashboardSkeleton />;
  if (simulationMode === 'error') return <ErrorState onRetry={() => setSimulationMode('normal')} />;

  const approvedCount = events.filter((e) => e.status === 'approved').length;
  const pendingEvents = events.filter((e) => e.status === 'pending');
  const totalParticipations = events
    .filter((e) => e.status === 'approved')
    .reduce((acc, e) => acc + e.registeredCount, 0);

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Institutional Operations Overview
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            University-wide event governance, venue capacity, and club compliance across VIT Bhopal.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => navigate('/campus/admin/calendar')}>
            Campus Calendar
          </Button>
          <Button variant="primary" size="sm" onClick={() => navigate('/campus/admin/approvals')}>
            Review Queue ({pendingEvents.length})
          </Button>
        </div>
      </div>

      {/* Venue Conflict Alert Banner when conflicts exist */}
      {conflicts.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[16px] border border-[var(--warning)]/35 bg-[var(--warning-soft)] px-5 py-3.5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[var(--warning)] shrink-0 mt-0.5" />
            <div>
              <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                {conflicts.length} campus venue {conflicts.length === 1 ? 'overlap' : 'overlaps'} detected
              </div>
              <p className="text-[13px] text-[var(--text-secondary)]">
                {conflicts[0].venueName} on {conflicts[0].date}: {conflicts[0].eventA.title} overlaps with{' '}
                {conflicts[0].eventB.title}.
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/campus/admin/calendar')}
            className="shrink-0"
          >
            Resolve in Calendar
          </Button>
        </div>
      )}

      {/* University KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] font-medium text-[var(--text-secondary)]">
            Approved Live Events
          </div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            {approvedCount}
          </div>
          <div className="text-[12px] text-[var(--success)]">Autumn Semester ’26</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] font-medium text-[var(--text-secondary)]">
            Awaiting DSW Approval
          </div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--warning)]">
            {pendingEvents.length}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">Median SLA: 6 hours</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] font-medium text-[var(--text-secondary)]">
            Student Participations
          </div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            {totalParticipations.toLocaleString()}
          </div>
          <div className="text-[12px] text-[var(--success)]">+24% vs Oct</div>
        </Card>
        <Card padding="md" className="space-y-1">
          <div className="text-[12.5px] font-medium text-[var(--text-secondary)]">
            Active Clubs & Venues
          </div>
          <div className="font-mono-tabular text-[26px] font-semibold text-[var(--text-primary)]">
            {clubs.length} / {venues.length}
          </div>
          <div className="text-[12px] text-[var(--text-secondary)]">96.8% policy compliance</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="md" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Campus Engagement Growth
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Monthly verified student event registrations
              </p>
            </div>
            <Link
              to="/campus/admin/analytics"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
            >
              Analytics <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <AreaTrendChart data={CAMPUS_TREND} valueSuffix="students" />
        </Card>

        <Card padding="md" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Top Clubs by Compliance
            </h2>
            <Link
              to="/campus/admin/clubs"
              className="text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
            >
              Directory
            </Link>
          </div>
          <CleanBarList
            items={clubs.slice(0, 5).map((c) => ({
              label: c.shortName,
              value: c.complianceScore,
              maxValue: 100,
              hint: `${c.complianceScore}% · ${c.eventsHosted} events`,
              tone: 'success',
            }))}
          />
        </Card>
      </div>

      {/* Quick Approval Queue Snapshot */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--warning)]" />
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Pending Approval Proposals
            </h2>
          </div>
          <Link
            to="/campus/admin/approvals"
            className="text-[13px] font-medium text-[var(--accent-text)] hover:underline"
          >
            Open queue
          </Link>
        </div>
        {pendingEvents.length === 0 ? (
          <div className="p-8 text-center text-[13.5px] text-[var(--text-secondary)] flex items-center justify-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
            All submitted club proposals have been reviewed.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {pendingEvents.map((ev) => {
              const hasConflict = conflicts.some(
                (c) => c.eventA.id === ev.id || c.eventB.id === ev.id
              );
              return (
                <div
                  key={ev.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold text-[var(--text-primary)]">
                        {ev.title}
                      </span>
                      {hasConflict && (
                        <Badge tone="warning" dot>
                          Venue Overlap
                        </Badge>
                      )}
                    </div>
                    <div className="text-[13px] text-[var(--text-secondary)]">
                      {ev.clubName} · {ev.displayDate} ({ev.startTime}–{ev.endTime}) · {ev.venueName}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate('/campus/admin/approvals')}
                    >
                      Inspect
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => updateEventApproval(ev.id, 'approved')}
                    >
                      Approve
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
