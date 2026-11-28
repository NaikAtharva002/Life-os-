import { z } from 'zod';
import { todayLocal, toLocalDateString } from '../lib/dates';
import type { GoalType, LifeArea, Priority } from '../types';

export interface GoalStepSuggestion {
  id: string;
  kind: 'milestone' | 'task';
  title: string;
  dueDate?: string;
  estimatedDuration: number;
  selected: boolean;
}

export interface GoalStepsResult {
  source: 'gemini' | 'local';
  steps: GoalStepSuggestion[];
}

const aiGoalStepsSchema = z.object({
  steps: z
    .array(
      z.object({
        kind: z.enum(['milestone', 'task']).optional().default('task'),
        title: z.string().trim().min(2),
        estimatedDuration: z.number().finite().positive().max(240).optional().default(45),
      })
    )
    .min(1),
});

/**
 * Infers sensible Goal defaults (horizon, lifeArea, category, priority) from minimal inputs.
 */
export function inferGoalDefaults(
  title: string,
  targetDate?: string,
  todayStr: string = todayLocal()
): {
  lifeArea: LifeArea;
  category: string;
  type: GoalType;
  priority: Priority;
} {
  const lower = title.toLowerCase();

  let lifeArea: LifeArea = 'personal';
  let category = 'Personal Growth';

  if (/\b(save|budget|invest|debt|emergency|₹|\$|money|income|net worth)\b/.test(lower)) {
    lifeArea = 'finance';
    category = 'Wealth & Finance';
  } else if (/\b(run|gym|workout|lift|weight|kg|km|marathon|fitness|health|sleep|diet)\b/.test(lower)) {
    lifeArea = 'fitness';
    category = 'Health & Fitness';
  } else if (/\b(exam|gpa|cgpa|study|course|assignment|semester|thesis|degree|research)\b/.test(lower)) {
    lifeArea = 'academic';
    category = 'Academics';
  } else if (/\b(job|career|interview|resume|portfolio|launch|ship|app|software|promote|internship)\b/.test(lower)) {
    lifeArea = 'career';
    category = 'Career & Work';
  } else if (/\b(learn|read|book|course|language|skill|practice|system design|ml|ai)\b/.test(lower)) {
    lifeArea = 'learning';
    category = 'Skills & Learning';
  }

  let type: GoalType = 'short-term';
  let priority: Priority = 'medium';

  if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    const startMs = new Date(`${todayStr}T00:00:00`).getTime();
    const endMs = new Date(`${targetDate}T00:00:00`).getTime();
    const diffDays = Math.round((endMs - startMs) / 86400000);
    if (diffDays > 365) type = 'long-term';
    else if (diffDays > 90) type = 'medium-term';
    else type = 'short-term';

    if (diffDays <= 14) priority = 'high';
  }

  return { lifeArea, category, type, priority };
}

/**
 * Transparently suggests a task priority based on deadline proximity without silently forcing overrides.
 */
export function suggestTaskPriorityFromDeadline(
  dueDate?: string,
  todayStr: string = todayLocal()
): { priority: Priority; reason: string } | null {
  if (!dueDate || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return null;
  const startMs = new Date(`${todayStr}T00:00:00`).getTime();
  const endMs = new Date(`${dueDate}T00:00:00`).getTime();
  const diffDays = Math.round((endMs - startMs) / 86400000);

  if (diffDays <= 0) {
    return { priority: 'critical', reason: 'Due today or overdue' };
  }
  if (diffDays <= 3) {
    return { priority: 'high', reason: 'Due within 3 days' };
  }
  if (diffDays <= 14) {
    return { priority: 'medium', reason: 'Due within 2 weeks' };
  }
  return { priority: 'low', reason: 'Flexible horizon (15+ days)' };
}

function addDaysToIso(baseDateStr: string, days: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

/**
 * Generates editable starter milestones and tasks for a goal.
 * Uses Gemini API when an API key is configured, with deterministic local fallback otherwise.
 */
export async function generateGoalSteps(
  goal: { title: string; description?: string; targetDate?: string },
  geminiApiKey?: string
): Promise<GoalStepsResult> {
  const todayStr = todayLocal();
  const cleanTitle = goal.title.trim();

  if (geminiApiKey && geminiApiKey.trim().length > 8) {
    try {
      const prompt = `Break this personal goal into 4 to 6 concrete, ordered steps mixing milestones and actionable tasks.
Goal: "${cleanTitle}"
Description: "${goal.description || ''}"
Target Date: "${goal.targetDate || 'unspecified'}"
Return STRICT JSON:
{"steps":[{"kind":"milestone"|"task","title":"...","estimatedDuration":30}]}`;

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          geminiApiKey.trim()
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (resp.ok) {
        const json = await resp.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        const cleaned = rawText
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```\s*$/i, '')
          .trim();
        const parsed = aiGoalStepsSchema.safeParse(JSON.parse(cleaned));
        if (parsed.success) {
          return {
            source: 'gemini',
            steps: parsed.data.steps.map((s, idx) => ({
              id: `gs-${Date.now()}-${idx}`,
              kind: s.kind,
              title: s.title,
              dueDate: addDaysToIso(todayStr, (idx + 1) * 3),
              estimatedDuration: Math.round(s.estimatedDuration),
              selected: true,
            })),
          };
        }
      }
    } catch {
      // Fall back gracefully to local breakdown so goal flow stays reliable offline
    }
  }

  const localTemplates: Array<{ kind: 'milestone' | 'task'; title: string; mins: number }> = [
    { kind: 'milestone', title: `Define clear scope & baseline for "${cleanTitle}"`, mins: 30 },
    { kind: 'task', title: `Outline key deliverables and gather resources for ${cleanTitle}`, mins: 45 },
    { kind: 'task', title: `Complete first focused work session on ${cleanTitle}`, mins: 60 },
    { kind: 'milestone', title: `Midpoint check-in & progress adjustment`, mins: 30 },
    { kind: 'task', title: `Final review and wrap-up for ${cleanTitle}`, mins: 45 },
  ];

  return {
    source: 'local',
    steps: localTemplates.map((item, idx) => ({
      id: `gs-local-${Date.now()}-${idx}`,
      kind: item.kind,
      title: item.title,
      dueDate: goal.targetDate || addDaysToIso(todayStr, (idx + 1) * 4),
      estimatedDuration: item.mins,
      selected: true,
    })),
  };
}
