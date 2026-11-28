import React, { useMemo } from 'react';
import {
  LayoutDashboard,
  Compass,
  CheckSquare,
  Target,
  Repeat,
  Calendar,
  FileText,
  Sparkles,
  BarChart3,
  BrainCircuit,
  GraduationCap,
  Briefcase,
  Dumbbell,
  DollarSign,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
  HelpCircle,
  Moon,
  Sun,
  Monitor,
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import useStore from '../store/useStore';
import { todayLocal } from '../lib/dates';
import { useOptionalAuth } from '../contexts/AuthContext';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  onOpenShortcutsHelp?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  warning?: boolean;
  aliases?: string[];
}

interface NavDomainGroup {
  id: string;
  label: string;
  items: NavItem[];
}

export default function Sidebar({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
  onOpenShortcutsHelp,
}: SidebarProps) {
  const activeView = useStore((s) => s.activeView);
  const setActiveView = useStore((s) => s.setActiveView);
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const settings = useStore((s) => s.settings);
  const setTheme = useStore((s) => s.setTheme);
  const auth = useOptionalAuth();

  const todayStr = todayLocal(settings.dayStartHour);
  const overdueCount = useMemo(
    () =>
      tasks.filter(
        (t) => !t.isCompleted && !t.isArchived && (t.isOverdue || (t.dueDate && t.dueDate < todayStr))
      ).length,
    [tasks, todayStr]
  );

  const todayTasksCount = useMemo(
    () => tasks.filter((t) => !t.isCompleted && !t.isArchived && t.dueDate === todayStr).length,
    [tasks, todayStr]
  );

  const criticalGoalsCount = useMemo(
    () => goals.filter((g) => !g.isArchived && g.priority === 'critical' && g.progress < 100).length,
    [goals]
  );

  const attendanceWarning = useMemo(
    () =>
      academicSubjects.some(
        (sub) =>
          sub.totalClasses > 0 &&
          (sub.attendedClasses / sub.totalClasses) * 100 < sub.targetAttendancePercentage
      ),
    [academicSubjects]
  );

  const domainGroups: NavDomainGroup[] = [
    {
      id: 'command',
      label: 'Command Center',
      items: [
        {
          id: 'dashboard',
          label: 'Command Center',
          icon: LayoutDashboard,
          badge: todayTasksCount > 0 ? todayTasksCount : undefined,
        },
        {
          id: 'cadence',
          label: 'Focus & Review',
          icon: Compass,
          aliases: ['focus', 'review', 'history'],
        },
      ],
    },
    {
      id: 'life',
      label: 'Life Management',
      items: [
        {
          id: 'tasks',
          label: 'Tasks & Projects',
          icon: CheckSquare,
          badge: overdueCount > 0 ? overdueCount : undefined,
          warning: overdueCount > 0,
        },
        {
          id: 'goals',
          label: 'Goals & Milestones',
          icon: Target,
          badge: criticalGoalsCount > 0 ? criticalGoalsCount : undefined,
        },
        { id: 'habits', label: 'Habits & Routines', icon: Repeat },
        { id: 'calendar', label: 'Calendar & Schedule', icon: Calendar },
        { id: 'obsidian', label: 'Notes & Knowledge', icon: FileText, aliases: ['universe'] },
      ],
    },
    {
      id: 'intelligence',
      label: 'Intelligence Center',
      items: [
        { id: 'assistant', label: 'AI Assistant', icon: Sparkles },
        { id: 'analytics', label: 'Personal Analytics', icon: BarChart3 },
        { id: 'insights', label: 'Insights', icon: BrainCircuit },
      ],
    },
    {
      id: 'development',
      label: 'Personal Development',
      items: [
        {
          id: 'academics',
          label: 'Learning',
          icon: GraduationCap,
          warning: attendanceWarning,
          aliases: ['learning'],
        },
        { id: 'career', label: 'Skills & Career', icon: Briefcase },
        { id: 'fitness', label: 'Fitness & Wellness', icon: Dumbbell },
        { id: 'finance', label: 'Personal Finance', icon: DollarSign },
      ],
    },
  ];

  const handleNavigate = (viewId: string) => {
    setActiveView(viewId);
    setMobileOpen(false);
  };

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeView === item.id || Boolean(item.aliases?.includes(activeView));

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleNavigate(item.id)}
        className={`sidebar-nav-item ${isActive ? 'active' : ''}`}
        title={collapsed ? item.label : undefined}
        aria-current={isActive ? 'page' : undefined}
      >
        <Icon size={16} strokeWidth={isActive ? 2.2 : 1.8} style={{ flexShrink: 0 }} />
        {!collapsed && (
          <>
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.label}
            </span>
            {item.badge !== undefined && (
              <span
                className="font-tabular"
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  background: item.warning ? 'var(--status-danger-bg)' : 'var(--bg-hover)',
                  color: item.warning ? 'var(--status-danger)' : 'var(--text-secondary)',
                }}
              >
                {item.badge}
              </span>
            )}
            {item.warning && item.badge === undefined && (
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: 'var(--status-danger)',
                  flexShrink: 0,
                }}
                title="Attention needed"
              />
            )}
          </>
        )}
      </button>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="modal-overlay"
          style={{ zIndex: 140 }}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}
        aria-label="Primary Sidebar Navigation"
      >
        {/* Brand Header */}
        <div className="sidebar-header">
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              color: 'var(--text-primary)',
            }}
          >
            <div className="sidebar-brand-mark">L</div>
            {!collapsed && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '13.5px', fontWeight: 700, letterSpacing: '-0.02em' }}>
                  LIFE OS
                </span>
                <span className="badge badge-brick font-tabular" style={{ fontSize: '9.5px', padding: '1px 5px' }}>
                  OS
                </span>
              </div>
            )}
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="btn btn-ghost btn-icon mobile-only"
              aria-label="Close navigation menu"
            >
              <X size={16} />
            </button>
            {!collapsed && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="btn btn-ghost btn-icon desktop-only"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Flat 5-Domain Navigation */}
        <nav className="sidebar-nav">
          {domainGroups.map((group, idx) => (
            <React.Fragment key={group.id}>
              {!collapsed ? (
                <div className="sidebar-section-label">{group.label}</div>
              ) : (
                idx > 0 && <div style={{ height: '8px' }} />
              )}
              {group.items.map(renderNavItem)}
            </React.Fragment>
          ))}
        </nav>

        {/* System Management Footer */}
        <div className="sidebar-footer">
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="sidebar-nav-item desktop-only"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronRight size={16} />
            </button>
          )}

          {!collapsed && (
            <div className="sidebar-section-label" style={{ padding: '0 4px 2px' }}>
              System Management
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              {renderNavItem({
                id: 'settings',
                label: 'Settings',
                icon: Settings,
                aliases: ['system', 'design-system'],
              })}
            </div>
            {!collapsed && onOpenShortcutsHelp && (
              <button
                type="button"
                onClick={onOpenShortcutsHelp}
                className="btn btn-ghost btn-icon"
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
              >
                <HelpCircle size={14} />
              </button>
            )}
          </div>

          {!collapsed && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => setTheme('dark')}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: settings.theme === 'dark' ? 'var(--bg-elevated)' : 'transparent',
                  color: settings.theme === 'dark' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: settings.theme === 'dark' ? 'var(--shadow-xs)' : 'none',
                }}
              >
                <Moon size={12} /> Obsidian
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '5px',
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: 'none',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: settings.theme === 'light' ? 'var(--bg-surface)' : 'transparent',
                  color: settings.theme === 'light' ? 'var(--text-primary)' : 'var(--text-muted)',
                  boxShadow: settings.theme === 'light' ? 'var(--shadow-xs)' : 'none',
                }}
              >
                <Sun size={12} /> Paper
              </button>
            </div>
          )}

          {!collapsed && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
                padding: '2px 6px',
                fontSize: '11px',
                color: 'var(--text-muted)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Monitor size={12} />
                <span>Local-First · IndexedDB</span>
              </span>
              {auth?.user && (
                <button
                  type="button"
                  onClick={() => void auth.signOut()}
                  className="btn btn-ghost btn-icon"
                  title="Sign out to landing"
                  aria-label="Sign out"
                  style={{ width: '24px', height: '24px' }}
                >
                  <LogOut size={12} />
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
