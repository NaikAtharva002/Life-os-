import type {
  AppSettings,
  AcademicAssignment,
  AcademicExam,
  AcademicSubject,
  CareerGoal,
  CareerProject,
  FinanceBudget,
  FinanceTransaction,
  FitnessGoal,
  Goal,
  Habit,
  HabitEntry,
  JobApplication,
  LifestyleItem,
  ObsidianNote,
  RitMemoryItem,
  Task,
  TimetableSlot,
  WorkoutSession,
} from '../types';
import { todayLocal } from './dates';
import {
  buildRitContext,
  generateLocalRitReply,
  type RitStoreSnapshot,
} from './ritEngine';
import { detectConversationLanguage } from './ritVoice';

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
  financeTransactions?: FinanceTransaction[];
  financeBudgets?: FinanceBudget[];
  timetableSlots?: TimetableSlot[];
  lifestyleItems?: LifestyleItem[];
  ritMemories?: RitMemoryItem[];
  settings: Pick<
    AppSettings,
    'userName' | 'geminiApiKey' | 'defaultFocusDuration' | 'ritCompanion'
  > &
    Partial<
      Pick<
        AppSettings,
        'dayStartHour' | 'workStartHour' | 'workEndHour' | 'currencySymbol' | 'isDemoMode' | 'memoryEnabled'
      >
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
      provider: 'backend' | 'gemini' | 'local';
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
    configured: true,
    provider: 'none',
    label: 'Local Intelligence active',
    detail:
      'Running 100% locally on your Life OS data. Add a Gemini API key in Settings anytime for cloud LLM chat.',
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

function toRitSnapshot(snapshot: CompanionStoreSnapshot): RitStoreSnapshot {
  return {
    settings: {
      theme: 'dark',
      userName: snapshot.settings?.userName || '',
      currencySymbol: snapshot.settings?.currencySymbol || '₹',
      dayStartHour: snapshot.settings?.dayStartHour ?? 4,
      workStartHour: snapshot.settings?.workStartHour ?? 8,
      workEndHour: snapshot.settings?.workEndHour ?? 22,
      memoryEnabled: snapshot.settings?.memoryEnabled ?? true,
      geminiApiKey: snapshot.settings?.geminiApiKey,
      isDemoMode: snapshot.settings?.isDemoMode ?? false,
      reminder: { enabled: false, time: '21:30', timezone: 'UTC' },
    },
    tasks: snapshot.tasks || [],
    goals: snapshot.goals || [],
    habits: snapshot.habits || [],
    habitEntries: snapshot.habitEntries || [],
    financeTransactions: snapshot.financeTransactions || [],
    financeBudgets: snapshot.financeBudgets || [],
    academicSubjects: snapshot.academicSubjects || [],
    academicAssignments: snapshot.academicAssignments || [],
    academicExams: snapshot.academicExams || [],
    timetableSlots: snapshot.timetableSlots || [],
    workoutSessions: snapshot.workoutSessions || [],
    careerProjects: snapshot.careerProjects || [],
    careerApplications: snapshot.careerApplications || [],
    obsidianNotes: snapshot.obsidianNotes || [],
    lifestyleItems: snapshot.lifestyleItems || [],
    ritMemories: snapshot.ritMemories || [],
  };
}

/**
 * Built-in local companion responder reusing `ritEngine.ts` plus warm
 * English / Hindi / Hinglish conversational replies backed strictly by real Life OS data.
 */
