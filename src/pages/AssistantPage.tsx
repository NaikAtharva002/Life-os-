import React, { useState, useRef, useEffect, useMemo } from 'react';
import useStore from '../store/useStore';
import { todayLocal } from '../lib/dates';
import { retrieveRelevantContext } from '../services/ragService';
import { useOSIntelligence } from '../hooks/useOSIntelligence';
import { DomainPageLayout, EntityLinkChip } from '../components/layout';
import {
  Sparkles,
  Send,
  Bot,
  Trash2,
  Search,
  Database,
  MessageSquare,
} from 'lucide-react';

type AssistantTab = 'chat' | 'rag';

export default function AssistantPage() {
  const settings = useStore((s) => s.settings);
  const tasks = useStore((s) => s.tasks);
  const goals = useStore((s) => s.goals);
  const habits = useStore((s) => s.habits);
  const habitEntries = useStore((s) => s.habitEntries);
  const financeTransactions = useStore((s) => s.financeTransactions);
  const academicSubjects = useStore((s) => s.academicSubjects);
  const academicAssignments = useStore((s) => s.academicAssignments);
  const academicExams = useStore((s) => s.academicExams);
  const messages = useStore((s) => s.assistantMessages);
  const addAssistantMessage = useStore((s) => s.addAssistantMessage);
  const clearAssistantChat = useStore((s) => s.clearAssistantChat);
  const setActiveView = useStore((s) => s.setActiveView);

  const { ragCorpus, predictiveInsights, recommendations } = useOSIntelligence();

  const [activeTab, setActiveTab] = useState<AssistantTab>('chat');
  const [input, setInput] = useState('');
  const [ragQuery, setRagQuery] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const todayStr = todayLocal(settings.dayStartHour);
  const currency = settings.currencySymbol || '₹';

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const ragResults = useMemo(
    () => retrieveRelevantContext(ragQuery, ragCorpus, 10),
    [ragQuery, ragCorpus]
  );

  const quickPrompts = [
    { label: 'Plan my day', query: 'Plan my day based on today’s scheduled tasks, habits, and priorities.' },
    { label: 'Which goals are most important?', query: 'Which goals are most important this week?' },
    { label: 'Why am I falling behind?', query: 'Why am I falling behind? Identify neglected tasks, habits, and attendance issues.' },
    { label: 'Show my monthly spending', query: 'Show my monthly spending and budget health summary.' },
    { label: 'Create an exam study plan', query: 'Create a study plan for my upcoming academic examinations.' },
    { label: 'Search my notes & projects', query: 'Summarize relevant notes and active projects.' },
  ];

  const generateGroundedOfflineResponse = (query: string): string => {
    const q = query.toLowerCase();
    const retrieved = retrieveRelevantContext(query, ragCorpus, 4);

    let core = '';

    if (q.includes('plan') && (q.includes('day') || q.includes('today'))) {
      const todayTasks = tasks.filter((t) => t.dueDate === todayStr && !t.isCompleted);
      const overdueTasks = tasks.filter((t) => t.isOverdue && !t.isCompleted);
      const dayOfWeek = new Date().getDay();
      const todayHabits = habits.filter((h) => h.targetDays.includes(dayOfWeek));

      core += `### Day Plan for ${todayStr}\n\n`;
      if (overdueTasks.length > 0) {
        core += `**${overdueTasks.length} Overdue Task(s):**\n`;
        overdueTasks.slice(0, 5).forEach((t) => {
          core += `- ${t.title} [${t.priority.toUpperCase()}]\n`;
        });
        core += '\n';
      }
      core += `**Scheduled Today (${todayTasks.length}):**\n`;
      if (todayTasks.length === 0) {
        core += `- No tasks due today. Pull a milestone from your top active goal.\n`;
      } else {
        todayTasks.forEach((t) => {
          core += `- [ ] ${t.title}${t.dueTime ? ` (${t.dueTime})` : ''} [${t.priority}]\n`;
        });
      }
      if (todayHabits.length > 0) {
        core += `\n**Habits Today:**\n`;
        todayHabits.forEach((h) => {
          const isDone = habitEntries.some((e) => e.habitId === h.id && e.date === todayStr && e.completed);
          core += `- ${isDone ? '[x]' : '[ ]'} ${h.name} (${h.streak}d streak)\n`;
        });
      }
    } else if (q.includes('goals') && (q.includes('important') || q.includes('priority') || q.includes('week'))) {
      const criticalGoals = goals.filter((g) => !g.isArchived && (g.priority === 'critical' || g.priority === 'high'));
      core += `### Priority Goals\n\n`;
      if (criticalGoals.length === 0) {
        core += `No critical/high priority goals currently active.\n`;
      } else {
        criticalGoals.forEach((g) => {
          const next = g.milestones.find((m) => !m.isCompleted);
          core += `- **${g.title}** (${g.progress}% · ${g.priority})${next ? ` → Next: "${next.title}"` : ''}\n`;
        });
      }
    } else if (q.includes('falling behind') || q.includes('neglected') || q.includes('behind')) {
      const overdueTasks = tasks.filter((t) => t.isOverdue && !t.isCompleted);
      const lowAttendance = academicSubjects.filter(
        (s) => s.totalClasses > 0 && (s.attendedClasses / s.totalClasses) * 100 < s.targetAttendancePercentage
      );
      const risks = predictiveInsights.filter((p) => p.riskLevel !== 'healthy');
      core += `### Bottleneck & Risk Audit\n\n`;
      if (overdueTasks.length === 0 && lowAttendance.length === 0 && risks.length === 0) {
        core += `All tracked domains look healthy: 0 overdue tasks and attendance targets met.\n`;
      } else {
        if (overdueTasks.length > 0) {
          core += `**Overdue Tasks (${overdueTasks.length}):** ${overdueTasks.slice(0, 4).map((t) => t.title).join(', ')}\n\n`;
        }
        if (lowAttendance.length > 0) {
          core += `**Attendance Risks:** ${lowAttendance.map((s) => `${s.code} (${((s.attendedClasses / s.totalClasses) * 100).toFixed(1)}%)`).join(', ')}\n\n`;
        }
        if (recommendations.length > 0) {
          core += `**Top Recommended Fix:** ${recommendations[0].title} — ${recommendations[0].rationale}\n`;
        }
      }
    } else if (q.includes('spend') || q.includes('finance') || q.includes('budget') || q.includes('money')) {
      const curMonth = todayStr.slice(0, 7);
      const monthTx = financeTransactions.filter((t) => t.date.startsWith(curMonth));
      const income = monthTx.filter((t) => t.type === 'income').reduce((a, b) => a + b.amount, 0);
      const expense = monthTx.filter((t) => t.type === 'expense').reduce((a, b) => a + b.amount, 0);
      core += `### Monthly Financial Snapshot (${curMonth})\n\n`;
      core += `- **Inflow:** ${currency}${income.toFixed(2)}\n`;
      core += `- **Outflow:** ${currency}${expense.toFixed(2)}\n`;
      core += `- **Net:** ${currency}${(income - expense).toFixed(2)}\n`;
    } else if (q.includes('study plan') || q.includes('exam') || q.includes('academic')) {
      core += `### Academic & Study Overview\n\n`;
      core += `- **Subjects:** ${academicSubjects.length}\n`;
      core += `- **Pending Assignments:** ${academicAssignments.filter((a) => !a.isSubmitted).length}\n`;
      core += `- **Upcoming Exams:** ${academicExams.length}\n`;
      academicExams.forEach((ex) => {
        const sub = academicSubjects.find((s) => s.id === ex.subjectId);
        core += `- **${sub ? sub.code : ex.title}** on ${ex.examDate} (${ex.syllabusCoveragePercentage}% covered)\n`;
      });
    } else {
      core += `### Grounded OS Synthesis\n\n`;
      core += `Active state: **${tasks.filter((t) => !t.isCompleted).length} open tasks**, **${goals.filter((g) => !g.isArchived).length} active goals**, and **${ragCorpus.length} indexed knowledge records**.\n`;
    }

    if (retrieved.length > 0) {
      core += `\n#### Retrieved Knowledge Citations (Local RAG)\n`;
      retrieved.forEach((hit, idx) => {
        core += `${idx + 1}. **[${hit.document.sourceType.toUpperCase()}] ${hit.document.title}** (score ${hit.score}) — ${hit.snippet}\n`;
      });
    }

    return core.trim();
  };

  const handleSend = async (textToSend?: string) => {
    const messageContent = (textToSend || input).trim();
    if (!messageContent) return;

    addAssistantMessage({ role: 'user', content: messageContent });
    setInput('');
    setIsThinking(true);

    const response = generateGroundedOfflineResponse(messageContent);
    setTimeout(() => {
      addAssistantMessage({ role: 'assistant', content: response });
      setIsThinking(false);
    }, 200);
  };

  return (
    <DomainPageLayout<AssistantTab>
      domain="intelligence"
      title="AI Assistant & RAG Knowledge Retrieval"
      subtitle="Ask Astra across your entire Personal OS or query the local TF-IDF knowledge index directly."
      badge={`${ragCorpus.length} indexed records`}
      actions={
        activeTab === 'chat' ? (
          <button
            type="button"
            onClick={clearAssistantChat}
            className="btn btn-secondary btn-sm"
          >
            <Trash2 size={13} /> Clear Chat
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setActiveView('insights')}
            className="btn btn-secondary btn-sm"
          >
            <Sparkles size={13} /> Causal & Predictive
          </button>
        )
      }
      tabs={[
        { id: 'chat', label: 'AI Assistant', icon: MessageSquare },
        { id: 'rag', label: 'RAG Knowledge Search', icon: Database, badge: ragCorpus.length },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {activeTab === 'chat' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minHeight: '520px' }}>
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
            {quickPrompts.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSend(p.query)}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '11.5px', whiteSpace: 'nowrap' }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div
            className="card"
            style={{
              flex: 1,
              minHeight: '360px',
              maxHeight: '540px',
              overflowY: 'auto',
              padding: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            {messages.map((m) => {
              const isUser = m.role === 'user';
              return (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    gap: '10px',
                    alignSelf: isUser ? 'flex-end' : 'flex-start',
                    maxWidth: '88%',
                  }}
                >
                  {!isUser && (
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: 'var(--radius-xs)',
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border-default)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Bot size={14} color="var(--accent-primary)" />
                    </div>
                  )}
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-sm)',
                      background: isUser ? 'var(--accent-subtle)' : 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      fontSize: '13px',
                      lineHeight: 1.55,
                      border: '1px solid var(--border-default)',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {m.content}
                  </div>
                </div>
              );
            })}

            {isThinking && (
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                Retrieving RAG context and synthesizing state...
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            style={{
              display: 'flex',
              gap: '10px',
              background: 'var(--bg-surface)',
              padding: '8px 10px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
            }}
          >
            <input
              type="text"
              placeholder="Ask Astra anything across tasks, notes, goals, academics, or finances..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '13.5px',
                padding: '6px 10px',
                outline: 'none',
              }}
            />
            <button type="submit" disabled={!input.trim()} className="btn btn-primary btn-sm">
              <Send size={14} /> Send
            </button>
          </form>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '10px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
            }}
          >
            <Search size={16} color="var(--text-muted)" />
            <input
              type="text"
              value={ragQuery}
              onChange={(e) => setRagQuery(e.target.value)}
              placeholder="Semantic keyword search across notes, goals, tasks, subjects, projects, and reviews..."
              aria-label="RAG knowledge search query"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                color: 'var(--text-primary)',
                fontSize: '13.5px',
                outline: 'none',
              }}
            />
          </div>

          {!ragQuery.trim() ? (
            <div className="card card-sm" style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
              Enter a topic, tag, subject code, or milestone keyword to retrieve ranked records across {ragCorpus.length} indexed documents.
            </div>
          ) : ragResults.length === 0 ? (
            <div className="card card-sm" style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
              No indexed documents matched "{ragQuery}".
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {ragResults.map((hit) => (
                <div key={hit.document.id} className="card card-sm" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="badge badge-brick" style={{ textTransform: 'uppercase', fontSize: '10px' }}>
                        {hit.document.sourceType}
                      </span>
                      <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {hit.document.title}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="badge badge-silver font-tabular">Score {hit.score}</span>
                      <EntityLinkChip label="Open" targetView={hit.document.targetView} />
                    </div>
                  </div>
                  <p style={{ margin: 0, fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {hit.snippet}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </DomainPageLayout>
  );
}
