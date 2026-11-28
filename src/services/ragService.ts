import type {
  AcademicSubject,
  CareerProject,
  EveningReview,
  Goal,
  ObsidianNote,
  RagDocument,
  RagSearchResult,
  Task,
} from '../types';

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'to', 'of', 'in', 'for',
  'with', 'my', 'me', 'what', 'how', 'why', 'are', 'was', 'were', 'be', 'by',
  'this', 'that', 'it', 'from', 'as', 'or', 'can', 'about', 'into', 'do', 'i',
]);

export interface RagSourceState {
  obsidianNotes: ObsidianNote[];
  tasks: Task[];
  goals: Goal[];
  academicSubjects: AcademicSubject[];
  careerProjects: CareerProject[];
  eveningReviews: EveningReview[];
}

/**
 * Builds a unified local knowledge corpus across notes, tasks, goals, subjects, projects, and reviews.
 */
export function buildRagCorpus(state: RagSourceState): RagDocument[] {
  const docs: RagDocument[] = [];

  for (const note of state.obsidianNotes) {
    docs.push({
      id: `rag-note-${note.id}`,
      title: note.title,
      content: `${note.folder} | ${note.content}`,
      sourceType: 'note',
      sourceId: note.id,
      domain: 'life',
      targetView: 'obsidian',
      tags: note.tags || [],
      updatedAt: note.updatedAt,
    });
  }

  for (const goal of state.goals) {
    if (goal.isArchived) continue;
    const milestoneSummary = goal.milestones.map((m) => `${m.isCompleted ? '[x]' : '[ ]'} ${m.title}`).join('; ');
    docs.push({
      id: `rag-goal-${goal.id}`,
      title: goal.title,
      content: `${goal.category} ${goal.description} ${goal.whyItMatters || ''} ${goal.notes || ''} ${milestoneSummary}`,
      sourceType: 'goal',
      sourceId: goal.id,
      domain: 'life',
      targetView: 'goals',
      tags: [goal.category, goal.priority, ...(goal.tags || [])].filter(Boolean),
      updatedAt: goal.updatedAt,
    });
  }

  for (const task of state.tasks) {
    if (task.isArchived) continue;
    docs.push({
      id: `rag-task-${task.id}`,
      title: task.title,
      content: `${task.category} ${task.description || ''} ${task.notes || ''} status:${task.status} due:${task.dueDate || 'unscheduled'}`,
      sourceType: 'task',
      sourceId: task.id,
      domain: 'life',
      targetView: 'tasks',
      tags: [task.category, task.priority, ...(task.tags || [])].filter(Boolean),
      updatedAt: task.updatedAt,
    });
  }

  for (const sub of state.academicSubjects) {
    const pct = sub.totalClasses > 0 ? ((sub.attendedClasses / sub.totalClasses) * 100).toFixed(1) : '100';
    docs.push({
      id: `rag-sub-${sub.id}`,
      title: `${sub.code} — ${sub.name}`,
      content: `Course ${sub.code} ${sub.name}. Professor: ${sub.professor || 'TBA'}. Credits: ${sub.credits}. Attendance: ${pct}% (${sub.attendedClasses}/${sub.totalClasses}). Target: ${sub.targetAttendancePercentage}%.`,
      sourceType: 'subject',
      sourceId: sub.id,
      domain: 'development',
      targetView: 'learning',
      tags: ['academics', sub.code],
      updatedAt: sub.updatedAt,
    });
  }

  for (const proj of state.careerProjects) {
    docs.push({
      id: `rag-proj-${proj.id}`,
      title: proj.title,
      content: `${proj.description} Tech stack: ${proj.techStack.join(', ')}. Status: ${proj.status}.`,
      sourceType: 'project',
      sourceId: proj.id,
      domain: 'development',
      targetView: 'career',
      tags: ['career', 'project', ...proj.techStack],
      updatedAt: proj.updatedAt,
    });
  }

  for (const rev of state.eveningReviews) {
    docs.push({
      id: `rag-rev-${rev.id}`,
      title: `Evening Review — ${rev.date}`,
      content: `Rating ${rev.rating}/5. ${rev.reflection} ${rev.whatWentWrong || ''} ${rev.whatToImproveTomorrow || ''} Priorities: ${rev.tomorrowPriorities.join(', ')}`,
      sourceType: 'review',
      sourceId: rev.id,
      domain: 'command',
      targetView: 'cadence',
      tags: ['review', rev.date],
      updatedAt: rev.updatedAt,
    });
  }

  return docs;
}

export function tokenizeText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

/**
 * Performs local TF-IDF + field-boosted RAG retrieval across the Life OS knowledge corpus.
 */
export function retrieveRelevantContext(
  query: string,
  corpus: RagDocument[],
  limit = 5
): RagSearchResult[] {
  const queryTerms = Array.from(new Set(tokenizeText(query)));
  if (queryTerms.length === 0 || corpus.length === 0) return [];

  const totalDocs = corpus.length;
  const docFreq = new Map<string, number>();

  const tokenizedDocs = corpus.map((doc) => {
    const titleTokens = tokenizeText(doc.title);
    const tagTokens = tokenizeText(doc.tags.join(' '));
    const bodyTokens = tokenizeText(doc.content);
    const uniqueTokens = new Set([...titleTokens, ...tagTokens, ...bodyTokens]);
    for (const tok of uniqueTokens) {
      docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
    }
    return { doc, titleTokens, tagTokens, bodyTokens };
  });

  const results: RagSearchResult[] = [];

  for (const item of tokenizedDocs) {
    let score = 0;
    const matchedTerms: string[] = [];

    for (const qTerm of queryTerms) {
      const df = docFreq.get(qTerm) || 0;
      const idf = Math.log(1 + (totalDocs + 1) / (df + 1));

      const titleMatches = countMatches(item.titleTokens, qTerm);
      const tagMatches = countMatches(item.tagTokens, qTerm);
      const bodyMatches = countMatches(item.bodyTokens, qTerm);

      const termScore = (titleMatches * 3.0 + tagMatches * 2.2 + bodyMatches * 1.0) * idf;
      if (termScore > 0) {
        score += termScore;
        matchedTerms.push(qTerm);
      }
    }

    if (score > 0) {
      results.push({
        document: item.doc,
        score: Number(score.toFixed(3)),
        snippet: buildSnippet(item.doc.content, matchedTerms),
        matchedTerms,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

function countMatches(tokens: string[], term: string): number {
  let count = 0;
  for (const t of tokens) {
    if (t === term || t.startsWith(term)) count += 1;
  }
  return count;
}

function buildSnippet(content: string, matchedTerms: string[]): string {
  const clean = content.replace(/\s+/g, ' ').trim();
  if (clean.length <= 160) return clean;
  const lower = clean.toLowerCase();
  let bestIdx = 0;
  for (const term of matchedTerms) {
    const idx = lower.indexOf(term);
    if (idx !== -1) {
      bestIdx = Math.max(0, idx - 45);
      break;
    }
  }
  const slice = clean.slice(bestIdx, bestIdx + 160).trim();
  return `${bestIdx > 0 ? '...' : ''}${slice}${bestIdx + 160 < clean.length ? '...' : ''}`;
}