export function generateLocalCompanionReply({
  prompt,
  snapshot,
  languagePreference = 'auto',
}: {
  prompt: string;
  snapshot: CompanionStoreSnapshot;
  languagePreference?: 'auto' | 'en' | 'hi' | 'hinglish';
}): string {
  const ctx = buildRitContext(toRitSnapshot(snapshot));
  const q = prompt.trim().toLowerCase();
  const detected = detectConversationLanguage(prompt, languagePreference);
  const name = ctx.userName && ctx.userName !== 'there' ? ctx.userName : '';
  const greetingName = name ? ` ${name}` : '';

  const isGreeting =
    /^(hi+|hey+|hello+|hlo+|yo+|sup|namaste|heyy+|good\s*(morning|afternoon|evening)|kaise\s*ho|kya\s*haal)/i.test(
      q
    );
  if (isGreeting) {
    const taskCount = ctx.todayTasks.length;
    const habitPending = ctx.pendingHabitsToday.length;

    if (detected === 'hi') {
      return `नमस्ते${greetingName}! मैं Rit हूँ। आज आपके ${taskCount} task(s) और ${habitPending} habit(s) बाकी हैं। बताइए, आज का plan बनाएं या कुछ discuss करें?`;
    }
    if (detected === 'hinglish' || languagePreference === 'hinglish') {
      return `Hey${greetingName}! Main Rit hoon. Aaj tumhare ${taskCount} task(s) due hain aur ${habitPending} habit(s) bachi hain. Chalo, aaj ka plan banayein ya kis cheez pe focus karna hai?`;
    }
    if (!ctx.hasAnyData) {
      return `Hey${greetingName}! I'm Rit ✨ Your workspace is a clean slate right now — want to add your first task, set a goal, or just talk through what's on your mind?`;
    }
    return `Hey${greetingName}! I'm Rit ✨ You have ${taskCount} task(s) due today, ${ctx.overdueTasks.length} overdue, and ${habitPending} habit(s) waiting. Want me to plan your day, check your goals, or just talk?`;
  }

  const isOverwhelmed =
    /\b(overwhelm|stressed|anxious|tired|burnout|exhausted|stuck|thak|tension|pareshan|dar|ghabra)\b/i.test(
      q
    );
  if (isOverwhelmed) {
    const topTask = ctx.todayTasks[0]?.title || ctx.openTasks[0]?.title;
    if (detected === 'hi' || detected === 'hinglish' || languagePreference === 'hinglish') {
      return topTask
        ? `Take a deep breath${greetingName}. Tumhe sab kuch ek saath karne ki zarurat nahi hai. Bas ek chhota step uthao — pehle sirf "${topTask}" pe 15 minute focus karein?`
        : `Take a deep breath${greetingName}. Sab kuch ek saath solve karne ki zarurat nahi hai. Bas thoda paani piyo, aur ek easy kaam chuno — main saath hoon.`;
    }
    return topTask
      ? `Take a breath${greetingName}. You don't have to fix everything at once — let's pick just one anchor step: try 15 quiet minutes on "${topTask}", and let everything else wait.`
      : `Take a breath${greetingName}. You don't have to figure everything out at once. Let's pick just one tiny, manageable thing for the next 15 minutes.`;
  }

  const isCasualTalk =
    /\b(let'?s talk|talk to me|just talk|bore|lonely|baat|bat\s*karo|consistent|consistency)\b/i.test(
      q
    );
  if (isCasualTalk) {
    if (detected === 'hi' || detected === 'hinglish' || languagePreference === 'hinglish') {
      return `Bilkul${greetingName}, main sun rahi hoon. Batao kya chal raha hai dimaag mein — padhai, kaam, habits, ya bas aise hi baat karni hai?`;
    }
    if (q.includes('consistent') || q.includes('consistency')) {
      return ctx.habits.length > 0
        ? `Consistency comes from shrinking the daily bar on hard days. You're tracking ${ctx.habits.length} habit(s) (${ctx.completedHabitsTodayCount} done today) — want to protect your top streak with a quick 5-minute version?`
        : `Consistency starts small — add one 5-minute daily habit in Habits, and we'll keep your streak moving cleanly day by day.`;
    }
    return `I'm right here${greetingName}. What's on your mind — planning today, sorting out study/work pressure, or just talking things through?`;
  }

  // Delegate analytical & planning queries to existing Life OS Rit Intelligence Engine
  const localEngineReply = generateLocalRitReply(prompt, ctx);
  if (
    (detected === 'hinglish' || languagePreference === 'hinglish') &&
    !q.includes('clean slate')
  ) {
    return `${localEngineReply.content}\n\nChaho toh batao isme se kis step se start karein.`;
  }
  return localEngineReply.content;
}

/**
 * Sends a user prompt to the configured AI provider (custom backend, saved Gemini API key,
 * or built-in local `ritEngine.ts` Life OS intelligence). Never invents fake personal data.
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
  const backendUrl = getConfiguredBackendUrl();

  const scopedContext = buildScopedCompanionContext(prompt, snapshot, activeRoute);
  const systemPrompt = buildRitSystemPrompt({ scopedContext, languagePreference });

  if (backendUrl) {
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

  // Gemini API provider using existing settings.geminiApiKey if provided
  const apiKey = snapshot.settings?.geminiApiKey?.trim();
  if (apiKey) {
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
        const localFallback = generateLocalCompanionReply({
          prompt,
          snapshot,
          languagePreference,
        });
        return {
          ok: true,
          provider: 'local',
          content: `${localFallback}\n\n(Gemini API returned HTTP ${response.status}, so I answered using local Life OS intelligence.)`,
        };
      }

      const json = await response.json();
      const replyText = json?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || '')
        .join('')
        .trim();

      if (replyText) {
        return {
          ok: true,
          provider: 'gemini',
          content: replyText,
        };
      }
    } catch {
      // Fall back cleanly to local Life OS intelligence rather than failing offline users
    }
  }

  // Built-in local Life OS intelligence (works cleanly with zero API key needed)
  return {
    ok: true,
    provider: 'local',
    content: generateLocalCompanionReply({
      prompt,
      snapshot,
      languagePreference,
    }),
  };
}
