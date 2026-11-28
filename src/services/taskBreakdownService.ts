import { z } from 'zod';
import type { Priority } from '../types';
import { buildRagCorpus, retrieveRelevantContext } from './ragService';
import type { TaskIntelligenceContext } from './taskIntelligenceService';

export type BreakdownDetailLevel = 'simple' | 'standard' | 'detailed';
export type BreakdownComplexity = 'low' | 'moderate' | 'high';

export const DETAIL_LEVEL_BOUNDS: Record<
  BreakdownDetailLevel,
  { min: number; max: number; label: string; desc: string }
> = {
  simple: { min: 3, max: 5, label: 'Simple (3–5)', desc: 'High-level milestones' },
  standard: { min: 5, max: 10, label: 'Standard (5–10)', desc: 'Balanced execution plan' },
  detailed: { min: 10, max: 20, label: 'Detailed (10–20)', desc: 'Granular step-by-step' },
};

export interface TaskBreakdownRequest {
  title: string;
  description: string;
  projectId?: string;
  goalId?: string;
  deadline?: string;
  availableHoursPerDay: number;
  complexity: BreakdownComplexity;
  detailLevel: BreakdownDetailLevel;
  existingSubtaskTitles?: string[];
}

export interface GeneratedSubtaskDraft {
  id: string;
  title: string;
  description: string;
  estimatedDuration: number; // minutes
  priority: Priority;
  suggestedDeadline?: string;
  completionCriteria: string;
  dependsOnIndices: number[];
  suggestedResources: string[];
  selected: boolean;
}

export interface BreakdownValidationResult {
  valid: boolean;
  error?: string;
  warnings: string[];
}

export type BreakdownErrorCode =
  | 'MISSING_API_KEY'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'API_ERROR'
  | 'INVALID_RESPONSE';

export class TaskBreakdownError extends Error {
  code: BreakdownErrorCode;
  retryable: boolean;

  constructor(code: BreakdownErrorCode, message: string, retryable = true) {
    super(message);
    this.name = 'TaskBreakdownError';
    this.code = code;
    this.retryable = retryable;
  }
}

const aiSubtaskSchema = z.object({
  title: z.string().trim().min(2),
  description: z.string().trim().optional().default(''),
  estimatedDuration: z.number().finite().positive().max(480).optional().default(45),
  priority: z.enum(['critical', 'high', 'medium', 'low']).optional().default('medium'),
  suggestedDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  completionCriteria: z.string().trim().optional().default('Verified and complete'),
  dependsOnIndices: z.array(z.number().int().nonnegative()).optional().default([]),
  suggestedResources: z.array(z.string().trim()).optional().default([]),
});

const aiBreakdownResponseSchema = z.object({
  subtasks: z.array(aiSubtaskSchema).min(1),
});

/**
 * Validates breakdown inputs for empty descriptions, broad scope, and missing deadlines.
 */
export function validateBreakdownRequest(req: TaskBreakdownRequest): BreakdownValidationResult {
  const warnings: string[] = [];
  const title = req.title.trim();
  const desc = req.description.trim();

  if (!req.deadline) {
    warnings.push('No completion deadline specified — suggested deadlines will be spaced from today.');
  }

  if (!title) {
    return { valid: false, error: 'Main task title is required.', warnings };
  }
  if (desc.length < 10) {
    return {
      valid: false,
      error: 'Please enter a meaningful task description (at least 10 characters) so the AI understands scope and acceptance criteria.',
      warnings,
    };
  }

  const wordCount = `${title} ${desc}`.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 6 || (req.detailLevel === 'detailed' && desc.length < 30)) {
    warnings.push('This task looks broad relative to its description. Consider adding specific deliverables for sharper subtasks.');
  }

  return { valid: true, warnings };
}

/**
 * Parses, validates, deduplicates, and normalizes AI-returned JSON subtasks.
 */
export function parseAndSanitizeAiBreakdown(
  rawText: string,
  req: TaskBreakdownRequest
): GeneratedSubtaskDraft[] {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    throw new TaskBreakdownError(
      'INVALID_RESPONSE',
      'AI returned malformed JSON that could not be parsed. Please retry.',
      true
    );
  }

  const normalizedWrapper = Array.isArray(parsedJson) ? { subtasks: parsedJson } : parsedJson;
  const parsed = aiBreakdownResponseSchema.safeParse(normalizedWrapper);
  if (!parsed.success) {
    throw new TaskBreakdownError(
      'INVALID_RESPONSE',
      'AI response did not match the required structured subtask format. Please retry.',
      true
    );
  }

  const bounds = DETAIL_LEVEL_BOUNDS[req.detailLevel];
  const seenTitles = new Set((req.existingSubtaskTitles || []).map((t) => t.trim().toLowerCase()));
  const drafts: GeneratedSubtaskDraft[] = [];
  const oldToNewIdx = new Map<number, number>();

  parsed.data.subtasks.forEach((item, originalIdx) => {
    if (drafts.length >= bounds.max) return;
    const key = item.title.toLowerCase();
    if (seenTitles.has(key)) return;
    seenTitles.add(key);

    const newIdx = drafts.length;
    oldToNewIdx.set(originalIdx, newIdx);

    drafts.push({
      id: `draft-${newIdx}-${Math.random().toString(36).slice(2, 7)}`,
      title: item.title,
      description: item.description || item.title,
      estimatedDuration: Math.round(item.estimatedDuration),
      priority: item.priority,
      suggestedDeadline: item.suggestedDeadline,
      completionCriteria: item.completionCriteria || 'Task deliverable verified',
      dependsOnIndices: item.dependsOnIndices,
      suggestedResources: item.suggestedResources.filter(Boolean).slice(0, 4),
      selected: true,
    });
  });

  if (drafts.length === 0) {
    throw new TaskBreakdownError(
      'INVALID_RESPONSE',
      'All AI-generated subtasks were duplicates of existing items or empty. Try refining the description and retrying.',
      true
    );
  }

  // Remap dependency indices to strictly earlier valid indices (prevents cycles & broken indices)
  return drafts.map((draft, idx) => ({
    ...draft,
    dependsOnIndices: Array.from(
      new Set(
        draft.dependsOnIndices
          .map((orig) => oldToNewIdx.get(orig))
          .filter((mapped): mapped is number => mapped !== undefined && mapped < idx)
      )
    ),
  }));
}

