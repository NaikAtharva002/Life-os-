import type {
  AppSettings,
  AcademicAssignment,
  AcademicExam,
  AcademicSubject,
  CareerGoal,
  CareerProject,
  FitnessGoal,
  Goal,
  Habit,
  HabitEntry,
  JobApplication,
  ObsidianNote,
  Task,
  WorkoutSession,
} from '../types';
import { todayLocal } from './dates';

export type CompanionDomain =
  | 'tasks'
  | 'goals'
  | 'habits'
  | 'academics'
  | 'career'
  | 'finance'
  | 'fitness'
  | 'notes'
  | 'analytics'
  | 'planning';

export interface CompanionActionProposal {
  id: string;
  description: string;
  domain: CompanionDomain;
  requiresConfirmation: true;
  confirmed?: boolean;
}

export interface CompanionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  status?: 'sent' | 'not_configured' | 'error';
  pendingAction?: CompanionActionProposal;
}

export interface AIConnectionStatus {
  configured: boolean;
  provider: 'backend' | 'gemini' | 'none';
  label: string;
  detail: string;
}

export interface CompanionStoreSnapshot {
  tasks: Task[];
  goals: Goal[];
  habits: Habit[];
  habitEntries: HabitEntry[];
  academicSubjects: AcademicSubject[];
  academicAssignments: AcademicAssignment[];
  academicExams: AcademicExam[];
  careerGoals: CareerGoal[];
  careerProjects: CareerProject[];
  careerApplications: JobApplication[];
  workoutSessions: WorkoutSession[];
  fitnessGoals: FitnessGoal[];
  obsidianNotes: ObsidianNote[];
  settings: Pick<
    AppSettings,
    'userName' | 'geminiApiKey' | 'defaultFocusDuration' | 'ritCompanion'
  >;
}

export interface ScopedContextPacket {
  activeRoute: string;
  today: string;
  domains: CompanionDomain[];
  data: Record<string, unknown>;
}

export type CompanionReplyResult =
  | {
      ok: true;
      content: string;
      provider: 'backend' | 'gemini';
      pendingAction?: CompanionActionProposal;
    }
  | {
      ok: false;
      reason: 'not_configured' | 'error';
      connectionStatus: AIConnectionStatus;
      errorMessage?: string;
    };

export const RIT_NAME = 'Rit';

export const RIT_SUBTITLE = 'Your personal AI companion';

export const RIT_ORB_TOOLTIP = 'Talk to Rit';

export const RIT_SUGGESTED_PROMPTS = [
  'Plan my day',
  'Help me focus',
  'Review my goals',
  "I'm feeling overwhelmed",
  'Help me study',
  "Let's talk",
] as const;

export const RIT_WELCOME_MESSAGE =
  "Hey, I'm Rit ✨ Your little companion inside Life OS. Want to plan your day, clear your mind, or just talk?";

export const RIT_NOT_CONFIGURED_MESSAGE =
  "Rit is ready, but I still need my AI connection to be set up. Once connected, we'll be able to talk properly ✨";

export const COMPANION_SUGGESTED_PROMPTS = RIT_SUGGESTED_PROMPTS;
export const COMPANION_WELCOME_MESSAGE = RIT_WELCOME_MESSAGE;

function getConfiguredBackendUrl(): string | undefined {
  const envUrl = import.meta.env?.VITE_AI_COMPANION_URL;
  return typeof envUrl === 'string' && envUrl.trim() ? envUrl.trim() : undefined;
}

/**
 * Inspects whether a real AI backend or user-supplied API key is configured.
 * Reuses the existing `settings.geminiApiKey` field without inventing mock availability.
 */
