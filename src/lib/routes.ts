export interface AppRouteMeta {
  id: string;
  path: string;
  title: string;
  section: 'Command' | 'Dimensions' | 'Intelligence' | 'System';
}

export const APP_ROUTES: AppRouteMeta[] = [
  { id: 'dashboard', path: '/', title: 'Overview', section: 'Command' },
  { id: 'tasks', path: '/tasks', title: 'Tasks', section: 'Command' },
  { id: 'planner', path: '/planner', title: 'Planner & Calendar', section: 'Command' },
  { id: 'goals', path: '/goals', title: 'Goals', section: 'Command' },
  { id: 'habits', path: '/habits', title: 'Habits', section: 'Command' },
  { id: 'academics', path: '/academics', title: 'Academics', section: 'Dimensions' },
  { id: 'finance', path: '/finance', title: 'Finance', section: 'Dimensions' },
  { id: 'fitness', path: '/fitness', title: 'Fitness', section: 'Dimensions' },
  { id: 'career', path: '/career', title: 'Career', section: 'Dimensions' },
  { id: 'lifestyle', path: '/lifestyle', title: 'Lifestyle', section: 'Dimensions' },
  { id: 'obsidian', path: '/notes', title: 'Journal & Notes', section: 'Intelligence' },
  { id: 'focus', path: '/focus', title: 'Deep Focus', section: 'Intelligence' },
  { id: 'review', path: '/review', title: 'Evening Review', section: 'Intelligence' },
  { id: 'history', path: '/history', title: 'Review Archive', section: 'Intelligence' },
  { id: 'analytics', path: '/analytics', title: 'Analytics', section: 'Intelligence' },
  { id: 'universe', path: '/universe', title: 'Knowledge Universe', section: 'Intelligence' },
  { id: 'assistant', path: '/assistant', title: 'RIT Intelligence', section: 'Intelligence' },
  { id: 'settings', path: '/settings', title: 'Settings', section: 'System' },
  { id: 'design-system', path: '/design-system', title: 'Design Tokens', section: 'System' },
];

export function viewIdToPath(viewId: string): string {
  const match = APP_ROUTES.find((r) => r.id === viewId);
  return match ? match.path : '/';
}

export function pathToViewMeta(pathname: string): AppRouteMeta {
  const normalized =
    pathname === '/today'
      ? '/'
      : pathname === '/calendar'
      ? '/planner'
      : pathname === '/rit'
      ? '/assistant'
      : pathname;
  return (
    APP_ROUTES.find((r) => r.path === normalized) || {
      id: 'dashboard',
      path: '/',
      title: 'Overview',
      section: 'Command',
    }
  );
}
