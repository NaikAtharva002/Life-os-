import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  Database,
  Lock,
  Megaphone,
  PlusSquare,
  QrCode,
  RotateCcw,
  Search,
  ShieldCheck,
  Ticket,
  Trash2,
  Users,
  BarChart3,
  FileText,
  Landmark,
  Settings,
  DollarSign,
} from 'lucide-react';
import useStore from '../../store/useStore';
import {
  canAccessAdminWorkspace,
  canAccessClubWorkspace,
  getUnifiedAuthSnapshot,
  setCampusPreviewRole,
  subscribeUnifiedAuth,
  type CampusRole,
} from '../../lib/unifiedAuth';
import { usePlatform } from './context/PlatformContext';
import { DiscoverPage } from './pages/student/DiscoverPage';
import { ExplorePage } from './pages/student/ExplorePage';
import { CalendarPage } from './pages/student/CalendarPage';
import { MyRegistrationsPage } from './pages/student/MyRegistrationsPage';
import { EventDetailsPage } from './pages/student/EventDetailsPage';
import { DigitalPassesPage } from './pages/student/DigitalPassesPage';
import { CampusClubsPage } from './pages/student/CampusClubsPage';
import { CampusAnnouncementsPage } from './pages/student/CampusAnnouncementsPage';
import { ClubOverviewPage } from './pages/club/ClubOverviewPage';
import { ClubEventsPage } from './pages/club/ClubEventsPage';
import { ClubCreateEventPage } from './pages/club/ClubCreateEventPage';
import { ClubRegistrationsPage } from './pages/club/ClubRegistrationsPage';
import { ClubAttendancePage } from './pages/club/ClubAttendancePage';
import { ClubPaymentsPage } from './pages/club/ClubPaymentsPage';
import { ClubVolunteersPage } from './pages/club/ClubVolunteersPage';
import { ClubAnnouncementsPage } from './pages/club/ClubAnnouncementsPage';
import { ClubAnalyticsPage } from './pages/club/ClubAnalyticsPage';
import { ClubSettingsPage } from './pages/club/ClubSettingsPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminApprovalsPage } from './pages/admin/AdminApprovalsPage';
import { AdminCalendarPage } from './pages/admin/AdminCalendarPage';
import { AdminVenuesPage } from './pages/admin/AdminVenuesPage';
import { AdminClubsPage } from './pages/admin/AdminClubsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { RegisterModal } from './components/events/RegisterModal';
import { DigitalPassModal } from './components/events/DigitalPassModal';

export type CampusSection =
  | 'discover'
  | 'explore'
  | 'registrations'
  | 'calendar'
  | 'passes'
  | 'clubs'
  | 'announcements'
  | 'event-detail'
  | 'club'
  | 'club-events'
  | 'club-create'
  | 'club-registrations'
  | 'club-attendance'
  | 'club-payments'
  | 'club-volunteers'
  | 'club-announcements'
  | 'club-analytics'
  | 'club-settings'
  | 'admin'
  | 'admin-approvals'
  | 'admin-calendar'
  | 'admin-venues'
  | 'admin-clubs'
  | 'admin-analytics'
  | 'admin-reports';

const STUDENT_TABS: Array<{
  id: CampusSection;
  viewId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'discover', viewId: 'campus', label: 'Discover', icon: Compass },
  { id: 'explore', viewId: 'campus-explore', label: 'Explore', icon: Search },
  { id: 'registrations', viewId: 'campus-registrations', label: 'Registrations', icon: ClipboardList },
  { id: 'calendar', viewId: 'campus-calendar', label: 'Calendar', icon: Calendar },
  { id: 'passes', viewId: 'campus-passes', label: 'Digital Passes', icon: Ticket },
  { id: 'clubs', viewId: 'campus-clubs', label: 'Clubs', icon: Users },
  { id: 'announcements', viewId: 'campus-announcements', label: 'Announcements', icon: Megaphone },
];

