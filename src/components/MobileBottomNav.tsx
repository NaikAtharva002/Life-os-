import React from 'react';
import { Sun, CheckSquare, CalendarDays, Target, Menu, Plus } from 'lucide-react';
import useStore from '../store/useStore';
import { filterVisible, todayLocal } from '../lib/dates';

export interface MobileBottomNavProps {
  onOpenMenu: () => void;
  onQuickCreate: () => void;
}

export default function MobileBottomNav({ onOpenMenu, onQuickCreate }: MobileBottomNavProps) {
  const activeView = useStore((s) => s.activeView);
  const setActiveView = useStore((s) => s.setActiveView);
  const rawTasks = useStore((s) => s.tasks);
  const isDemoMode = useStore((s) => s.settings.isDemoMode);

  const todayStr = todayLocal();
  const overdueCount = filterVisible(rawTasks, isDemoMode).filter(
    (t) => !t.isCompleted && !t.isArchived && (t.isOverdue || (t.dueDate && t.dueDate < todayStr))
  ).length;

  const isMoreActive = !['dashboard', 'tasks', 'planner'].includes(activeView);

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
      <div className="mobile-bottom-nav-inner">
        <button
          type="button"
          onClick={() => setActiveView('dashboard')}
          className={`mobile-bottom-nav-item ${activeView === 'dashboard' ? 'active' : ''}`}
          aria-label="Today"
          aria-current={activeView === 'dashboard' ? 'page' : undefined}
        >
          <div className="mobile-bottom-nav-icon-wrapper">
            <Sun size={19} strokeWidth={activeView === 'dashboard' ? 2.2 : 1.8} />
          </div>
          <span className="mobile-bottom-nav-label">Today</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('tasks')}
          className={`mobile-bottom-nav-item ${activeView === 'tasks' ? 'active' : ''}`}
          aria-label="Tasks"
          aria-current={activeView === 'tasks' ? 'page' : undefined}
        >
          <div className="mobile-bottom-nav-icon-wrapper">
            <CheckSquare size={19} strokeWidth={activeView === 'tasks' ? 2.2 : 1.8} />
            {overdueCount > 0 && (
              <span className="mobile-bottom-nav-badge">
                {overdueCount > 9 ? '9+' : overdueCount}
              </span>
            )}
          </div>
          <span className="mobile-bottom-nav-label">Tasks</span>
        </button>

        <button
          type="button"
          onClick={onQuickCreate}
          className="mobile-bottom-nav-quick-add"
          aria-label="Quick Add"
          title="Quick Add"
        >
          <Plus size={20} strokeWidth={2.5} />
        </button>

        <button
          type="button"
          onClick={() => setActiveView('planner')}
          className={`mobile-bottom-nav-item ${activeView === 'planner' ? 'active' : ''}`}
          aria-label="Planner"
          aria-current={activeView === 'planner' ? 'page' : undefined}
        >
          <div className="mobile-bottom-nav-icon-wrapper">
            <CalendarDays size={19} strokeWidth={activeView === 'planner' ? 2.2 : 1.8} />
          </div>
          <span className="mobile-bottom-nav-label">Planner</span>
        </button>

        <button
          type="button"
          onClick={onOpenMenu}
          className={`mobile-bottom-nav-item ${isMoreActive ? 'active' : ''}`}
          aria-label="Student Hub and More"
        >
          <div className="mobile-bottom-nav-icon-wrapper">
            {isMoreActive ? <Target size={19} strokeWidth={2.2} /> : <Menu size={19} strokeWidth={1.8} />}
          </div>
          <span className="mobile-bottom-nav-label">Hub</span>
        </button>
      </div>
    </nav>
  );
}