export function getAIConnectionStatus(
  settings?: Pick<AppSettings, 'geminiApiKey'>
): AIConnectionStatus {
  const backendUrl = getConfiguredBackendUrl();
  if (backendUrl) {
    return {
      configured: true,
      provider: 'backend',
      label: 'AI backend connected',
      detail: 'Connected via configured Life OS AI endpoint.',
    };
  }

  if (settings?.geminiApiKey && settings.geminiApiKey.trim().length > 0) {
    return {
      configured: true,
      provider: 'gemini',
      label: 'Gemini key configured',
      detail: 'Using the Gemini API key saved in Settings.',
    };
  }

  return {
    configured: false,
    provider: 'none',
    label: 'AI connection not configured yet',
    detail:
      'No AI backend or Gemini API key is connected yet. Add your Gemini API key in Settings or connect a backend endpoint to enable live replies.',
  };
}

/**
 * Determines which Life OS modules are strictly needed for the current prompt
 * so personal user records from unrelated modules are never included unnecessarily.
 */
export function detectRequestedDomains(prompt: string, activeRoute?: string): CompanionDomain[] {
  const q = prompt.toLowerCase();
  const domains = new Set<CompanionDomain>();

  if (/\b(task|tasks|todo|to-do|due|overdue|backlog|deadline|kaam)\b/.test(q)) domains.add('tasks');
  if (/\b(goal|goals|milestone|milestones|target|ambition|lakshya)\b/.test(q)) domains.add('goals');
  if (/\b(habit|habits|streak|streaks|routine|routines|consistent|consistency|aadat)\b/.test(q)) {
    domains.add('habits');
  }
  if (/\b(study|padhai|exam|exams|pariksha|class|classes|attendance|assignment|assignments|academic|academics|gpa)\b/.test(q)) {
    domains.add('academics');
  }
  if (/\b(career|job|jobs|interview|resume|skill|skills|project|projects|application)\b/.test(q)) {
    domains.add('career');
  }
  if (/\b(finance|finances|spend|spending|budget|money|expense|expenses|saving|savings|paisa|kharch)\b/.test(q)) {
    domains.add('finance');
  }
  if (/\b(fitness|workout|workouts|gym|exercise|body|weight|wellness|sehat)\b/.test(q)) {
    domains.add('fitness');
  }
  if (/\b(note|notes|obsidian|journal)\b/.test(q)) {
    domains.add('notes');
  }
  if (/\b(analytics|trend|trends|summary|review|progress)\b/.test(q)) {
    domains.add('analytics');
  }
  if (/\b(plan|day|today|aaj|kal|focus|overwhelmed|stressed|tired|thak|priorit|schedule|morning|evening|subah|shaam)\b/.test(q)) {
    domains.add('planning');
    domains.add('tasks');
    domains.add('habits');
  }

  if (domains.size === 0) {
    domains.add('planning');
    if (activeRoute === '/goals') domains.add('goals');
    else if (activeRoute === '/tasks') domains.add('tasks');
    else if (activeRoute === '/habits') domains.add('habits');
  }

  return Array.from(domains);
}

/**
 * Builds a minimal, privacy-scoped context snapshot for the requested domains only.
 * Never exports sensitive credentials or raw financial/note payloads unless requested.
 */
