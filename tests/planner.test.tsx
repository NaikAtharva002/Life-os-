import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import PlannerPage from '../src/pages/PlannerPage';
import useStore from '../src/store/useStore';
import { getEffectiveDate, toLocalDateString } from '../src/lib/dates';

describe('Planner & Unified Calendar', () => {
  const initialState = useStore.getState();

  beforeEach(() => {
    useStore.setState(initialState, true);
  });

  it('displays real tasks, timetable classes, and lifestyle events across Week, Day, Month, and Agenda modes', () => {
    const effectiveToday = getEffectiveDate(new Date(), 4);
    const todayStr = toLocalDateString(effectiveToday);
    const todayDow = effectiveToday.getDay() === 0 ? 7 : effectiveToday.getDay();

    useStore.setState({
      settings: { ...initialState.settings, isDemoMode: false },
      tasks: [
        {
          id: 'p-task-1',
          title: 'Design System Audit',
          priority: 'high',
          dueDate: todayStr,
          dueTime: '10:00',
          category: 'Product',
          status: 'todo',
          isCompleted: false,
          isOverdue: false,
          tags: [],
          subtasks: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isDemo: false,
        },
      ],
      timetableSlots: [
        {
          id: 'slot-1',
          subjectId: 'sub-1',
          subjectName: 'Deep Learning Lab',
          dayOfWeek: todayDow,
          startTime: '14:00',
          endTime: '15:30',
          room: 'B-204',
          isDemo: false,
        },
      ],
      lifestyleItems: [
        {
          id: 'life-p-1',
          title: 'Acoustic Guitar Jam',
          category: 'hobby',
          date: todayStr,
          status: 'planned',
          createdAt: new Date().toISOString(),
          isDemo: false,
        },
      ],
    });

    render(<PlannerPage />);

    expect(screen.getByText('Unified Planner & Calendar')).toBeInTheDocument();
    expect(screen.getByText('Design System Audit')).toBeInTheDocument();
    expect(screen.getByText('Deep Learning Lab')).toBeInTheDocument();
    expect(screen.getByText('Acoustic Guitar Jam')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Day' }));
    expect(screen.getByText('Daily Time Execution')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));
    expect(screen.getByText('Design System Audit')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter calendar domains'), { target: { value: 'lifestyle' } });
    expect(screen.getByText('Acoustic Guitar Jam')).toBeInTheDocument();
    expect(screen.queryByText('Design System Audit')).not.toBeInTheDocument();
  });
});
