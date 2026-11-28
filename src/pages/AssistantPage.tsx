import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Brain,
  Check,
  CheckCircle2,
  Cpu,
  Edit2,
  FileText,
  Key,
  Mic,
  MicOff,
  Pin,
  PinOff,
  Play,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import useStore from '../store/useStore';
import {
  askRitIntelligence,
  buildRitContext,
  executeRitProposal,
  generateLocalRitReply,
} from '../lib/ritEngine';
import { analyzeNoteIntelligence } from '../lib/ai/planners';
import { containsSensitiveSecret } from '../lib/ai/promptSafety';
import { filterVisible, todayLocal } from '../lib/dates';
import type { RitActionProposal, RitMemoryCategory } from '../types';
import { LiquidGlassSurface } from '../components/LiquidGlassSurface';
import StructuredPlanRenderer, {
  ConfirmationWarningBadge,
} from '../components/ai/StructuredPlanCards';

const QUICK_PROMPTS = [
  { label: 'Plan my day', query: 'Plan my day based on my real tasks, habits, and timetable.' },
  { label: 'Find 2h free time', query: 'Find 2 hours for my project this week' },
  { label: 'Goal in 60 days', query: 'Learn JavaScript in 60 days' },
  { label: 'Weekly review', query: 'Summarize my productivity this week' },
  { label: 'Habit audit', query: 'Why am I struggling with my habits this month?' },
  { label: 'Project breakdown', query: 'Build an AI inventory management system for a hackathon' },
];

type CommandTab = 'chat' | 'notes' | 'logs';

