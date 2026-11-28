import React, { useState } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import TaskBreakdownModal from '../src/components/TaskBreakdownModal';
import TaskItem from '../src/components/TaskItem';
import type { Task } from '../src/types';
import useStore from '../src/store/useStore';
import { LifeOSRepository } from '../src/db/repository';
import { db } from '../src/db';
import {
  TaskBreakdownError,
  generateAiTaskBreakdown,
  parseAndSanitizeAiBreakdown,
  validateBreakdownRequest,
} from '../src/services/taskBreakdownService';

describe('AI-Powered Task Breakdown System', () => {
  beforeEach(async () => {
    vi.restoreAllMocks();
    await db.delete();
    await db.open();
    await useStore.getState().initializeFromDB();

    useStore.setState({
      isLoaded: true,
      tasks: [],
      goals: [
        {
          id: 'g-app',
          title: 'Ship Full-Stack App',
          description: 'Launch production platform',
          priority: 'critical',
          type: 'medium-term',
          category: 'Projects',
          progress: 0,
          milestones: [],
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          isArchived: false,
        },
      ],
      careerProjects: [
        {
          id: 'proj-fs',
          title: 'Full-Stack Web Platform',
          description: 'React + Node + PostgreSQL SaaS',
          techStack: ['React', 'Node.js', 'PostgreSQL'],
          status: 'in-progress',
          featured: true,
        },
      ],
      obsidianNotes: [
        {
          id: 'note-arch',
          title: 'API Schema & Auth Architecture',
          folder: 'Engineering',
          content: 'Use JWT sessions, Postgres migrations, and REST endpoints.',
          tags: ['api', 'auth'],
          createdAt: '2026-11-20T00:00:00.000Z',
          updatedAt: '2026-11-20T00:00:00.000Z',
        },
      ],
      settings: {
        ...useStore.getState().settings,
        geminiApiKey: 'test-gemini-key',
      },
    });
    await LifeOSRepository.saveGoal(useStore.getState().goals[0]);
    await LifeOSRepository.saveCareerProject(useStore.getState().careerProjects[0]);
  });

  it('validates empty descriptions, missing API key, rate limits (429), invalid JSON, and duplicates', async () => {
    const emptyCheck = validateBreakdownRequest({
      title: 'Build app',
      description: 'short',
      availableHoursPerDay: 3,
      complexity: 'moderate',
      detailLevel: 'standard',
    });
    expect(emptyCheck.valid).toBe(false);
    expect(emptyCheck.warnings).toHaveLength(1); // missing deadline warning

    await expect(
      generateAiTaskBreakdown(
        {
          title: 'Build a full-stack web application',
          description: 'Design DB, REST APIs, frontend, auth, tests, and deploy.',
          availableHoursPerDay: 4,
          complexity: 'high',
          detailLevel: 'standard',
        },
        useStore.getState(),
        ''
      )
    ).rejects.toMatchObject({ code: 'MISSING_API_KEY' });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('Too Many Requests', { status: 429 })
    );
    await expect(
      generateAiTaskBreakdown(
        {
          title: 'Build a full-stack web application',
          description: 'Design DB, REST APIs, frontend, auth, tests, and deploy.',
          availableHoursPerDay: 4,
          complexity: 'high',
          detailLevel: 'standard',
        },
        useStore.getState(),
        'key-123'
      )
    ).rejects.toMatchObject({ code: 'RATE_LIMITED', retryable: true });

    expect(() =>
      parseAndSanitizeAiBreakdown('not valid json {{{', {
        title: 'Build app',
        description: 'Full description here',
        availableHoursPerDay: 3,
        complexity: 'moderate',
        detailLevel: 'simple',
      })
    ).toThrow(TaskBreakdownError);

    // Deduplicates duplicate titles & existing subtasks
    const deduped = parseAndSanitizeAiBreakdown(
      JSON.stringify({
        subtasks: [
          { title: 'Design schema', estimatedDuration: 45, priority: 'high', dependsOnIndices: [] },
          { title: 'Design schema', estimatedDuration: 45, priority: 'high', dependsOnIndices: [] },
          { title: 'Build API', estimatedDuration: 60, priority: 'high', dependsOnIndices: [0] },
          { title: 'Write tests', estimatedDuration: 40, priority: 'medium', dependsOnIndices: [2] },
        ],
      }),
      {
        title: 'Build app',
        description: 'Full description here',
        availableHoursPerDay: 3,
        complexity: 'moderate',
        detailLevel: 'simple',
        existingSubtaskTitles: ['Already Exists'],
      }
    );
    expect(deduped).toHaveLength(3);
    expect(deduped[1].dependsOnIndices).toEqual([0]);
    expect(deduped[2].dependsOnIndices).toEqual([1]);
  });

  it('calls connected Gemini API, lets user edit/reorder/select subtasks in preview, and persists parent-child progress, dependencies, and project association', async () => {
    const aiPayload = {
      subtasks: [
        {
          title: 'Define application requirements',
          description: 'Document user flows and API contracts',
          estimatedDuration: 45,
          priority: 'high',
          suggestedDeadline: '2026-12-01',
          completionCriteria: 'Spec signed off',
          dependsOnIndices: [],
          suggestedResources: ['API Schema & Auth Architecture'],
        },
        {
          title: 'Design the database schema',
          description: 'Model entities and foreign keys',
          estimatedDuration: 60,
          priority: 'critical',
          suggestedDeadline: '2026-12-02',
          completionCriteria: 'Migrations run cleanly',
          dependsOnIndices: [0],
          suggestedResources: [],
        },
        {
          title: 'Develop REST APIs',
          description: 'Implement endpoints and validation',
          estimatedDuration: 90,
          priority: 'high',
          suggestedDeadline: '2026-12-03',
          completionCriteria: 'Endpoints return 2xx/4xx properly',
          dependsOnIndices: [1],
          suggestedResources: [],
        },
        {
          title: 'Perform testing',
          description: 'Run integration and unit test suite',
          estimatedDuration: 45,
          priority: 'medium',
          suggestedDeadline: '2026-12-04',
          completionCriteria: 'All tests green',
          dependsOnIndices: [2],
          suggestedResources: [],
        },
      ],
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: JSON.stringify(aiPayload) }] } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <TaskBreakdownModal
        isOpen={true}
        initialTask={{
          title: 'Build a full-stack web application',
          description: 'Deliver full-stack SaaS with schema, APIs, frontend, auth, and tests.',
          careerProjectId: 'proj-fs',
          goalId: 'g-app',
          dueDate: '2026-12-05',
        }}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Generate Subtasks/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Define application requirements')).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Edit subtask #1 title in preview
    const firstInput = screen.getByLabelText('Subtask 1 title');
    fireEvent.change(firstInput, { target: { value: 'Define application requirements v2' } });

    // Unselect subtask #4 and accept selected (3 subtasks)
    fireEvent.click(screen.getByLabelText('Select subtask Perform testing'));
    fireEvent.click(screen.getByRole('button', { name: /Accept Selected \(3\)/i }));

    await waitFor(() => {
      expect(useStore.getState().tasks.length).toBe(4); // 1 parent + 3 selected children
    });

    const allTasks = useStore.getState().tasks;
    const parent = allTasks.find((t) => t.title === 'Build a full-stack web application')!;
    const children = allTasks.filter((t) => t.parentTaskId === parent.id);
    expect(children).toHaveLength(3);
    expect(parent.subtaskIds).toHaveLength(3);
    expect(parent.progress).toBe(0);

    // Project association preserved without duplicating CareerProject records
    expect(useStore.getState().careerProjects).toHaveLength(1);
    expect(children.every((c) => c.careerProjectId === 'proj-fs')).toBe(true);

    // Dependency chain preserved
    const step1 = children.find((c) => c.title === 'Define application requirements v2')!;
    const step2 = children.find((c) => c.title === 'Design the database schema')!;
    expect(step2.dependsOnTaskIds).toEqual([step1.id]);

    // Guard: cannot mark parent complete while mandatory subtasks remain incomplete
    await useStore.getState().completeTask(parent.id);
    expect(useStore.getState().tasks.find((t) => t.id === parent.id)?.isCompleted).toBe(false);

    // Completing subtasks updates parent progress (e.g., 1/3 -> 33%, 2/3 -> 67%)
    await useStore.getState().completeTask(step1.id);
    expect(useStore.getState().tasks.find((t) => t.id === parent.id)?.progress).toBe(33);

    // Verify full persistence after simulated refresh
    const hydrated = await LifeOSRepository.initialize();
    const hydratedParent = hydrated.tasks.find((t) => t.id === parent.id)!;
    const hydratedChildren = hydrated.tasks.filter((t) => t.parentTaskId === parent.id);
    expect(hydratedParent.progress).toBe(33);
    expect(hydratedChildren).toHaveLength(3);
    expect(hydrated.careerProjects).toHaveLength(1);
  });

  it('triggers breakdown from TaskItem, supports move up/down, manual add/delete, and updates TaskItem progress (50%)', async () => {
    await useStore.getState().addTask({
      title: 'Launch Analytics Pipeline',
      description: 'Build ingestion, transformations, and monitoring alerts for product analytics.',
      priority: 'high',
      careerProjectId: 'proj-fs',
      goalId: 'g-app',
      dueDate: '2026-12-08',
    });
    const parentTask = useStore.getState().tasks.find((t) => t.title === 'Launch Analytics Pipeline')!;

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      subtasks: [
                        {
                          title: 'Configure event schema',
                          description: 'Define typed event payloads',
                          estimatedDuration: 30,
                          priority: 'high',
                          completionCriteria: 'Schema validated',
                          dependsOnIndices: [],
                        },
                        {
                          title: 'Deploy warehouse sink',
                          description: 'Connect streaming consumer to warehouse',
                          estimatedDuration: 60,
                          priority: 'high',
                          completionCriteria: 'Rows ingested',
                          dependsOnIndices: [0],
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    function Harness() {
      const tasks = useStore((s) => s.tasks);
      const [target, setTarget] = useState<Task | null>(null);
      const currentParent = tasks.find((t) => t.id === parentTask.id)!;
      return (
        <div>
          <TaskItem task={currentParent} onBreakDownWithAI={(t) => setTarget(t)} />
          <TaskBreakdownModal
            isOpen={Boolean(target)}
            initialTask={target || undefined}
            onClose={() => setTarget(null)}
          />
        </div>
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole('button', { name: /Break Down with AI/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Subtasks/i }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Configure event schema')).toBeInTheDocument();
    });

    // Reorder #2 above #1, add a manual subtask (#3), then remove #3
    fireEvent.click(screen.getByRole('button', { name: 'Move subtask 2 up' }));
    expect((screen.getByLabelText('Subtask 1 title') as HTMLInputElement).value).toBe('Deploy warehouse sink');

    fireEvent.click(screen.getByRole('button', { name: /Add Subtask/i }));
    expect(screen.getByLabelText('Subtask 3 title')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete subtask 3' }));

    fireEvent.click(screen.getByRole('button', { name: /Accept Selected \(2\)/i }));

    await waitFor(() => {
      expect(screen.getByText(/0\/2 linked \(0%\)/i)).toBeInTheDocument();
    });

    // Expand linked subtasks and complete the first child -> 50%
    fireEvent.click(screen.getByText(/0\/2 linked \(0%\)/i));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    await waitFor(() => {
      expect(screen.getByText(/1\/2 linked \(50%\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Decomposed Subtasks \(1\/2 · 50%\)/i)).toBeInTheDocument();
    });
  });
});