const CLUB_TABS: Array<{
  id: CampusSection;
  viewId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'club', viewId: 'campus-club', label: 'Overview', icon: Users },
  { id: 'club-events', viewId: 'campus-club-events', label: 'Events', icon: Calendar },
  { id: 'club-create', viewId: 'campus-club-create', label: 'Create', icon: PlusSquare },
  { id: 'club-registrations', viewId: 'campus-club-registrations', label: 'Roster', icon: ClipboardList },
  { id: 'club-attendance', viewId: 'campus-club-attendance', label: 'QR Gate', icon: QrCode },
  { id: 'club-payments', viewId: 'campus-club-payments', label: 'Payments', icon: DollarSign },
  { id: 'club-volunteers', viewId: 'campus-club-volunteers', label: 'Volunteers', icon: ShieldCheck },
  { id: 'club-announcements', viewId: 'campus-club-announcements', label: 'Broadcasts', icon: Megaphone },
  { id: 'club-analytics', viewId: 'campus-club-analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'club-settings', viewId: 'campus-club-settings', label: 'Settings', icon: Settings },
];

const ADMIN_TABS: Array<{
  id: CampusSection;
  viewId: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'admin', viewId: 'campus-admin', label: 'Overview', icon: Building2 },
  { id: 'admin-approvals', viewId: 'campus-admin-approvals', label: 'Approvals', icon: CheckCircle2 },
  { id: 'admin-calendar', viewId: 'campus-admin-calendar', label: 'Conflicts', icon: Calendar },
  { id: 'admin-venues', viewId: 'campus-admin-venues', label: 'Venues', icon: Landmark },
  { id: 'admin-clubs', viewId: 'campus-admin-clubs', label: 'Clubs', icon: Users },
  { id: 'admin-analytics', viewId: 'campus-admin-analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'admin-reports', viewId: 'campus-admin-reports', label: 'Reports', icon: FileText },
];