export function buildScopedCompanionContext(
  prompt: string,
  snapshot: CompanionStoreSnapshot,
  activeRoute: string = '/'
): ScopedContextPacket {
  const today = todayLocal();
  const domains = detectRequestedDomains(prompt, activeRoute);
  const data: Record<string, unknown> = {};

  if (snapshot.settings?.userName) {
    data.userName = snapshot.settings.userName;
  }

  if (domains.includes('tasks') || domains.includes('planning')) {
    const activeTasks = snapshot.tasks.filter((t) => !t.isArchived && !t.deletedAt);
    const pendingTasks = activeTasks.filter((t) => !t.isCompleted);
    data.tasks = {
      pendingCount: pendingTasks.length,
      overdueCount: pendingTasks.filter((t) => t.isOverdue || (t.dueDate && t.dueDate < today)).length,
      dueToday: pendingTasks
        .filter((t) => t.dueDate === today)
        .slice(0, 8)
        .map((t) => ({ title: t.title, priority: t.priority, dueTime: t.dueTime })),
    };
  }

  if (domains.includes('goals') || domains.includes('analytics')) {
    const activeGoals = snapshot.goals.filter((g) => !g.isArchived && !g.deletedAt);
    data.goals = activeGoals.slice(0, 8).map((g) => ({
      title: g.title,
      priority: g.priority,
      status: g.status,
      progress: g.progress,
      targetDate: g.targetDate,
    }));
  }

  if (domains.includes('habits') || domains.includes('planning')) {
    const activeHabits = snapshot.habits.filter((h) => !h.isArchived && !h.deletedAt);
    data.habits = activeHabits.slice(0, 10).map((h) => ({
      name: h.name,
      streak: h.streak,
      completedToday: snapshot.habitEntries.some(
        (e) => e.habitId === h.id && e.date === today && (e.completed || e.status === 'completed')
      ),
    }));
  }

  if (domains.includes('academics')) {
    data.academics = {
      subjectsCount: snapshot.academicSubjects.length,
      pendingAssignments: snapshot.academicAssignments
        .filter((a) => !a.isSubmitted)
        .slice(0, 6)
        .map((a) => ({ title: a.title, dueDate: a.dueDate })),
      upcomingExams: snapshot.academicExams
        .filter((e) => e.examDate >= today)
        .slice(0, 5)
        .map((e) => ({ title: e.title, examDate: e.examDate })),
    };
  }

  if (domains.includes('career')) {
    data.career = {
      activeGoalsCount: snapshot.careerGoals.filter((g) => g.status === 'active').length,
      inProgressProjects: snapshot.careerProjects
        .filter((p) => p.status === 'in-progress')
        .slice(0, 5)
        .map((p) => p.title),
      openApplicationsCount: snapshot.careerApplications.filter((a) => a.stage !== 'rejected').length,
    };
  }

  if (domains.includes('fitness')) {
    data.fitness = {
      recentSessionsCount: snapshot.workoutSessions.length,
      activeFitnessGoals: snapshot.fitnessGoals
        .filter((g) => !g.isAchieved)
        .slice(0, 4)
        .map((g) => ({ title: g.title, currentValue: g.currentValue, targetValue: g.targetValue, unit: g.unit })),
    };
  }

  if (domains.includes('notes')) {
    data.notes = {
      totalNotes: snapshot.obsidianNotes.filter((n) => !n.deletedAt).length,
      recentTitles: snapshot.obsidianNotes
        .filter((n) => !n.deletedAt)
        .slice(0, 5)
        .map((n) => n.title),
    };
  }

  if (domains.includes('finance')) {
    data.finance = {
      note: 'Finance summary requires explicit user view permission before sharing detailed ledger entries.',
    };
  }

  if (domains.includes('planning')) {
    data.focusPreferenceMinutes = snapshot.settings?.defaultFocusDuration || 25;
  }

  return {
    activeRoute,
    today,
    domains,
    data,
  };
}

/**
 * Guard ensuring no state-mutating or destructive AI action can run without
 * explicit human confirmation.
 */
export function canExecuteCompanionAction(action: CompanionActionProposal): boolean {
  return action.requiresConfirmation === true && action.confirmed === true;
}