export default function AssistantPage() {
  const store = useStore();
  const {
    settings,
    assistantMessages,
    addAssistantMessage,
    updateAssistantMessage,
    clearAssistantChat,
    ritMemories,
    saveRitMemory,
    updateRitMemory,
    togglePinRitMemory,
    deleteRitMemory,
    ritActionLogs,
    clearRitActionLogs,
    updateSettings,
    obsidianNotes,
    setActiveView,
    addToast,
  } = store;

  const isDemoMode = Boolean(settings.isDemoMode);
  const visibleMemories = useMemo(
    () => filterVisible(ritMemories, isDemoMode),
    [ritMemories, isDemoMode]
  );
  const visibleNotes = useMemo(
    () => filterVisible(obsidianNotes, isDemoMode),
    [obsidianNotes, isDemoMode]
  );

  const [activeTab, setActiveTab] = useState<CommandTab>('chat');
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [memoryDraft, setMemoryDraft] = useState('');
  const [memoryCategory, setMemoryCategory] = useState<RitMemoryCategory>('preference');
  const [showMemories, setShowMemories] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editingMemoryText, setEditingMemoryText] = useState('');
  const [confirmingProposalKey, setConfirmingProposalKey] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);

  // Note Intelligence panel state
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');
  const [pastedNoteText, setPastedNoteText] = useState('');

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    );
  }, []);

  const ritCtx = useMemo(() => buildRitContext(store), [store]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [assistantMessages, isThinking]);

  // Pick up pending prompt or note handoff
  useEffect(() => {
    try {
      const noteId = sessionStorage.getItem('lifeos_rit_note_id');
      if (noteId) {
        sessionStorage.removeItem('lifeos_rit_note_id');
        setSelectedNoteId(noteId);
        setActiveTab('notes');
        return;
      }
      const pending = sessionStorage.getItem('lifeos_rit_pending_prompt');
      if (pending) {
        sessionStorage.removeItem('lifeos_rit_pending_prompt');
        void handleSend(pending);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSend = async (customQuery?: string) => {
    const query = (customQuery ?? input).trim();
    if (!query || isThinking) return;

    const priorHistory = assistantMessages;
    addAssistantMessage({ role: 'user', content: query });
    if (!customQuery) setInput('');
    setIsThinking(true);
    setActiveTab('chat');

    try {
      const { message } = await askRitIntelligence(query, store, priorHistory);
      addAssistantMessage(message);
    } catch (err) {
      addAssistantMessage({
        role: 'assistant',
        provider: 'local',
        content:
          err instanceof Error
            ? `RIT encountered an issue: ${err.message}`
            : 'RIT encountered an unexpected error.',
      });
    } finally {
      setIsThinking(false);
    }
  };

  const handleExecuteStructuredAction = async (
    proposal: RitActionProposal,
    confirmed = true
  ) => {
    const result = await executeRitProposal(proposal, useStore.getState(), { confirmed });
    addToast({
      type: result.ok ? 'success' : 'error',
      title: result.ok ? 'Agent Action Executed' : 'Agent Action Blocked',
      message: result.message,
    });
  };

  const handleProposalAction = async (
    messageId: string,
    proposal: RitActionProposal,
    decision: 'execute' | 'dismiss',
    confirmed = false
  ) => {
    const msg = assistantMessages.find((m) => m.id === messageId);
    if (!msg || !msg.proposedActions) return;

    if (decision === 'dismiss') {
      setConfirmingProposalKey(null);
      updateAssistantMessage(messageId, {
        proposedActions: msg.proposedActions.map((p) =>
          p.id === proposal.id ? { ...p, status: 'dismissed' } : p
        ),
      });
      return;
    }

    if (proposal.requiresConfirmation && !confirmed) {
      setConfirmingProposalKey(`${messageId}:${proposal.id}`);
      return;
    }

    setConfirmingProposalKey(null);
    const result = await executeRitProposal(proposal, useStore.getState(), {
      confirmed: confirmed || !proposal.requiresConfirmation,
    });
    updateAssistantMessage(messageId, {
      proposedActions: msg.proposedActions.map((p) =>
        p.id === proposal.id
          ? {
              ...p,
              status: result.ok ? 'executed' : 'failed',
              executedAt: new Date().toISOString(),
              errorMessage: result.ok ? undefined : result.message,
            }
          : p
      ),
    });

    addToast({
      type: result.ok ? 'success' : 'error',
      title: result.ok ? 'RIT Action Executed' : 'RIT Action Failed',
      message: result.message,
    });
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = memoryDraft.trim();
    if (!content) return;
    if (settings.memoryEnabled === false) {
      addToast({
        type: 'warning',
        title: 'Memory Disabled',
        message: 'Enable Personal Memory below before saving new context.',
      });
      return;
    }
    const secretCheck = containsSensitiveSecret(content);
    if (secretCheck.hasSecret) {
      addToast({
        type: 'error',
        title: 'Sensitive Content Blocked',
        message: `Refused storing secret (${secretCheck.reason}).`,
      });
      return;
    }
    await saveRitMemory({
      content,
      category: memoryCategory,
      source: 'user',
      pinned: true,
    });
    setMemoryDraft('');
    addToast({
      type: 'success',
      title: 'Personal Memory Saved',
      message: 'RIT will use this user-approved context in future planning.',
    });
  };

  const handleAnalyzeNote = () => {
    const selectedNote = visibleNotes.find((n) => n.id === selectedNoteId);
    const rawText = pastedNoteText.trim() || selectedNote?.content || '';
    if (!rawText) {
      addToast({
        type: 'warning',
        title: 'No Note Content',
        message: 'Select a vault note or paste meeting notes to analyze.',
      });
      return;
    }
    const todayStr = todayLocal(settings.dayStartHour ?? 4);
    const noteIntel = analyzeNoteIntelligence(rawText, todayStr, selectedNote);
    addAssistantMessage({
      role: 'user',
      content: `Analyze note & extract tasks from "${noteIntel.sourceNoteTitle}"`,
    });
    addAssistantMessage({
      role: 'assistant',
      provider: 'local',
      content: `Extracted ${noteIntel.extractedTasks.length} action item(s), ${noteIntel.decisions.length} decision(s), and ${noteIntel.deadlines.length} deadline(s) from "${noteIntel.sourceNoteTitle}" without altering the original note.`,
      structuredPlan: noteIntel,
      proposedActions: [],
    });
    setPastedNoteText('');
    setActiveTab('chat');
  };

  const handleRegenerateDailyPlan = () => {
    const ctxNow = buildRitContext(useStore.getState());
    const reply = generateLocalRitReply('Plan my day', ctxNow);
    addAssistantMessage(reply);
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const geminiConfigured = Boolean(settings.geminiApiKey?.trim());
  const memoryEnabled = settings.memoryEnabled !== false;

  return (
    <div
      className="animate-fade-in"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        minHeight: 'calc(100vh - 110px)',
      }}
    >
      {/* Header Banner */}
      <LiquidGlassSurface style={{ borderRadius: '16px', padding: '16px 20px' }} frost={5}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-medium)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-primary)',
                flexShrink: 0,
              }}
            >
              <Sparkles size={19} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 className="text-heading-page" style={{ margin: 0, color: 'var(--text-primary)' }}>
                  RIT Command Center
                </h1>
                <span className={`badge ${geminiConfigured ? 'badge-success' : 'badge-silver'}`}>
                  {geminiConfigured ? 'Gemini 2.5 Flash + Tools' : 'Local Agent Engine'}
                </span>
              </div>
              <p className="text-body-sm" style={{ color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                Context-aware Personal Operating System Agent with tool calling, scheduling, and confirmation controls.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setShowMemories((v) => !v)}
              className={`btn btn-sm ${showMemories ? 'btn-primary' : 'btn-secondary'}`}
            >
              <Brain size={14} />
              Memory ({visibleMemories.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveView('settings')}
              className="btn btn-secondary btn-sm"
            >
              <Key size={14} />
              {geminiConfigured ? 'API Key Ready' : 'Connect Gemini Key'}
            </button>
            <button
              type="button"
              onClick={clearAssistantChat}
              className="btn btn-ghost btn-sm"
            >
              <Trash2 size={14} />
              Clear Chat
            </button>
          </div>
        </div>
      </LiquidGlassSurface>

      {/* Workspace Mode Bar + Context Strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'chat' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('chat')}
          >
            <Sparkles size={13} /> Command Chat
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'notes' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('notes')}
          >
            <FileText size={13} /> Note Intelligence
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'logs' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('logs')}
          >
            <Activity size={13} /> Action Log ({ritActionLogs.length})
          </button>
        </div>

        <div className="font-tabular" style={{ display: 'flex', gap: '12px', fontSize: '12px', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
          <span>{ritCtx.todayTasks.length} today / {ritCtx.overdueTasks.length} overdue</span>
          <span>·</span>
          <span>{ritCtx.completedHabitsTodayCount}/{ritCtx.habits.length} habits</span>
          <span>·</span>
          <span>{ritCtx.activeGoals.length} goals</span>
        </div>
      </div>

      {/* Collapsible Personal Memory Controls Drawer */}
      {showMemories && (
        <div className="card" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                RIT Personal Memory Controls
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                Transparent, user-controlled planning preferences. Secrets and API keys are never stored.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={memoryEnabled}
                  onChange={(e) => void updateSettings({ memoryEnabled: e.target.checked })}
                  style={{ accentColor: 'var(--accent-primary)' }}
                />
                <span>Memory {memoryEnabled ? 'Enabled' : 'Paused'}</span>
              </label>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                aria-label="Close memory panel"
                onClick={() => setShowMemories(false)}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddMemory}
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
          >
            <select
              className="input"
              aria-label="Memory category"
              value={memoryCategory}
              onChange={(e) => setMemoryCategory(e.target.value as RitMemoryCategory)}
              style={{ width: '140px' }}
            >
              <option value="preference">Preference</option>
              <option value="routine">Routine</option>
              <option value="goal">Goal Context</option>
              <option value="constraint">Constraint</option>
              <option value="context">General</option>
            </select>
            <input
              type="text"
              className="input"
              placeholder="e.g., I do deep coding best between 7 AM and 11 AM"
              value={memoryDraft}
              onChange={(e) => setMemoryDraft(e.target.value)}
              style={{ flex: 1, minWidth: '220px' }}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Plus size={14} />
              Save Memory
            </button>
          </form>

          {visibleMemories.length === 0 ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', padding: '6px 0' }}>
              No personal memories saved yet. Add one above or ask RIT "Remember that ...".
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {visibleMemories.map((mem) => (
                <div
                  key={mem.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '8px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                    <span className="badge badge-silver">{mem.category}</span>
                    <span className="badge badge-silver">
                      {mem.source === 'rit' ? 'Inferred' : 'User-saved'}
                    </span>
                    {editingMemoryId === mem.id ? (
                      <input
                        type="text"
                        className="input"
                        value={editingMemoryText}
                        onChange={(e) => setEditingMemoryText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && editingMemoryText.trim()) {
                            void updateRitMemory(mem.id, { content: editingMemoryText.trim() });
                            setEditingMemoryId(null);
                          }
                        }}
                        style={{ flex: 1, height: '26px', fontSize: '12.5px' }}
                      />
                    ) : (
                      <span style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                        {mem.content}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                    {editingMemoryId === mem.id ? (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (editingMemoryText.trim()) {
                            void updateRitMemory(mem.id, { content: editingMemoryText.trim() });
                          }
                          setEditingMemoryId(null);
                        }}
                      >
                        Save
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label="Edit memory"
                        onClick={() => {
                          setEditingMemoryId(mem.id);
                          setEditingMemoryText(mem.content);
                        }}
                      >
                        <Edit2 size={13} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label={mem.pinned ? 'Unpin memory' : 'Pin memory'}
                      onClick={() => void togglePinRitMemory(mem.id)}
                    >
                      {mem.pinned ? <Pin size={14} /> : <PinOff size={14} />}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label="Delete memory"
                      onClick={() => void deleteRitMemory(mem.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Workspace Tab 2: Note Intelligence */}
      {activeTab === 'notes' && (
        <div className="card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>
              Note Intelligence & Task Extraction
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
              Select an existing note or paste meeting notes. RIT summarizes decisions, dates, and action drafts without altering your note.
            </p>
          </div>

          {visibleNotes.length > 0 && (
            <div>
              <label className="label">Choose a Note from Obsidian Vault</label>
              <select
                className="input"
                aria-label="Select vault note"
                value={selectedNoteId}
                onChange={(e) => setSelectedNoteId(e.target.value)}
              >
                <option value="">-- Paste custom note below instead --</option>
                {visibleNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    [{n.folder}] {n.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label">Or Paste Meeting Notes / Project Draft</label>
            <textarea
              className="input"
              rows={6}
              placeholder="Paste meeting notes, project brief, or study checklist here..."
              value={pastedNoteText}
              onChange={(e) => setPastedNoteText(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="button" onClick={handleAnalyzeNote} className="btn btn-primary btn-sm">
              <Sparkles size={13} /> Extract Summary & Task Drafts
            </button>
          </div>
        </div>
      )}

      {/* Workspace Tab 3: Action Audit Log */}
      {activeTab === 'logs' && (
        <div className="card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ fontSize: '15px', fontWeight: 700, margin: 0 }}>
                Permitted Tool Execution Audit Log
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '3px 0 0' }}>
                Every write, bulk update, rejected unauthorized request, or failed tool call is recorded here.
              </p>
            </div>
            {ritActionLogs.length > 0 && (
              <button type="button" onClick={clearRitActionLogs} className="btn btn-ghost btn-sm">
                Clear Log
              </button>
            )}
          </div>

          {ritActionLogs.length === 0 ? (
            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', padding: '16px 0' }}>
              No agent tool calls recorded yet. Run an action or commit a plan from Command Chat.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {ritActionLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    fontSize: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{log.label}</div>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '11.5px' }}>
                      Tool: {log.toolName} · {log.message}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span className="badge badge-silver">{log.impact}</span>
                    <span
                      className={`badge ${
                        log.status === 'executed'
                          ? 'badge-success'
                          : log.status === 'rejected'
                          ? 'badge-warning'
                          : 'badge-danger'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Workspace Tab 1: Main Conversation Container */}
      {activeTab === 'chat' && (
        <div
          className="card"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: '420px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {(assistantMessages || []).map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  style={{
                    alignSelf: isUser ? 'flex-end' : 'flex-start',
                    maxWidth: 'min(780px, 94%)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      padding: '12px 15px',
                      borderRadius: isUser ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      background: isUser ? 'var(--accent-primary)' : 'var(--bg-subtle)',
                      color: isUser ? 'var(--text-on-accent)' : 'var(--text-primary)',
                      border: isUser ? 'none' : '1px solid var(--border-default)',
                      fontSize: 'var(--text-body)',
                      lineHeight: 'var(--lh-relaxed)',
                      maxWidth: 'var(--measure-reading)',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        marginBottom: '6px',
                        fontSize: '11px',
                        opacity: isUser ? 0.9 : 0.8,
                        fontWeight: 600,
                      }}
                    >
                      {isUser ? (
                        <span>You</span>
                      ) : (
                        <>
                          <Cpu size={12} />
                          <span>RIT</span>
                          <span>·</span>
                          <span>{msg.provider === 'gemini' ? 'Gemini 2.5 Flash' : 'Local Intelligence'}</span>
                        </>
                      )}
                    </div>
                    {msg.content}
                  </div>

                  {/* Interactive Structured Plan Preview */}
                  {!isUser && msg.structuredPlan && (
                    <StructuredPlanRenderer
                      plan={msg.structuredPlan}
                      onExecuteProposal={handleExecuteStructuredAction}
                      onRegeneratePlan={
                        msg.structuredPlan.type === 'daily_plan' ? handleRegenerateDailyPlan : undefined
                      }
                    />
                  )}

                  {/* Executable Action Proposals with Confirmation Controls */}
                  {!isUser && msg.proposedActions && msg.proposedActions.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {msg.proposedActions.map((proposal) => {
                        const confirmKey = `${msg.id}:${proposal.id}`;
                        const isAwaitingConfirm = confirmingProposalKey === confirmKey;
                        return (
                          <div
                            key={proposal.id}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '8px',
                              padding: '10px 14px',
                              borderRadius: '12px',
                              background: 'var(--bg-surface)',
                              border:
                                proposal.impact === 'destructive'
                                  ? '1px solid var(--status-danger)'
                                  : '1px solid var(--border-medium)',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '12px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                                    {proposal.label}
                                  </span>
                                  {proposal.requiresConfirmation && proposal.status === 'proposed' && (
                                    <ConfirmationWarningBadge />
                                  )}
                                </div>
                                {proposal.description && (
                                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                    {proposal.description}
                                  </div>
                                )}
                                {proposal.previewItems && proposal.previewItems.length > 0 && proposal.status === 'proposed' && (
                                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '4px' }}>
                                    Preview: {proposal.previewItems.slice(0, 4).join(' | ')}
                                  </div>
                                )}
                                {proposal.errorMessage && (
                                  <div style={{ fontSize: '12px', color: 'var(--status-danger)', marginTop: '2px' }}>
                                    {proposal.errorMessage}
                                  </div>
                                )}
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {proposal.status === 'executed' ? (
                                  <span className="badge badge-success">
                                    <CheckCircle2 size={12} style={{ marginRight: 4 }} />
                                    Executed
                                  </span>
                                ) : proposal.status === 'dismissed' ? (
                                  <span className="badge badge-silver">Dismissed</span>
                                ) : isAwaitingConfirm ? (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      onClick={() => void handleProposalAction(msg.id, proposal, 'execute', true)}
                                    >
                                      <ShieldAlert size={12} /> Confirm & Execute
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      onClick={() => setConfirmingProposalKey(null)}
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      onClick={() => void handleProposalAction(msg.id, proposal, 'execute', false)}
                                    >
                                      <Play size={12} />
                                      {proposal.requiresConfirmation
                                        ? 'Review & Confirm'
                                        : proposal.status === 'failed'
                                        ? 'Retry Action'
                                        : 'Run Action'}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      onClick={() => void handleProposalAction(msg.id, proposal, 'dismiss')}
                                    >
                                      <Check size={12} />
                                      Dismiss
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {isThinking && (
              <div
                style={{
                  alignSelf: 'flex-start',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-default)',
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                }}
              >
                RIT is analyzing your real Life OS data...
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Prompt Chips */}
          <div
            style={{
              padding: '10px 16px',
              borderTop: '1px solid var(--border-subtle)',
              display: 'flex',
              gap: '8px',
              flexWrap: 'wrap',
              background: 'var(--bg-subtle)',
            }}
          >
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => void handleSend(chip.query)}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '12px' }}
                disabled={isThinking}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            style={{
              padding: '12px 16px',
              borderTop: '1px solid var(--border-default)',
              display: 'flex',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <input
              type="text"
              className="input"
              aria-label="Message RIT"
              placeholder='Ask RIT anything or issue a command (e.g., "Plan my day", "Learn JavaScript in 60 days")...'
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{ flex: 1 }}
              disabled={isThinking}
            />
            {speechSupported && (
              <button
                type="button"
                className={`btn btn-icon ${isListening ? 'btn-danger' : 'btn-secondary'}`}
                onClick={toggleVoiceInput}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
                title={isListening ? 'Listening...' : 'Speak to RIT'}
              >
                {isListening ? <MicOff size={16} /> : <Mic size={16} />}
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!input.trim() || isThinking}
              aria-label="Send to RIT"
            >
              <Send size={15} />
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
