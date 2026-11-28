export type RouteSection = 'Daily Loop' | 'Student Hub' | 'Finance' | 'Campus' | 'Cadence' | 'System';

export interface AppRouteMeta {
  id: string;
  path: string;
  title: string;
  section: RouteSection;
}

export const APP_ROUTES: AppRouteMeta[] = [
  { id: 'dashboard', path: '/', title: 'Today', section: 'Daily Loop' },
  { id: 'tasks', path: '/tasks', title: 'Tasks', section: 'Daily Loop' },
  { id: 'goals', path: '/goals', title: 'Goals', section: 'Daily Loop' },
  { id: 'habits', path: '/habits', title: 'Habits', section: 'Daily Loop' },

  { id: 'academics', path: '/academics', title: 'Academics', section: 'Student Hub' },
  { id: 'fitness', path: '/fitness', title: 'Fitness', section: 'Student Hub' },
  { id: 'career', path: '/career', title: 'Career', section: 'Student Hub' },
  { id: 'lifestyle', path: '/lifestyle', title: 'Lifestyle', section: 'Student Hub' },
  { id: 'obsidian', path: '/notes', title: 'Notes', section: 'Student Hub' },

  // Finance (PAISA Integrated Module)
  { id: 'finance', path: '/finance', title: 'Finance Dashboard', section: 'Finance' },
  { id: 'finance-transactions', path: '/finance/transactions', title: 'Transactions', section: 'Finance' },
  { id: 'finance-budgets', path: '/finance/budgets', title: 'Budgets', section: 'Finance' },
  { id: 'finance-goals', path: '/finance/goals', title: 'Savings Goals', section: 'Finance' },
  { id: 'finance-recurring', path: '/finance/recurring', title: 'Recurring Payments', section: 'Finance' },
  { id: 'finance-accounts', path: '/finance/accounts', title: 'Bank Accounts', section: 'Finance' },
  { id: 'finance-analytics', path: '/finance/analytics', title: 'Finance Analytics', section: 'Finance' },
  { id: 'finance-insights', path: '/finance/insights', title: 'AI Financial Insights', section: 'Finance' },

  // Campus (VITB Events Integrated Module)
  { id: 'campus', path: '/campus', title: 'Discover Events', section: 'Campus' },
  { id: 'campus-explore', path: '/campus/explore', title: 'Explore Events', section: 'Campus' },
  { id: 'campus-registrations', path: '/campus/registrations', title: 'My Registrations', section: 'Campus' },
  { id: 'campus-calendar', path: '/campus/calendar', title: 'Event Calendar', section: 'Campus' },
  { id: 'campus-passes', path: '/campus/passes', title: 'Digital Passes', section: 'Campus' },
  { id: 'campus-clubs', path: '/campus/clubs', title: 'Clubs Directory', section: 'Campus' },
  { id: 'campus-announcements', path: '/campus/announcements', title: 'Campus Announcements', section: 'Campus' },

  // Campus Club Console (role: club | admin)
  { id: 'campus-club', path: '/campus/club', title: 'Club Command Center', section: 'Campus' },
  { id: 'campus-club-events', path: '/campus/club/events', title: 'Club Events', section: 'Campus' },
  { id: 'campus-club-create', path: '/campus/club/create', title: 'Create Event', section: 'Campus' },
  { id: 'campus-club-registrations', path: '/campus/club/registrations', title: 'Club Registrations', section: 'Campus' },
  { id: 'campus-club-attendance', path: '/campus/club/attendance', title: 'QR Gate Check-in', section: 'Campus' },
  { id: 'campus-club-payments', path: '/campus/club/payments', title: 'Club Payments', section: 'Campus' },
  { id: 'campus-club-volunteers', path: '/campus/club/volunteers', title: 'Volunteer Crew', section: 'Campus' },
  { id: 'campus-club-announcements', path: '/campus/club/announcements', title: 'Club Broadcasts', section: 'Campus' },
  { id: 'campus-club-analytics', path: '/campus/club/analytics', title: 'Club Analytics', section: 'Campus' },
  { id: 'campus-club-settings', path: '/campus/club/settings', title: 'Club Settings', section: 'Campus' },

  // Campus Admin Console (role: admin)
  { id: 'campus-admin', path: '/campus/admin', title: 'University Admin', section: 'Campus' },
  { id: 'campus-admin-approvals', path: '/campus/admin/approvals', title: 'Event Approvals', section: 'Campus' },
  { id: 'campus-admin-calendar', path: '/campus/admin/calendar', title: 'Venue Conflict Calendar', section: 'Campus' },
  { id: 'campus-admin-venues', path: '/campus/admin/venues', title: 'Campus Venues', section: 'Campus' },
  { id: 'campus-admin-clubs', path: '/campus/admin/clubs', title: 'Official Club Registry', section: 'Campus' },
  { id: 'campus-admin-analytics', path: '/campus/admin/analytics', title: 'University Analytics', section: 'Campus' },
  { id: 'campus-admin-reports', path: '/campus/admin/reports', title: 'Attendance & OD Reports', section: 'Campus' },

  // Cadence & System
  { id: 'focus', path: '/focus', title: 'Deep Focus', section: 'Cadence' },
  { id: 'review', path: '/review', title: 'Evening Review', section: 'Cadence' },
  { id: 'history', path: '/history', title: 'Review Archive', section: 'Cadence' },
  { id: 'analytics', path: '/analytics', title: 'Analytics', section: 'Cadence' },
  { id: 'universe', path: '/universe', title: 'Knowledge Universe', section: 'Cadence' },
  { id: 'assistant', path: '/assistant', title: 'RIT', section: 'Cadence' },
  { id: 'settings', path: '/settings', title: 'Settings', section: 'System' },
  { id: 'design-system', path: '/design-system', title: 'Design Tokens', section: 'System' },
];

export function viewIdToPath(viewId: string): string {
  const match = APP_ROUTES.find((r) => r.id === viewId);
  return match ? match.path : '/';
}

export function pathToViewMeta(pathname: string): AppRouteMeta {
  const normalized = pathname === '/today' ? '/' : pathname;
  if (normalized === '/rit') {
    return (
      APP_ROUTES.find((r) => r.id === 'assistant') || {
        id: 'assistant',
        path: '/assistant',
        title: 'RIT',
        section: 'Cadence',
      }
    );
  }
  if (normalized.startsWith('/campus/events/')) {
    return {
      id: 'campus-event-detail',
      path: normalized,
      title: 'Event Details',
      section: 'Campus',
    };
  }
  return (
    APP_ROUTES.find((r) => r.path === normalized) || {
      id: 'dashboard',
      path: '/',
      title: 'Today',
      section: 'Daily Loop',
    }
  );
}
