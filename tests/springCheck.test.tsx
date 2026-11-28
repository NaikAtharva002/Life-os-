import React, { useState } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SpringCheck } from '../src/components/ui';
import ObsidianPage from '../src/pages/ObsidianPage';
import Sidebar from '../src/components/Sidebar';
import {
  addNoteChecklistItem,
  deleteNoteChecklistItem,
  parseNoteChecklist,
  toggleNoteChecklistItem,
  updateNoteChecklistItem,
} from '../src/lib/noteChecklists';
import useStore from '../src/store/useStore';

describe('SpringCheck Component & Checklists Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useStore.setState((s) => ({
      activeView: 'obsidian',
      obsidianNotes: [
        {
          id: 'note-1',
          title: 'Sprint Notes',
          folder: 'Engineering',
          content: '# Sprint Notes\n\n- [ ] Review architecture\n- [x] Ship sidebar cleanup',
          tags: ['work'],
          createdAt: '2026-11-29T00:00:00.000Z',
          updatedAt: '2026-11-29T00:00:00.000Z',
        },
      ],
      settings: {
        ...s.settings,
        isDemoMode: false,
      },
    }));
  });

  it('toggles SpringCheck via click and keyboard Space/Enter with animated state classes and custom props', () => {
    function Demo() {
      const [checked, setChecked] = useState(false);
      return (
        <SpringCheck
          checked={checked}
          onChange={setChecked}
          label="Finish spring integration"
          color="var(--accent-primary)"
          fillColor="var(--status-success)"
          checkColor="#F1F3EF"
          radius={8}
        />
      );
    }

    render(<Demo />);
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).toHaveAttribute('aria-checked', 'false');
    expect(checkbox).not.toHaveClass('is-checked');

    fireEvent.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
    expect(checkbox).toHaveClass('is-checked');
    expect(checkbox.querySelector('.spring-check-label')).toHaveClass('is-struck');

    fireEvent.keyDown(checkbox, { key: ' ' });
    expect(checkbox).toHaveAttribute('aria-checked', 'false');

    fireEvent.keyDown(checkbox, { key: 'Enter' });
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
  });

  it('handles Markdown checklist parse, add, toggle, edit, and delete utilities cleanly', () => {
    const start = '# Study\n\n- [ ] Read chapter 1';
    const added = addNoteChecklistItem(start, 'Solve 5 problems');
    expect(parseNoteChecklist(added).map((i) => i.text)).toEqual([
      'Read chapter 1',
      'Solve 5 problems',
    ]);

    const toggled = toggleNoteChecklistItem(added, 2);
    expect(parseNoteChecklist(toggled)[0].checked).toBe(true);

    const edited = updateNoteChecklistItem(toggled, 3, 'Solve 10 problems');
    expect(parseNoteChecklist(edited)[1]).toMatchObject({
      text: 'Solve 10 problems',
      checked: false,
    });

    const deleted = deleteNoteChecklistItem(edited, 2);
    expect(parseNoteChecklist(deleted)).toHaveLength(1);
    expect(parseNoteChecklist(deleted)[0].text).toBe('Solve 10 problems');
  });

  it('integrates SpringCheck in /notes page for adding, checking, editing, and deleting without duplicates', async () => {
    render(<ObsidianPage />);

    expect(screen.getByText('1/2')).toBeInTheDocument();

    // Add a new checklist item
    const addInput = screen.getByLabelText('Add a checklist item');
    fireEvent.change(addInput, { target: { value: 'Deploy to Vercel' } });
    fireEvent.submit(addInput.closest('form')!);

    await waitFor(() => {
      expect(screen.getByText('1/3')).toBeInTheDocument();
      const notes = useStore.getState().obsidianNotes;
      expect(notes).toHaveLength(1);
      expect(notes[0].content).toContain('- [ ] Deploy to Vercel');
    });

    // Toggle newly added item with SpringCheck (multiple checkboxes appear across panel & preview)
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[2]);

    await waitFor(() => {
      expect(screen.getByText('2/3')).toBeInTheDocument();
      expect(useStore.getState().obsidianNotes[0].content).toContain('- [x] Deploy to Vercel');
      expect(useStore.getState().obsidianNotes).toHaveLength(1);
    });

    // Edit checklist item text
    fireEvent.click(screen.getByRole('button', { name: 'Edit checklist item Deploy to Vercel' }));
    const editInput = screen.getByLabelText('Edit checklist item text');
    fireEvent.change(editInput, { target: { value: 'Verify live Vercel site' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save checklist item' }));

    await waitFor(() => {
      expect(useStore.getState().obsidianNotes[0].content).toContain(
        '- [x] Verify live Vercel site'
      );
      expect(useStore.getState().obsidianNotes).toHaveLength(1);
    });

    // Delete checklist item
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete checklist item Verify live Vercel site' })
    );

    await waitFor(() => {
      expect(screen.getByText('1/2')).toBeInTheDocument();
      expect(useStore.getState().obsidianNotes[0].content).not.toContain('Verify live Vercel site');
      expect(useStore.getState().obsidianNotes).toHaveLength(1);
    });
  });

  it('removes RIT Agent option from Sidebar while keeping Journal & Notes and workspace navigation', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Sidebar collapsed={false} setCollapsed={vi.fn()} mobileOpen={false} setMobileOpen={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.queryByRole('button', { name: /RIT Agent/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Journal & Notes/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Today/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tasks/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Goals/i })).toBeInTheDocument();
  });
});
