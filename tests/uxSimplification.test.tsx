import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import GoalModal from '../src/components/GoalModal';
import TaskModal from '../src/components/TaskModal';
import HabitModal from '../src/components/HabitModal';
import ProjectModal from '../src/components/ProjectModal';
import useStore from '../src/store/useStore';
import { LifeOSRepository } from '../src/db/repository';
import { db } from '../src/db';
import { todayLocal } from '../src/lib/dates';

describe('Phase 10 — UX Simplification & Intelligent Defaults Validation', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await db.delete();
    await db.open();
    await useStore.getState().initializeFromDB();
    useStore.setState({
      isLoaded: true,
      goals: [],
      tasks: [],
      habits: [],
      careerProjects: [],
      toasts: [],
    });
  });

  it('creates a goal with minimal fields, offers post-create AI step breakdown, and persists milestones & tasks', async () => {
    const onClose = vi.fn();
    render(<GoalModal isOpen={true} onClose={onClose} />);

    // Simple default view: only Title, Description, Target Date + More options toggle
    expect(screen.getByLabelText(/Goal Title/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Description/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Target Date/i)).toBeInTheDocument();
    expect(screen.queryByText(/Lifecycle Status/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Goal Title/i), {
      target: { value: 'Save ₹1,00,000 Emergency Fund' },
    });
    fireEvent.change(screen.getByLabelText(/Target Date/i), {
      target: { value: '2026-12-30' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Create Goal$/i }));

    await waitFor(() => {
      expect(useStore.getState().goals).toHaveLength(1);
    });

    const createdGoal = useStore.getState().goals[0];
    // Intelligent defaults inferred finance lifeArea without manual setup
    expect(createdGoal.lifeArea).toBe('finance');
    expect(createdGoal.category).toBe('Wealth & Finance');

    // Optional post-create AI breakdown action appears
    const breakBtn = await screen.findByRole('button', {
      name: /Break this goal into smaller steps/i,
    });
    fireEvent.click(breakBtn);

    const acceptBtn = await screen.findByRole('button', { name: /Accept Selected Steps/i });
    fireEvent.click(acceptBtn);

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    const hydrated = await LifeOSRepository.initialize();
    const persistedGoal = hydrated.goals.find((g) => g.id === createdGoal.id)!;
    expect(persistedGoal.milestones.length).toBeGreaterThanOrEqual(1);
    expect(hydrated.tasks.some((t) => t.goalId === createdGoal.id)).toBe(true);
  });

  it('creates a task with minimal fields, suggests priority from deadline transparently, and hides advanced fields behind More options', async () => {
    const onClose = vi.fn();
    render(<TaskModal isOpen={true} onClose={onClose} />);

    // Advanced fields hidden initially
    expect(screen.queryByText(/Execution Notes/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Task Title/i), {
      target: { value: 'Submit Tax Receipt' },
    });
    fireEvent.change(screen.getByLabelText(/Due Date/i), {
      target: { value: todayLocal() },
    });

    // Transparent deadline-based suggestion appears without silently overwriting
    expect(screen.getByText(/Suggested priority:/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Apply suggestion/i }));

    // Reveal More options on demand
    fireEvent.click(screen.getByRole('button', { name: /More options/i }));
    expect(screen.getByText(/Execution Notes/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Create Task$/i }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    const hydrated = await LifeOSRepository.initialize();
    expect(hydrated.tasks).toHaveLength(1);
    expect(hydrated.tasks[0].title).toBe('Submit Tax Receipt');
    expect(hydrated.tasks[0].priority).toBe('critical');
  });

  it('creates a project with optional deadline, links starter task & milestone after creation, and syncs progress', async () => {
    const onClose = vi.fn();
    render(<ProjectModal isOpen={true} onClose={onClose} />);

    fireEvent.change(screen.getByLabelText(/Project Name/i), {
      target: { value: 'Home Office Upgrade' },
    });
    fireEvent.change(screen.getByLabelText(/Target Deadline/i), {
      target: { value: '2026-12-20' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Create Project$/i }));

    const taskInput = await screen.findByLabelText('New project task title');
    fireEvent.change(taskInput, { target: { value: 'Order ergonomic chair' } });
    fireEvent.click(screen.getByRole('button', { name: /^Task$/i }));

    const milestoneInput = screen.getByLabelText('New project milestone title');
    fireEvent.change(milestoneInput, { target: { value: 'Desk assembly complete' } });
    fireEvent.click(screen.getByRole('button', { name: /^Milestone$/i }));

    await waitFor(() => {
      expect(useStore.getState().tasks).toHaveLength(1);
      expect(useStore.getState().careerProjects[0].milestones).toHaveLength(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /^Done$/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    // Completing project task automatically transitions project status to completed
    const task = useStore.getState().tasks[0];
    expect(task.careerProjectId).toBe(useStore.getState().careerProjects[0].id);
    await useStore.getState().completeTask(task.id);

    const hydrated = await LifeOSRepository.initialize();
    expect(hydrated.careerProjects[0].deadline).toBe('2026-12-20');
    expect(hydrated.careerProjects[0].status).toBe('completed');
  });

  it('creates a habit cleanly with Name, Frequency, and optional Reminder without multi-tab friction', async () => {
    const onClose = vi.fn();
    render(<HabitModal onClose={onClose} />);

    expect(screen.queryByText(/Tracking Type/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Habit Name/i), {
      target: { value: 'Evening Walk' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Weekly Goal/i }));
    fireEvent.click(screen.getByLabelText(/Daily reminder/i));
    fireEvent.change(screen.getByLabelText('Habit reminder time'), {
      target: { value: '19:00' },
    });

    fireEvent.click(screen.getByRole('button', { name: /^Create Habit$/i }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    const hydrated = await LifeOSRepository.initialize();
    expect(hydrated.habits).toHaveLength(1);
    expect(hydrated.habits[0].name).toBe('Evening Walk');
    expect(hydrated.habits[0].scheduleType).toBe('weekly_target');
    expect(hydrated.habits[0].reminderEnabled).toBe(true);
    expect(hydrated.habits[0].reminderTime).toBe('19:00');
  });
});