export const CampusModulePage: React.FC<{ section: CampusSection }> = ({ section }) => {
  const setActiveView = useStore((s) => s.setActiveView);
  const {
    dataSourceMode,
    previewCatalogActive,
    clearPreviewSeedData,
    resetDemoData,
    unreadNotificationsCount,
  } = usePlatform();

  const [authState, setAuthState] = useState(() => getUnifiedAuthSnapshot());

  useEffect(() => {
    return subscribeUnifiedAuth(() => setAuthState(getUnifiedAuthSnapshot()));
  }, []);

  const isClubRoute = section.startsWith('club');
  const isAdminRoute = section.startsWith('admin');
  const hasClubAccess = canAccessClubWorkspace(authState.campusRole);
  const hasAdminAccess = canAccessAdminWorkspace(authState.campusRole);
  const accessDenied =
    (isClubRoute && !hasClubAccess) || (isAdminRoute && !hasAdminAccess);

  const handleRoleSwitch = (role: CampusRole) => {
    if (authState.campusRoleSource === 'verified-claim') return;
    setCampusPreviewRole(role);
    if (role === 'student' && (isClubRoute || isAdminRoute)) {
      setActiveView('campus');
    } else if (role === 'club' && isAdminRoute) {
      setActiveView('campus-club');
    }
  };

  return (
    <div className="campus-scope space-y-5 animate-fade-in">
      {/* Unified Inline Campus Bar (No duplicate sidebar or duplicate top navbar) */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-3 sm:p-4 shadow-[var(--shadow-xs)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              VITB Campus
            </span>
            <span
              className={`badge ${
                dataSourceMode === 'remote' ? 'badge-success' : 'badge-silver'
              } flex items-center gap-1`}
              title={
                dataSourceMode === 'remote'
                  ? 'Connected to configured Campus REST API'
                  : 'Local browser storage preview — not a production backend'
              }
            >
              <Database className="w-3 h-3" />
              {dataSourceMode === 'remote'
                ? 'Live Backend API'
                : previewCatalogActive
                ? 'Local Preview · Demo Catalog'
                : 'Local Workspace (Custom Only)'}
            </span>
            {unreadNotificationsCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveView('campus-announcements')}
                className="badge badge-brick cursor-pointer"
              >
                {unreadNotificationsCount} campus alert{unreadNotificationsCount > 1 ? 's' : ''}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Role Access Switcher (explicitly marked Local Preview unless Supabase app_metadata claim locks it) */}
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1"
              aria-label="Campus role access"
            >
              {(['student', 'club', 'admin'] as const).map((role) => {
                const active = authState.campusRole === role;
                const locked = authState.campusRoleSource === 'verified-claim' && !active;
                return (
                  <button
                    key={role}
                    type="button"
                    disabled={locked}
                    onClick={() => handleRoleSwitch(role)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>

            {dataSourceMode === 'local-preview' && (
              <>
                {previewCatalogActive ? (
                  <button
                    type="button"
                    onClick={clearPreviewSeedData}
                    className="btn btn-ghost btn-sm"
                    title="Clear seeded demo catalog entries and keep clean local state"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Seed Catalog</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resetDemoData}
                    className="btn btn-secondary btn-sm"
                    title="Load VITB demo events catalog"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Load Demo Catalog</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Student Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Campus student sections">
          {STUDENT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id || (tab.id === 'explore' && section === 'event-detail');
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(tab.viewId)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-white shadow-xs'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Role-gated Club Navigation Strip */}
        {hasClubAccess && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-[var(--border)]">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-tertiary)] mr-1 shrink-0">
              Club
            </span>
            {CLUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.viewId)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Role-gated Admin Navigation Strip */}
        {hasAdminAccess && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 border-t border-[var(--border)]">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-tertiary)] mr-1 shrink-0">
              Admin
            </span>
            {ADMIN_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = section === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveView(tab.viewId)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* RBAC Enforcement Notice */}
      {accessDenied ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-8 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--warning-soft)] text-[var(--warning)] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            {isAdminRoute ? 'University Admin Role Required' : 'Club Coordinator Role Required'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Your current Campus permission is set to <strong className="capitalize">{authState.campusRole}</strong>. Switch to the authorized role in the Campus role switcher above (Local Preview) or sign in with an authorized institutional claim.
          </p>
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setActiveView('campus')}
              className="btn btn-primary btn-sm"
            >
              Return to Student Discover
            </button>
          </div>
        </div>
      ) : (
        <>
          {section === 'discover' && <DiscoverPage />}
          {section === 'explore' && <ExplorePage />}
          {section === 'registrations' && <MyRegistrationsPage />}
          {section === 'calendar' && <CalendarPage />}
          {section === 'passes' && <DigitalPassesPage />}
          {section === 'clubs' && <CampusClubsPage />}
          {section === 'announcements' && <CampusAnnouncementsPage />}
          {section === 'event-detail' && <EventDetailsPage />}

          {section === 'club' && <ClubOverviewPage />}
          {section === 'club-events' && <ClubEventsPage />}
          {section === 'club-create' && <ClubCreateEventPage />}
          {section === 'club-registrations' && <ClubRegistrationsPage />}
          {section === 'club-attendance' && <ClubAttendancePage />}
          {section === 'club-payments' && <ClubPaymentsPage />}
          {section === 'club-volunteers' && <ClubVolunteersPage />}
          {section === 'club-announcements' && <ClubAnnouncementsPage />}
          {section === 'club-analytics' && <ClubAnalyticsPage />}
          {section === 'club-settings' && <ClubSettingsPage />}

          {section === 'admin' && <AdminOverviewPage />}
          {section === 'admin-approvals' && <AdminApprovalsPage />}
          {section === 'admin-calendar' && <AdminCalendarPage />}
          {section === 'admin-venues' && <AdminVenuesPage />}
          {section === 'admin-clubs' && <AdminClubsPage />}
          {section === 'admin-analytics' && <AdminAnalyticsPage />}
          {section === 'admin-reports' && <AdminReportsPage />}
        </>
      )}

      {/* Global Campus Modals (Registration + QR Digital Pass) */}
      <RegisterModal />
      <DigitalPassModal />
    </div>
  );
};

export default CampusModulePage;