export function buildRitSystemPrompt({
  scopedContext,
  languagePreference = 'auto',
}: {
  scopedContext: ScopedContextPacket;
  languagePreference?: 'auto' | 'en' | 'hi' | 'hinglish';
}): string {
  const languageDirective =
    languagePreference === 'hi'
      ? 'Respond in natural Hindi (Devanagari or clean natural Hindi phrasing matching the user).'
      : languagePreference === 'hinglish'
      ? 'Respond in natural Hinglish, mixing casual English and Romanized Hindi naturally.'
      : languagePreference === 'en'
      ? 'Respond in warm, natural conversational English.'
      : 'Mirror the user’s language automatically: respond in English if they write in English, natural Hindi if they write in Hindi, and natural Hinglish if they mix Hindi and English (never force-translate unnecessarily). Remember the conversational language flow.';

  return [
    'You are Rit — a warm, supportive, intelligent personal companion living inside Life OS.',
    'Personality: modern conversational warmth, grounded and encouraging without cheesy hype or robotic formality. Read emotional cues carefully so you know when the user wants comfort vs practical steps.',
    languageDirective,
    'Keep replies clear and easy to listen to aloud when spoken. Avoid heavy markdown formatting unless helpful.',
    'Only reference the scoped user context provided below. Do not invent tasks, goals, or numbers.',
    'Never claim to have created, edited, or deleted Life OS records without explicit user confirmation.',
    `Scoped Life OS context: ${JSON.stringify(scopedContext)}`,
  ].join('\n');
}

/**
 * Sends a user prompt to the configured AI provider (custom backend or saved Gemini API key).
 * Never fabricates or hardcodes an AI reply when no provider is configured.
 */
export async function sendCompanionMessage({
  prompt,
  history,
  snapshot,
  activeRoute,
  languagePreference = 'auto',
  signal,
}: {
  prompt: string;
  history: CompanionMessage[];
  snapshot: CompanionStoreSnapshot;
  activeRoute?: string;
  languagePreference?: 'auto' | 'en' | 'hi' | 'hinglish';
  signal?: AbortSignal;
}): Promise<CompanionReplyResult> {
  const connectionStatus = getAIConnectionStatus(snapshot.settings);

  if (!connectionStatus.configured) {
    return {
      ok: false,
      reason: 'not_configured',
      connectionStatus,
    };
  }

  const scopedContext = buildScopedCompanionContext(prompt, snapshot, activeRoute);
  const systemPrompt = buildRitSystemPrompt({ scopedContext, languagePreference });

  if (connectionStatus.provider === 'backend') {
    const backendUrl = getConfiguredBackendUrl()!;
    try {
      const response = await fetch(backendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal,
        body: JSON.stringify({
          companion: 'Rit',
          message: prompt,
          languagePreference,
          systemPrompt,
          history: history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          context: scopedContext,
        }),
      });

      if (!response.ok) {
        return {
          ok: false,
          reason: 'error',
          connectionStatus,
          errorMessage: `AI service returned HTTP ${response.status}.`,
        };
      }

      const payload = await response.json();
      const text = typeof payload?.reply === 'string' ? payload.reply : payload?.content;
      if (!text || typeof text !== 'string') {
        return {
          ok: false,
          reason: 'error',
          connectionStatus,
          errorMessage: 'AI service returned an unexpected response format.',
        };
      }

      return {
        ok: true,
        provider: 'backend',
        content: text,
      };
    } catch (err) {
      return {
        ok: false,
        reason: 'error',
        connectionStatus,
        errorMessage: err instanceof Error ? err.message : 'Unable to reach AI backend.',
      };
    }
  }

  // Gemini API provider using existing settings.geminiApiKey
  const apiKey = snapshot.settings.geminiApiKey!.trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const contents = [
    ...history
      .filter((m) => m.status !== 'not_configured' && m.status !== 'error')
      .slice(-8)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
    {
      role: 'user',
      parts: [{ text: prompt }],
    },
  ];

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        reason: 'error',
        connectionStatus,
        errorMessage: `Gemini API returned HTTP ${response.status}. Please check your API key in Settings.`,
      };
    }

    const json = await response.json();
    const replyText = json?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || '')
      .join('')
      .trim();

    if (!replyText) {
      return {
        ok: false,
        reason: 'error',
        connectionStatus,
        errorMessage: 'No response text was returned by the AI provider.',
      };
    }

    return {
      ok: true,
      provider: 'gemini',
      content: replyText,
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      connectionStatus,
      errorMessage: err instanceof Error ? err.message : 'Unable to reach Gemini API.',
    };
  }
}
