import React, { useEffect, useMemo, useState } from 'react';
import useStore from '../store/useStore';
import { filterVisible, todayLocal } from '../lib/dates';
import JSZip from 'jszip';
import {
  FileText,
  Download,
  Plus,
  Trash2,
  Tag,
  Search,
  Save,
  Check,
  Sparkles,
  Edit2,
  ListChecks,
  X,
} from 'lucide-react';
import type { ObsidianNote } from '../types';
import { EmptyState, SpringCheck } from '../components/ui';
import ContextualTipBanner from '../components/ContextualTipBanner';
import {
  addNoteChecklistItem,
  deleteNoteChecklistItem,
  isChecklistMarkdownLine,
  parseNoteChecklist,
  toggleNoteChecklistItem,
  updateNoteChecklistItem,
} from '../lib/noteChecklists';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderSafeMarkdownPreview(raw: string): string {
  const escaped = escapeHtml(raw || '');
  return escaped
    .replace(/^### (.*)$/gm, '<h3 style="font-size: 0.9375rem; font-weight: 600; line-height: 1.35; margin: 10px 0 3px 0;">$1</h3>')
    .replace(/^## (.*)$/gm, '<h2 style="font-size: 1.0625rem; font-weight: 600; line-height: 1.3; margin: 14px 0 4px 0;">$1</h2>')
    .replace(/^# (.*)$/gm, '<h1 style="font-size: 1.25rem; font-weight: 600; line-height: 1.25; letter-spacing: -0.02em; margin: 14px 0 6px 0;">$1</h1>')
    .replace(/\[\[(.*?)\]\]/g, '<span style="color: var(--accent); background: var(--bg-hover); padding: 1px 6px; border-radius: var(--radius-xs); border: 1px solid var(--border); font-weight: 500;">[[$1]]</span>')
    .replace(/`([^`]+)`/g, '<code style="background: var(--bg-secondary); padding: 2px 6px; border-radius: 4px; font-family: var(--font-mono); font-size: 0.9em;">$1</code>');
}

export default function ObsidianPage() {
  const isDemoMode = useStore((s) => s.settings.isDemoMode);
  const rawNotes = useStore((s) => s.obsidianNotes);
  const rawGoals = useStore((s) => s.goals);
  const rawEveningReviews = useStore((s) => s.eveningReviews);
  const rawAcademicSubjects = useStore((s) => s.academicSubjects);
  const saveNote = useStore((s) => s.saveNote);
  const deleteNote = useStore((s) => s.deleteNote);
  const setActiveView = useStore((s) => s.setActiveView);

  const notes = useMemo(() => filterVisible(rawNotes, isDemoMode), [rawNotes, isDemoMode]);
  const goals = useMemo(() => filterVisible(rawGoals, isDemoMode), [rawGoals, isDemoMode]);
  const eveningReviews = useMemo(
    () => filterVisible(rawEveningReviews, isDemoMode),
    [rawEveningReviews, isDemoMode]
  );
  const academicSubjects = useMemo(
    () => filterVisible(rawAcademicSubjects, isDemoMode),
    [rawAcademicSubjects, isDemoMode]
  );

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes[0]?.id || null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('All');
  const [isExporting, setIsExporting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Note editor form
  const activeNote = notes.find((n) => n.id === selectedNoteId) || notes[0];
  const [editTitle, setEditTitle] = useState(activeNote?.title || '');
  const [editFolder, setEditFolder] = useState(activeNote?.folder || 'Notes');
  const [editContent, setEditContent] = useState(activeNote?.content || '');
  const [editTags, setEditTags] = useState(activeNote?.tags?.join(', ') || '');
  const [newChecklistText, setNewChecklistText] = useState('');
  const [editingLineIndex, setEditingLineIndex] = useState<number | null>(null);
  const [editingLineText, setEditingLineText] = useState('');

  useEffect(() => {
    if (!activeNote) {
      setEditTitle('');
      setEditFolder('Notes');
      setEditContent('');
      setEditTags('');
      return;
    }
    if (selectedNoteId !== activeNote.id) {
      setSelectedNoteId(activeNote.id);
    }
    setEditTitle(activeNote.title);
    setEditFolder(activeNote.folder);
    setEditContent(activeNote.content);
    setEditTags(activeNote.tags?.join(', ') || '');
    setEditingLineIndex(null);
    setNewChecklistText('');
  }, [activeNote?.id]);

  const hasUnsavedChanges = useMemo(() => {
    if (!activeNote) return false;
    const normalizedTags = editTags.split(',').map((t) => t.trim()).filter(Boolean).join(',');
    const savedTags = (activeNote.tags || []).join(',');
    return (
      editTitle !== activeNote.title ||
      editFolder !== activeNote.folder ||
      editContent !== activeNote.content ||
      normalizedTags !== savedTags
    );
  }, [activeNote, editTitle, editFolder, editContent, editTags]);

  // Select note handler
  const handleSelectNote = (note: ObsidianNote) => {
    if (activeNote?.id === note.id) return;
    if (
      hasUnsavedChanges &&
      !window.confirm('You have unsaved changes in the current note. Discard and switch notes?')
    ) {
      return;
    }
    setSelectedNoteId(note.id);
    setEditTitle(note.title);
    setEditFolder(note.folder);
    setEditContent(note.content);
    setEditTags(note.tags?.join(', ') || '');
  };

  // Save changes handler
  const persistNoteContent = async (nextContent: string) => {
    setEditContent(nextContent);
    if (!activeNote) return;
    await saveNote({
      id: activeNote.id,
      title: editTitle.trim() || activeNote.title || 'Untitled Note',
      folder: editFolder.trim() || activeNote.folder || 'Notes',
      content: nextContent,
      tags: editTags.split(',').map((t) => t.trim()).filter(Boolean),
    });
  };

  const checklistItems = useMemo(() => parseNoteChecklist(editContent), [editContent]);
  const completedChecklistCount = checklistItems.filter((item) => item.checked).length;

  const handleAddChecklistItem = async () => {
    if (!newChecklistText.trim() || !activeNote) return;
    const nextContent = addNoteChecklistItem(editContent, newChecklistText);
    setNewChecklistText('');
    await persistNoteContent(nextContent);
  };

  const handleToggleChecklistItem = async (lineIndex: number) => {
    const nextContent = toggleNoteChecklistItem(editContent, lineIndex);
    await persistNoteContent(nextContent);
  };

  const handleStartEditChecklistItem = (lineIndex: number, currentText: string) => {
    setEditingLineIndex(lineIndex);
    setEditingLineText(currentText);
  };

  const handleSaveEditChecklistItem = async (lineIndex: number) => {
    const trimmed = editingLineText.trim();
    setEditingLineIndex(null);
    if (!trimmed) return;
    const nextContent = updateNoteChecklistItem(editContent, lineIndex, trimmed);
    await persistNoteContent(nextContent);
  };

  const handleDeleteChecklistItem = async (lineIndex: number) => {
    if (editingLineIndex === lineIndex) {
      setEditingLineIndex(null);
    }
    const nextContent = deleteNoteChecklistItem(editContent, lineIndex);
    await persistNoteContent(nextContent);
  };

  const handleSave = async () => {
    if (!editTitle.trim()) return;
    await saveNote({
      id: activeNote?.id,
      title: editTitle.trim(),
      folder: editFolder.trim() || 'Notes',
      content: editContent,
      tags: editTags.split(',').map((t) => t.trim()).filter(Boolean),
    });
  };

  // Create new note
  const handleCreateNew = async () => {
    if (
      hasUnsavedChanges &&
      !window.confirm('You have unsaved changes in the current note. Discard and create a new note?')
    ) {
      return;
    }
    const newNote: Omit<ObsidianNote, 'id' | 'createdAt' | 'updatedAt'> = {
      title: 'Untitled Note',
      folder: 'Notes',
      content: `# Untitled Note\n\nStart writing in Markdown with [[Wikilinks]]...`,
      tags: ['notes'],
    };
    await saveNote(newNote);
    const updatedNotes = filterVisible(useStore.getState().obsidianNotes, isDemoMode);
    const latest = updatedNotes[0];
    if (latest) {
      setSelectedNoteId(latest.id);
      setEditTitle(latest.title);
      setEditFolder(latest.folder);
      setEditContent(latest.content);
      setEditTags(latest.tags?.join(', ') || '');
    }
  };

  const handleDeleteActiveNote = async () => {
    if (!activeNote) return;
    const remaining = notes.filter((n) => n.id !== activeNote.id);
    await deleteNote(activeNote.id);
    setSelectedNoteId(remaining[0]?.id || null);
  };

  // Export Entire Obsidian Vault as .zip
  const handleExportObsidianVault = async () => {
    setIsExporting(true);
    try {
      const zip = new JSZip();

      // 1. In-App User Notes
      notes.forEach((note) => {
        const path = `${note.folder}/${note.title.replace(/[\/\\?%*:|"<>]/g, '-')}.md`;
        zip.file(path, note.content);
      });

      // 2. Daily Journals from Evening Reviews
      eveningReviews.forEach((rev) => {
        const md = `---
date: ${rev.date}
rating: ${rev.rating}/5
tasks_completed: ${rev.tasksCompleted?.length || 0}
tasks_pending: ${rev.tasksPending?.length || 0}
tags:
  - daily-journal
  - review
---

# Daily Journal — ${rev.date}

## Reflections
${rev.reflection || 'No reflection recorded.'}

### What Went Wrong
${rev.whatWentWrong || 'None noted.'}

### What To Improve Tomorrow
${rev.whatToImproveTomorrow || 'None noted.'}

## Tomorrow's Top 3 Priorities
${rev.tomorrowPriorities?.map((p, i) => `${i + 1}. ${p}`).join('\n') || 'None set.'}
`;
        zip.file(`Daily Journals/${rev.date}.md`, md);
      });

      // 3. Goal Vault Notes
      goals.forEach((g) => {
        const md = `---
goal: "${g.title}"
priority: "${g.priority}"
progress: ${g.progress}%
target_date: "${g.targetDate || 'None'}"
tags:
  - goals
  - ${g.category.toLowerCase().replace(/[^a-z0-9]/g, '-')}
---

# ${g.title}

> ${g.description}

## Milestones
${g.milestones.map((m) => `- [${m.isCompleted ? 'x' : ' '}] ${m.title}`).join('\n')}
`;
        zip.file(`Goals/${g.title.replace(/[\/\\?%*:|"<>]/g, '-')}.md`, md);
      });

      // 4. Academic Course Notes
      academicSubjects.forEach((sub) => {
        const md = `---
code: "${sub.code}"
name: "${sub.name}"
credits: ${sub.credits}
attendance: "${((sub.attendedClasses / (sub.totalClasses || 1)) * 100).toFixed(1)}%"
tags:
  - academics
  - university
---

# ${sub.code} — ${sub.name}

Professor: ${sub.professor || 'Unknown'}  
Room: ${sub.roomOrLink || 'Lecture Hall'}

## Course Notes
`;
        zip.file(`Academics/${sub.code}.md`, md);
      });

      // Generate zip blob
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `LifeOS-Obsidian-Vault-${todayLocal()}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export vault:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // Filtered Notes
  const folders = ['All', ...Array.from(new Set(notes.map((n) => n.folder)))];
  const filteredNotes = notes.filter((n) => {
    if (selectedFolder !== 'All' && n.folder !== selectedFolder) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="page-container animate-in" style={{ minHeight: 'calc(100vh - 120px)', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 className="text-heading-page" style={{ margin: '0 0 4px 0' }}>
            Obsidian Markdown Vault
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13px' }}>
            Bi-directional Wikilinks [[Note]], structured folder hierarchies, and one-click full vault export.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={handleExportObsidianVault}
            disabled={isExporting}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
          >
            <Download size={15} /> {isExporting ? 'Generating Vault...' : 'Export Obsidian .zip'}
          </button>
          <button
            onClick={handleCreateNew}
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}
          >
            <Plus size={15} /> New Note
          </button>
        </div>
      </div>

      {/* Contextual Progressive Guidance Tip */}
      <ContextualTipBanner
        tipId="notes_intro"
        icon={FileText}
        title="Obsidian Knowledge Vault & [[Wiki-links]]"
        description="Draft your thoughts in clean Markdown. Connect ideas bidirectionally using [[wiki-links]] to build your personal knowledge graph. All notes live locally on your device."
        actionText="Create Note"
        onAction={handleCreateNew}
        style={{ marginBottom: '14px' }}
      />

      {/* Main Workspace: Left Note Browser + Right Markdown Editor */}
      <div className="obsidian-workspace-grid" style={{ minHeight: 0, flex: 1 }}>
        
        {/* Left: Notes List & Folders */}
        <div
          className="card"
          style={{
            background: 'var(--bg-card)',
            borderRadius: '14px',
            border: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Search Bar */}
          <div style={{ padding: '12px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-secondary)', padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <Search size={14} color="var(--text-muted)" />
              <input
                type="text"
                placeholder="Search vault notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-primary)',
                  fontSize: '12.5px',
                  width: '100%',
                  outline: 'none',
                }}
              />
            </div>

            {/* Folder Filter */}
            <div style={{ display: 'flex', gap: '4px', marginTop: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
              {folders.map((f) => (
                <button
                  key={f}
                  onClick={() => setSelectedFolder(f)}
                  style={{
                    border: 'none',
                    background: selectedFolder === f ? 'var(--accent)' : 'var(--bg-secondary)',
                    color: selectedFolder === f ? 'var(--text-on-accent)' : 'var(--text-secondary)',
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '3px 8px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Note List Items */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
            {filteredNotes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-muted)', fontSize: '13px' }}>
                No notes found.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {filteredNotes.map((note) => {
                  const isSelected = activeNote?.id === note.id;
                  return (
                    <div
                      key={note.id}
                      onClick={() => handleSelectNote(note)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        background: isSelected ? 'var(--bg-hover)' : 'transparent',
                        borderLeft: isSelected ? '3px solid var(--accent)' : '3px solid transparent',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: '13px', color: isSelected ? 'var(--accent)' : 'var(--text-primary)' }}>
                        {note.title}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                        <span>{note.folder}</span>
                        <span>•</span>
                        <span>{note.updatedAt?.substring(0, 10)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Markdown Note Editor & Preview */}
        {activeNote ? (
          <div
            className="card"
            style={{
              background: 'var(--bg-card)',
              borderRadius: '14px',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Editor Toolbar */}
            <div className="obsidian-editor-toolbar">
              <div className="obsidian-editor-toolbar-inputs">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  style={{
                    fontSize: '16px',
                    fontWeight: 700,
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    outline: 'none',
                    flex: '1 1 180px',
                    minWidth: 0,
                  }}
                  placeholder="Note Title..."
                />
                <input
                  type="text"
                  value={editFolder}
                  onChange={(e) => setEditFolder(e.target.value)}
                  style={{
                    fontSize: '12px',
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    color: 'var(--text-secondary)',
                    padding: '3px 8px',
                    width: '120px',
                  }}
                  placeholder="Folder name"
                />
              </div>

              <div className="obsidian-editor-toolbar-actions">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      sessionStorage.setItem('lifeos_rit_note_id', activeNote.id);
                    } catch {
                      // ignore storage error
                    }
                    setActiveView('assistant');
                  }}
                  className="btn btn-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', padding: '6px 10px' }}
                  title="Summarize and extract tasks with RIT"
                >
                  <Sparkles size={13} /> Extract Tasks
                </button>
                <button
                  onClick={handleSave}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', padding: '6px 12px' }}
                >
                  {hasUnsavedChanges ? <Save size={14} /> : <Check size={14} />}
                  {hasUnsavedChanges ? 'Save Changes*' : 'Saved'}
                </button>
                <button
                  onClick={handleDeleteActiveNote}
                  className="btn btn-ghost"
                  style={{ padding: '6px', color: 'var(--text-muted)' }}
                  title="Delete note"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            {/* Tags strip */}
            <div style={{ padding: '8px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag size={13} color="var(--text-muted)" />
              <input
                type="text"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="Comma separated tags: academics, raft, systems..."
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  fontSize: '12px',
                  width: '100%',
                  outline: 'none',
                }}
              />
            </div>

            {/* Interactive Note Checklist with SpringCheck */}
            <div className="obsidian-checklist-panel" aria-label="Note checklist">
              <div className="obsidian-checklist-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ListChecks size={15} color="var(--accent-primary)" />
                  <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Note Checklist
                  </span>
                  {checklistItems.length > 0 && (
                    <span className="badge badge-brick font-tabular">
                      {completedChecklistCount}/{checklistItems.length}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Synced automatically with <code>- [ ]</code> Markdown lines
                </span>
              </div>

              {checklistItems.length > 0 && (
                <div className="obsidian-checklist-items">
                  {checklistItems.map((item) => {
                    const isEditing = editingLineIndex === item.lineIndex;
                    return (
                      <div key={item.id} className="obsidian-checklist-row">
                        {isEditing ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
                            <input
                              type="text"
                              className="input"
                              value={editingLineText}
                              onChange={(e) => setEditingLineText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSaveEditChecklistItem(item.lineIndex);
                                }
                                if (e.key === 'Escape') {
                                  setEditingLineIndex(null);
                                }
                              }}
                              aria-label="Edit checklist item text"
                              autoFocus
                              style={{ fontSize: '12.5px', padding: '4px 8px', flex: 1, minWidth: 0 }}
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => void handleSaveEditChecklistItem(item.lineIndex)}
                              aria-label="Save checklist item"
                            >
                              <Check size={12} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditingLineIndex(null)}
                              aria-label="Cancel checklist edit"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <SpringCheck
                              size="sm"
                              checked={item.checked}
                              onChange={() => void handleToggleChecklistItem(item.lineIndex)}
                              label={item.text || '(Untitled item)'}
                              style={{ flex: 1, minWidth: 0 }}
                            />
                            <div className="obsidian-checklist-row-actions">
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '4px', color: 'var(--text-muted)' }}
                                onClick={() => handleStartEditChecklistItem(item.lineIndex, item.text)}
                                aria-label={`Edit checklist item ${item.text}`}
                                title="Edit item"
                              >
                                <Edit2 size={12} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '4px', color: 'var(--text-muted)' }}
                                onClick={() => void handleDeleteChecklistItem(item.lineIndex)}
                                aria-label={`Delete checklist item ${item.text}`}
                                title="Delete item"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <form
                className="obsidian-checklist-add"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAddChecklistItem();
                }}
              >
                <input
                  type="text"
                  className="input"
                  value={newChecklistText}
                  onChange={(e) => setNewChecklistText(e.target.value)}
                  placeholder="Add a checklist item..."
                  aria-label="Add a checklist item"
                  style={{ fontSize: '12.5px', padding: '6px 10px', flex: 1, minWidth: 0 }}
                />
                <button
                  type="submit"
                  className="btn btn-secondary btn-sm"
                  disabled={!newChecklistText.trim()}
                >
                  <Plus size={13} /> Add Item
                </button>
              </form>
            </div>

            {/* Split Markdown Input Area */}
            <div className="obsidian-editor-split">
              {/* Raw Markdown Editor */}
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="obsidian-markdown-textarea"
                placeholder="Type Markdown content here. Use [[Other Note]] for Wikilinks or - [ ] for checklists..."
              />

              {/* Rendered Preview */}
              <div
                style={{
                  padding: '18px 22px',
                  overflowY: 'auto',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="section-eyebrow" style={{ color: 'var(--text-muted)', marginBottom: '12px' }}>
                  Live Preview
                </div>
                <div className="prose-measure" style={{ display: 'flex', flexDirection: 'column', gap: '4px', wordBreak: 'break-word' }}>
                  {(editContent || '').split('\n').map((line, lineIdx) => {
                    if (isChecklistMarkdownLine(line)) {
                      const parsed = checklistItems.find((c) => c.lineIndex === lineIdx);
                      if (parsed) {
                        return (
                          <div key={`pv-${lineIdx}`} style={{ padding: '2px 0' }}>
                            <SpringCheck
                              size="sm"
                              checked={parsed.checked}
                              onChange={() => void handleToggleChecklistItem(parsed.lineIndex)}
                              label={parsed.text || '(Untitled item)'}
                            />
                          </div>
                        );
                      }
                    }
                    if (!line.trim()) {
                      return <div key={`pv-${lineIdx}`} style={{ height: '8px' }} />;
                    }
                    return (
                      <div
                        key={`pv-${lineIdx}`}
                        dangerouslySetInnerHTML={{
                          __html: renderSafeMarkdownPreview(line),
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: '60px 20px', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {notes.length === 0 ? (
              <EmptyState
                illustration="notes"
                badge="Clean Slate"
                title="A space for your thoughts."
                description="Create your first note in Markdown. Use [[wiki-links]] to connect ideas across your knowledge vault."
                action={
                  <button className="btn btn-primary" onClick={handleCreateNew}>
                    <Plus size={15} /> Create your first note
                  </button>
                }
              />
            ) : (
              <EmptyState
                illustration="notes"
                title="No Active Note Selected"
                description="Select a note from the left sidebar or create a new note to start drafting in Markdown with bidirectional [[wiki-links]]."
                action={
                  <button className="btn btn-primary" onClick={handleCreateNew}>
                    <Plus size={15} /> Create New Note
                  </button>
                }
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