/**
 * Calls the connected Gemini API to decompose a task grounded in project, goal, deadline, and RAG notes.
 */
export async function generateAiTaskBreakdown(
  req: TaskBreakdownRequest,
  ctx: TaskIntelligenceContext,
  apiKey?: string
): Promise<{ drafts: GeneratedSubtaskDraft[]; warnings: string[]; ragSources: string[] }> {
  const validation = validateBreakdownRequest(req);
  if (!validation.valid) {
    throw new TaskBreakdownError('VALIDATION_ERROR', validation.error!, false);
  }

  const trimmedKey = apiKey?.trim();
  if (!trimmedKey) {
    throw new TaskBreakdownError(
      'MISSING_API_KEY',
      'A connected Gemini API key is required for AI task decomposition. Add your key below or in System Management → Integrations.',
      false
    );
  }

  const bounds = DETAIL_LEVEL_BOUNDS[req.detailLevel];
  const project = req.projectId
    ? ctx.careerProjects.find((p) => p.id === req.projectId)
    : undefined;
  const goal = req.goalId ? ctx.goals.find((g) => g.id === req.goalId) : undefined;

  const corpus = buildRagCorpus({
    obsidianNotes: ctx.obsidianNotes,
    tasks: ctx.tasks,
    goals: ctx.goals,
    academicSubjects: ctx.academicSubjects,
    careerProjects: ctx.careerProjects,
    eveningReviews: ctx.eveningReviews,
  });
  const ragHits = retrieveRelevantContext(
    `${req.title} ${req.description} ${project?.title || ''} ${goal?.title || ''}`,
    corpus,
    4
  );

  const todayIso = new Date().toISOString().slice(0, 10);
  const prompt = [
    `You are a senior software/productivity systems architect inside LIFE OS.`,
    `Decompose the main task below into ${bounds.min} to ${bounds.max} logically ordered, actionable subtasks.`,
    `Return ONLY valid JSON matching this exact object schema (no markdown fences or commentary):`,
    `{ "subtasks": [{ "title": string, "description": string, "estimatedDuration": number (minutes, 10-240), "priority": "critical"|"high"|"medium"|"low", "suggestedDeadline": "YYYY-MM-DD", "completionCriteria": string, "dependsOnIndices": number[] (0-based indices of strictly prerequisite earlier subtasks ONLY), "suggestedResources": string[] }] }`,
    `Rules:`,
    `- Generate strictly between ${bounds.min} and ${bounds.max} unique subtasks.`,
    `- Do NOT create unnecessary dependencies between independent tasks; only add dependsOnIndices when step B genuinely requires step A first.`,
    `- Respect deadline (${req.deadline || 'flexible, starting from ' + todayIso}) and available ${req.availableHoursPerDay}h/day.`,
    `- Complexity preference: ${req.complexity}. Detail level: ${req.detailLevel}.`,
    `Main Task Title: ${req.title}`,
    `Task Description: ${req.description}`,
    project ? `Project Context: ${project.title} — ${project.description} (Tech: ${project.techStack.join(', ')})` : '',
    goal ? `Goal Context: ${goal.title} (${goal.priority}, ${goal.progress}% complete)` : '',
    req.existingSubtaskTitles?.length
      ? `Avoid duplicating existing subtasks: ${req.existingSubtaskTitles.join('; ')}`
      : '',
    ragHits.length > 0
      ? `Relevant User Notes & Records:\n${ragHits
          .map((h) => `- [${h.document.sourceType}] ${h.document.title}: ${h.snippet}`)
          .join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        trimmedKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
  } catch (err) {
    throw new TaskBreakdownError(
      'API_ERROR',
      `Network error contacting Gemini API: ${err instanceof Error ? err.message : 'Unknown error'}. Check your connection and retry.`,
      true
    );
  }

  if (response.status === 429) {
    throw new TaskBreakdownError(
      'RATE_LIMITED',
      'Gemini API rate limit reached (HTTP 429). Wait a few seconds and retry.',
      true
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new TaskBreakdownError(
      'API_ERROR',
      `Gemini API error (HTTP ${response.status})${errText ? `: ${errText.slice(0, 140)}` : ''}. Verify your API key and retry.`,
      response.status >= 500
    );
  }

  const payload = await response.json().catch(() => null);
  const rawText: string = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText.trim()) {
    throw new TaskBreakdownError(
      'INVALID_RESPONSE',
      'Gemini API returned an empty response. Please retry.',
      true
    );
  }

  const drafts = parseAndSanitizeAiBreakdown(rawText, req);

  return {
    drafts,
    warnings: validation.warnings,
    ragSources: ragHits.map((h) => h.document.title),
  };
}
