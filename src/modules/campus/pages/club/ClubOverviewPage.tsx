import React from 'react';
import { ArrowUpRight, Calendar, MapPin, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { AreaTrendChart, CleanBarList } from '../../components/ui/Charts';
import { DashboardSkeleton } from '../../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../../components/ui/StateBlocks';
import { usePlatform } from '../../context/PlatformContext';

const VELOCITY_DATA = [
  { label: 'Nov 16', value: 42 },
  { label: 'Nov 18', value: 68 },
  { label: 'Nov 20', value: 94 },
  { label: 'Nov 22', value: 128 },
  { label: 'Nov 24', value: 185 },
  { label: 'Nov 26', value: 246 },
  { label: 'Nov 27', value: 312 },
];

export const ClubOverviewPage: React.FC = () => {
  const {
    events,
    registrations,
    activeClub,
    verifyPayment,
    openPassModal,
    simulationMode,
    setSimulationMode,
  } = usePlatform();
  const navigate = useNavigate();

  if (simulationMode === 'loading') return <DashboardSkeleton />;
  if (simulationMode === 'error') return <ErrorState onRetry={() => setSimulationMode('normal')} />;
  if (simulationMode === 'empty') {
    return (
      <EmptyState
        title="No club events created yet"
        description="Launch your first campus event using the guided 5-step builder."
        actionLabel="Create Event"
        onAction={() => {
          setSimulationMode('normal');
          navigate('/campus/club/create');
        }}
      />
    );
  }

  const clubEvents = events.filter((e) => e.clubId === activeClub.id);
  const totalRegs = clubEvents.reduce((sum, e) => sum + e.registeredCount, 0) + registrations.length;
  const pendingPayments = registrations.filter((r) => r.paymentStatus === 'pending').length;
  const confirmedCount = Math.max(0, totalRegs - pendingPayments);
  const totalCheckedIn =
    clubEvents.reduce((sum, e) => sum + e.checkedInCount, 0) +
    registrations.filter((r) => r.passStatus === 'checked_in').length;

  const kpis = [
    { label: 'Total Events', value: clubEvents.length, hint: '+2 this month' },
    { label: 'Registrations', value: totalRegs.toLocaleString(), hint: '+18.4% vs Oct' },
    { label: 'Confirmed Participants', value: confirmedCount.toLocaleString(), hint: '96.2% verified' },
    {
      label: 'Pending Payments',
      value: pendingPayments,
      hint: pendingPayments > 0 ? 'Needs review' : 'All settled',
      warning: pendingPayments > 0,
    },
    { label: 'Attendance', value: totalCheckedIn, hint: 'Live gate scans' },
  ];

  const recentRegs = registrations.slice(0, 5);
  const upcomingClubEvents = clubEvents.filter((e) => e.status === 'approved').slice(0, 3);

  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            {activeClub.name}
          </h1>
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">
            Live registrations, check-ins, and upcoming schedules for your organizing team.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => navigate('/campus/club/attendance')}>
            Gate Check-in
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => navigate('/campus/club/create')}
          >
            Create Event
          </Button>
        </div>
      </div>

      {/* 5 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} padding="md" className="space-y-1.5">
            <div className="text-[12.5px] font-medium text-[var(--text-secondary)]">{kpi.label}</div>
            <div className="font-mono-tabular text-[26px] font-semibold tracking-tight text-[var(--text-primary)]">
              {kpi.value}
            </div>
            <div
              className={`text-[12px] font-medium ${
                kpi.warning ? 'text-[var(--warning)]' : 'text-[var(--success)]'
              }`}
            >
              {kpi.hint}
            </div>
          </Card>
        ))}
      </div>

      {/* Charts + Upcoming Club Events */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="md" className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                Registration Velocity
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary)]">
                Daily confirmed sign-ups across active club events
              </p>
            </div>
            <Link
              to="/campus/club/analytics"
              className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--accent-text)] hover:underline"
            >
              Deep analytics <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <AreaTrendChart data={VELOCITY_DATA} valueSuffix="registrations" />
        </Card>

        <Card padding="md" className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Seat Utilization
            </h2>
            <span className="text-[12px] text-[var(--text-tertiary)]">Live</span>
          </div>
          <CleanBarList
            items={upcomingClubEvents.map((ev) => ({
              label: ev.title,
              value: ev.registeredCount,
              maxValue: ev.capacity,
              hint: `${ev.registeredCount}/${ev.capacity}`,
              tone: ev.registeredCount / ev.capacity > 0.85 ? 'warning' : 'accent',
            }))}
          />
          <div className="pt-2 border-t border-[var(--border)] space-y-2.5">
            <div className="text-[12px] font-medium text-[var(--text-tertiary)] uppercase tracking-wider">
              Upcoming Club Events
            </div>
            {upcomingClubEvents.map((ev) => (
              <Link
                key={ev.id}
                to={`/campus/events/${ev.slug}`}
                className="flex items-center justify-between gap-2 rounded-[10px] p-2 hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {ev.title}
                  </div>
                  <div className="flex items-center gap-2 text-[11.5px] text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                      <Calendar className="h-3 w-3" /> {ev.displayDate}
                    </span>
                    <span className="inline-flex items-center gap-1 min-w-0 truncate">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{ev.venueName}</span>
                    </span>
                  </div>
                </div>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-tertiary)] shrink-0" />
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* Compact Recent Registrations Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
              Recent Registrations
            </h2>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Verify pending UPI passes or inspect participant QR tickets
            </p>
          </div>
          <Link
            to="/campus/club/registrations"
            className="text-[13px] font-medium text-[var(--accent-text)] hover:underline"
          >
            View all
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/50 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
                <th className="py-2.5 px-5">Participant</th>
                <th className="py-2.5 px-4">Reg No</th>
                <th className="py-2.5 px-4">Event</th>
                <th className="py-2.5 px-4">Payment</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] text-[13.5px]">
              {recentRegs.map((reg) => {
                const ev = events.find((e) => e.id === reg.eventId);
                return (
                  <tr key={reg.id} className="hover:bg-[var(--bg-hover)]/45 transition-colors">
                    <td className="py-3 px-5 font-medium text-[var(--text-primary)]">
                      {reg.studentName}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-[12.5px] text-[var(--text-secondary)]">
                      {reg.studentId}
                    </td>
                    <td className="py-3 px-4 text-[var(--text-secondary)] max-w-[220px] truncate">
                      {ev?.title ?? 'Campus Event'}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular">
                      {reg.amountPaid === 0 ? 'Free' : `₹${reg.amountPaid}`}
                    </td>
                    <td className="py-3 px-4">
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
                          ? 'Checked In'
                          : reg.passStatus === 'confirmed'
                          ? 'Confirmed'
                          : 'Pending UPI'}
                      </Badge>
                    </td>
                    <td className="py-3 px-5 text-right">
                      {reg.paymentStatus === 'pending' ? (
                        <Button
                          variant="subtle"
                          size="sm"
                          onClick={() => verifyPayment(reg.id)}
                        >
                          Verify
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openPassModal(reg.id)}
                        >
                          Pass
                        </Button>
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
