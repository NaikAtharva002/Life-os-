import type { OSDomainId } from '../types';

export type OSSectionName =
  | 'Command Center'
  | 'Life Management'
  | 'Intelligence Center'
  | 'Personal Development'
  | 'System Management';

export interface AppRouteMeta {
  id: string;
  path: string;
  title: string;
  section: OSSectionName;
  domainId: OSDomainId;
  inSidebar?: boolean;
}

export const OS_DOMAIN_META: Array<{
  id: OSDomainId;
  section: OSSectionName;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'command',
    section: 'Command Center',
    shortLabel: 'Command',
    description: 'Daily overview, priority queue, upcoming events, notifications, and cadence.',
  },
  {
    id: 'life',
    section: 'Life Management',
    shortLabel: 'Life',
    description: 'Tasks, projects, goals, habits, unified calendar, and knowledge vault.',
  },
  {
    id: 'intelligence',
    section: 'Intelligence Center',
    shortLabel: 'Intelligence',
    description: 'AI assistant with local RAG, analytics, causal links, and predictive guidance.',
  },
  {
    id: 'development',
    section: 'Personal Development',
    shortLabel: 'Growth',
    description: 'Learning, skills, career trajectory, fitness & wellness, and personal finance.',
  },
  {
    id: 'system',
    section: 'System Management',
    shortLabel: 'System',
    description: 'Integrations, data sovereignty, preferences, security, and configuration.',
  },
];

export const APP_ROUTES: AppRouteMeta[] = [
  // 1. COMMAND CENTER
  { id: 'dashboard', path: '/', title: 'Command Center', section: 'Command Center', domainId: 'command', inSidebar: true },
  { id: 'cadence', path: '/cadence', title: 'Focus & Review', section: 'Command Center', domainId: 'command', inSidebar: true },

  // 2. LIFE MANAGEMENT
  { id: 'tasks', path: '/tasks', title: 'Tasks & Projects', section: 'Life Management', domainId: 'life', inSidebar: true },
  { id: 'goals', path: '/goals', title: 'Goals & Milestones', section: 'Life Management', domainId: 'life', inSidebar: true },
  { id: 'habits', path: '/habits', title: 'Habits & Routines', section: 'Life Management', domainId: 'life', inSidebar: true },
  { id: 'calendar', path: '/calendar', title: 'Calendar & Schedule', section: 'Life Management', domainId: 'life', inSidebar: true },
  { id: 'obsidian', path: '/notes', title: 'Notes & Knowledge', section: 'Life Management', domainId: 'life', inSidebar: true },

  // 3. INTELLIGENCE CENTER
  { id: 'assistant', path: '/assistant', title: 'AI Assistant & RAG', section: 'Intelligence Center', domainId: 'intelligence', inSidebar: true },
  { id: 'analytics', path: '/analytics', title: 'Personal Analytics', section: 'Intelligence Center', domainId: 'intelligence', inSidebar: true },
  { id: 'insights', path: '/insights', title: 'Causal & Predictive', section: 'Intelligence Center', domainId: 'intelligence', inSidebar: true },

  // 4. PERSONAL DEVELOPMENT
  { id: 'academics', path: '/academics', title: 'Learning Management', section: 'Personal Development', domainId: 'development', inSidebar: true },
  { id: 'career', path: '/career', title: 'Skills & Career', section: 'Personal Development', domainId: 'development', inSidebar: true },
  { id: 'fitness', path: '/fitness', title: 'Fitness & Wellness', section: 'Personal Development', domainId: 'development', inSidebar: true },
  { id: 'finance', path: '/finance', title: 'Personal Finance', section: 'Personal Development', domainId: 'development', inSidebar: true },

  // 5. SYSTEM MANAGEMENT
  { id: 'settings', path: '/settings', title: 'Settings', section: 'System Management', domainId: 'system', inSidebar: true },

  // Preserved direct/legacy routes
  { id: 'learning', path: '/learning', title: 'Learning Management', section: 'Personal Development', domainId: 'development', inSidebar: false },
  { id: 'universe', path: '/universe', title: 'Knowledge Universe', section: 'Life Management', domainId: 'life', inSidebar: false },
  { id: 'focus', path: '/focus', title: 'Deep Focus', section: 'Command Center', domainId: 'command', inSidebar: false },
  { id: 'review', path: '/review', title: 'Evening Review', section: 'Command Center', domainId: 'command', inSidebar: false },
  { id: 'history', path: '/history', title: 'Review Archive', section: 'Command Center', domainId: 'command', inSidebar: false },
  { id: 'design-system', path: '/design-system', title: 'Design Tokens', section: 'System Management', domainId: 'system', inSidebar: false },
];

export function viewIdToPath(viewId: string): string {
  if (viewId === 'system') return '/settings';
  const match = APP_ROUTES.find((r) => r.id === viewId);
  return match ? match.path : '/';
}

export function pathToViewMeta(pathname: string): AppRouteMeta {
  const normalized =
    pathname === '/today'
      ? '/'
      : pathname === '/system'
      ? '/settings'
      : pathname;
  return (
    APP_ROUTES.find((r) => r.path === normalized) || {
      id: 'dashboard',
      path: '/',
      title: 'Command Center',
      section: 'Command Center',
      domainId: 'command',
    }
  );
}
