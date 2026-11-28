export interface NoteChecklistItem {
  id: string;
  lineIndex: number;
  text: string;
  checked: boolean;
  prefix: string;
}

const CHECKLIST_LINE_RE = /^(\s*[-*]\s+)\[([ xX])\]\s*(.*)$/;

/**
 * Extracts all Markdown task-list lines (`- [ ] ...` / `- [x] ...`) from a note's content
 * while preserving their exact line indices for surgical in-place updates.
 */
export function parseNoteChecklist(content: string): NoteChecklistItem[] {
  if (!content) return [];
  const lines = content.split('\n');
  const items: NoteChecklistItem[] = [];

  lines.forEach((line, index) => {
    const match = CHECKLIST_LINE_RE.exec(line);
    if (!match) return;
    items.push({
      id: `chk-${index}`,
      lineIndex: index,
      prefix: match[1],
      checked: match[2].toLowerCase() === 'x',
      text: match[3].trim(),
    });
  });

  return items;
}

export function isChecklistMarkdownLine(line: string): boolean {
  return CHECKLIST_LINE_RE.test(line);
}

export function toggleNoteChecklistItem(content: string, lineIndex: number): string {
  const lines = (content || '').split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return content;

  const match = CHECKLIST_LINE_RE.exec(lines[lineIndex]);
  if (!match) return content;

  const nextMark = match[2].toLowerCase() === 'x' ? ' ' : 'x';
  lines[lineIndex] = `${match[1]}[${nextMark}] ${match[3]}`;
  return lines.join('\n');
}

export function addNoteChecklistItem(content: string, rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return content;

  const nextLine = `- [ ] ${trimmed}`;
  if (!content || !content.trim()) {
    return nextLine;
  }

  const lines = content.split('\n');
  let lastChecklistIdx = -1;
  lines.forEach((line, idx) => {
    if (CHECKLIST_LINE_RE.test(line)) {
      lastChecklistIdx = idx;
    }
  });

  if (lastChecklistIdx >= 0) {
    lines.splice(lastChecklistIdx + 1, 0, nextLine);
    return lines.join('\n');
  }

  return `${content.replace(/\s+$/, '')}\n\n${nextLine}`;
}

export function updateNoteChecklistItem(
  content: string,
  lineIndex: number,
  nextText: string
): string {
  const trimmed = nextText.trim();
  if (!trimmed) return content;

  const lines = (content || '').split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return content;

  const match = CHECKLIST_LINE_RE.exec(lines[lineIndex]);
  if (!match) return content;

  const mark = match[2].toLowerCase() === 'x' ? 'x' : ' ';
  lines[lineIndex] = `${match[1]}[${mark}] ${trimmed}`;
  return lines.join('\n');
}

export function deleteNoteChecklistItem(content: string, lineIndex: number): string {
  const lines = (content || '').split('\n');
  if (lineIndex < 0 || lineIndex >= lines.length) return content;

  if (!CHECKLIST_LINE_RE.test(lines[lineIndex])) return content;
  lines.splice(lineIndex, 1);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd();
}
