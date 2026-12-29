// Import a student's own past paper and mark scheme. Accepts text, Markdown,
// JSON and text-based PDFs, then turns the content into editable questions.
import { inflateSync, unzlibSync } from 'fflate';
import type { MarkPoint, PaperQuestion } from './data/schema';

export type DraftType = PaperQuestion['type'];

export interface DraftQuestion {
  key: string;
  type: DraftType;
  question: string;
  marks: number;
  /** One mark-scheme point per line. Optional [n] or (n) prefix sets its value. */
  scheme: string;
  /** Matching pairs, one per line as left => right. */
  pairs: string;
  guidance: string;
}

export interface ImportDraft {
  title: string;
  subjectId: string;
  board: string;
  year: string;
  sourceUrl: string;
  questions: DraftQuestion[];
  warnings: string[];
  rawText: string;
  fileName: string;
  /** Set when editing an already imported paper. */
  editingId?: string;
}

export function blankDraftQuestion(index = 0): DraftQuestion {
  return {
    key: `dq-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'short',
    question: '',
    marks: 1,
    scheme: '[1] ',
    pairs: '',
    guidance: '',
  };
}

export function blankImportDraft(subjectId: string): ImportDraft {
  return {
    title: '',
    subjectId,
    board: '',
    year: '',
    sourceUrl: '',
    questions: [],
    warnings: [],
    rawText: '',
    fileName: '',
    editingId: '',
  };
}

// ---------------------------------------------------------------------------
// PDF text extraction (text-based PDFs; no OCR for scanned pages)
// ---------------------------------------------------------------------------

function decodePdfLiteral(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch !== '\\') {
      out += ch;
      continue;
    }
    i += 1;
    const next = raw[i];
    if (next === undefined) break;
    if (next === 'n') out += '\n';
    else if (next === 'r') out += '\r';
    else if (next === 't') out += '\t';
    else if (next === 'b') out += '\b';
    else if (next === 'f') out += '\f';
    else if (next === '(' || next === ')' || next === '\\') out += next;
    else if (next >= '0' && next <= '7') {
      let oct = next;
      while (oct.length < 3 && raw[i + 1] >= '0' && raw[i + 1] <= '7') {
        i += 1;
        oct += raw[i];
      }
      out += String.fromCharCode(parseInt(oct, 8));
    } else if (next === '\n') {
      /* line continuation */
    } else {
      out += next;
    }
  }
  return out;
}

function extractFromContentStream(content: string): string {
  const pieces: string[] = [];
  const blocks = content.match(/BT[\s\S]*?ET/g) || [content];
  for (const block of blocks) {
    let line = '';
    const token = /\((?:\\[\s\S]|[^\\)])*\)\s*(?:Tj|'|")|\[(?:\\[\s\S]|[^\]])*\]\s*TJ|(?:T\*|Td|TD|ET)/g;
    let match: RegExpExecArray | null;
    while ((match = token.exec(block))) {
      const text = match[0];
      if (/^(T\*|Td|TD|ET)/.test(text)) {
        if (line.trim()) pieces.push(line.trim());
        line = '';
        continue;
      }
      const literals = text.match(/\((?:\\[\s\S]|[^\\)])*\)/g) || [];
      for (const lit of literals) {
        line += decodePdfLiteral(lit.slice(1, -1));
      }
    }
    if (line.trim()) pieces.push(line.trim());
  }
  return pieces.join('\n');
}

export function extractPdfText(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const latin = new TextDecoder('latin1').decode(bytes);
  let cursor = 0;
  const chunks: string[] = [];
  let sawStream = false;
  while (cursor < latin.length) {
    const start = latin.indexOf('stream', cursor);
    if (start < 0) break;
    const end = latin.indexOf('endstream', start + 6);
    if (end < 0) break;
    cursor = end + 9;
    if (latin.slice(Math.max(0, start - 3), start).includes('end')) continue;
    let dataStart = start + 6;
    if (latin[dataStart] === '\r') dataStart += 1;
    if (latin[dataStart] === '\n') dataStart += 1;
    let dataEnd = end;
    while (dataEnd > dataStart && (latin[dataEnd - 1] === '\n' || latin[dataEnd - 1] === '\r')) dataEnd -= 1;
    const raw = bytes.slice(dataStart, dataEnd);
    if (raw.length === 0) continue;
    sawStream = true;
    let decoded = '';
    try {
      decoded = new TextDecoder('latin1').decode(unzlibSync(raw));
    } catch {
      try {
        decoded = new TextDecoder('latin1').decode(inflateSync(raw));
      } catch {
        decoded = new TextDecoder('latin1').decode(raw);
      }
    }
    if (decoded.includes('BT') && (decoded.includes('Tj') || decoded.includes('TJ'))) {
      const text = extractFromContentStream(decoded);
      if (text.trim()) chunks.push(text);
    }
  }
  if (!sawStream) throw new Error('That file has no readable PDF streams.');
  const text = chunks
    .join('\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (text.replace(/\s/g, '').length < 20) {
    throw new Error('No selectable text was found. Scanned PDFs need copying and pasting as text.');
  }
  return text;
}

// ---------------------------------------------------------------------------
// Text and Markdown parsing
// ---------------------------------------------------------------------------

function cleanLine(line: string): string {
  return line.replace(/\r/g, '').replace(/\u00a0/g, ' ').replace(/[ \t]+$/g, '');
}

function detectInteraction(text: string, marks: number, typeHint?: string): DraftType {
  const lower = text.toLowerCase();
  if (typeHint && ['short', 'calculate', 'explain', 'extended', 'source', 'essay'].includes(typeHint)) {
    return typeHint as DraftType;
  }
  if (/(draw one line|match each|connect each|match the|draw lines)/i.test(lower)) return 'short';
  if (marks >= 16) return 'essay';
  if (marks >= 10 && /(essay|write (a|an|about)|discuss|evaluate|how far|to what extent|assess|argue|do you agree)/i.test(lower)) return 'essay';
  if (marks >= 8 && /(explain|describe|analyse|analyze|compare|contrast|examine|justify)/i.test(lower) && /(english|history|literature|source|poem|extract|play|novel|essay)/i.test(lower)) return 'essay';
  if (/^(calculate|work out|find the value|solve)\b/i.test(lower)) return 'calculate';
  if (/(explain|why|give reasons|describe how)/i.test(lower) && marks >= 4) return 'explain';
  if (marks >= 6) return 'extended';
  return 'short';
}

function extractPairs(text: string): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const pairs: string[] = [];
  for (const line of lines) {
    const arrow = line.match(/^(.+?)\s*(?:=>|->|—|–|\|)\s*(.+)$/);
    if (arrow) {
      pairs.push(`${arrow[1].trim()} => ${arrow[2].trim()}`);
      continue;
    }
    const cols = line.split(/\t|\s{3,}|\.{3,}/).map((s) => s.trim()).filter(Boolean);
    if (cols.length === 2 && cols[0].length < 80 && cols[1].length < 80) {
      pairs.push(`${cols[0]} => ${cols[1]}`);
    }
  }
  return pairs.length >= 2 ? pairs.join('\n') : '';
}

interface RawQuestion {
  number: number;
  text: string;
  marks: number;
}

function parseQuestionSegments(text: string): RawQuestion[] {
  const lines = text.split('\n').map(cleanLine);
  const markers: { num: number; line: number; rest: string }[] = [];
  let expected = 1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const m = line.match(/^(?:question\s+)?(\d{1,2})\s*(?:[\.\):]|\s)\s*(.*)$/i);
    if (m) {
      const num = parseInt(m[1], 10);
      if (num === expected && (m[2].trim().length > 0 || line.length < 14)) {
        markers.push({ num, line: i, rest: m[2].trim() });
        expected += 1;
      }
      continue;
    }
    const qOnly = line.match(/^question\s+(\d{1,2})\s*$/i);
    if (qOnly && parseInt(qOnly[1], 10) === expected) {
      markers.push({ num: expected, line: i, rest: '' });
      expected += 1;
    }
  }
  if (markers.length === 0) {
    // No numbered questions: treat the whole text as one question.
    const marks = findMarks(text) || 1;
    return [{ number: 1, text: text.trim(), marks }];
  }
  const out: RawQuestion[] = [];
  for (let i = 0; i < markers.length; i += 1) {
    const start = markers[i];
    const endLine = i + 1 < markers.length ? markers[i + 1].line : lines.length;
    const body = [start.rest, ...lines.slice(start.line + 1, endLine)].join('\n').trim();
    if (!body) continue;
    const marks = findMarks(body) || 1;
    out.push({ number: start.num, text: body, marks });
  }
  return out;
}

function findMarks(text: string): number {
  const patterns = [/\[(\d{1,2})\s*marks?\]/gi, /\((\d{1,2})\s*marks?\)/gi, /(\d{1,2})\s*marks?\s*$/gim];
  let found = 0;
  for (const pattern of patterns) {
    let m: RegExpExecArray | null;
    while ((m = pattern.exec(text))) found = Math.max(found, parseInt(m[1], 10) || 0);
  }
  return found;
}

function removeMarksTags(text: string): string {
  return text
    .replace(/\[\s*\d{1,2}\s*marks?\s*\]/gi, '')
    .replace(/\(\s*\d{1,2}\s*marks?\s*\)/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseSchemeLines(segment: string, questionMarks: number): MarkPoint[] {
  const rawLines = segment
    .split('\n')
    .map((l) => cleanLine(l).trim())
    .filter(Boolean);
  const lines = rawLines.filter((line) => {
    if (/^(mark scheme|marking guidance|answers?|question|part|guidance|additional guidance|notes?|total|marks?)$/i.test(line)) return false;
    if (/^(question\s+\d+|q\d+)\b/i.test(line) && line.length < 28) return false;
    if (/^(page\s+\d+|©|copyright)/i.test(line)) return false;
    return line.length > 1;
  });
  if (lines.length === 0) {
    return [{ mark: Math.max(1, questionMarks), text: 'Add the official mark scheme points here.' }];
  }
  const points: MarkPoint[] = [];
  for (const line of lines) {
    const cleaned = line.replace(/^[-•✓✔*]\s*/, '').replace(/^\d{1,2}[\.\)]\s+/, '').trim();
    if (!cleaned) continue;
    let mark = 0;
    const prefix = cleaned.match(/^\[(\d{1,2})\]\s*(.+)$/);
    const suffix = cleaned.match(/^(.*?)\s*(?:\((\d{1,2})(?:\s*marks?)?\)|\[(\d{1,2})(?:\s*marks?)?\])\s*$/i);
    let text = cleaned;
    if (prefix) {
      mark = parseInt(prefix[1], 10);
      text = prefix[2].trim();
    } else if (suffix) {
      mark = parseInt(suffix[2] || suffix[3] || '1', 10);
      text = suffix[1].trim();
    }
    if (!text) continue;
    // A long paragraph under one mark point may hold several sentences. Keep it as one point.
    points.push({ mark: mark > 0 ? mark : 1, text });
  }
  if (points.length === 0) {
    return [{ mark: Math.max(1, questionMarks), text: 'Add the official mark scheme points here.' }];
  }
  const sum = points.reduce((n, p) => n + p.mark, 0);
  if (questionMarks > sum) {
    points.push({ mark: questionMarks - sum, text: 'Any other valid point from the mark scheme.' });
  } else if (questionMarks > 0 && sum > questionMarks) {
    // Keep the official wording but cap the total at the question's marks.
    let remaining = questionMarks;
    for (const point of points) {
      point.mark = Math.min(point.mark, Math.max(0, remaining));
      remaining -= point.mark;
    }
    return points.filter((p) => p.mark > 0);
  }
  return points;
}

function splitSchemeByQuestion(schemeText: string): Map<number, string> {
  const lines = schemeText.split('\n').map(cleanLine);
  const markers: { num: number; line: number }[] = [];
  let expected = 1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    const m = line.match(/^(?:question\s+|q)(\d{1,2})\b/i) || line.match(/^(\d{1,2})\s*[\.\)]\s+/);
    if (!m) continue;
    const num = parseInt(m[1], 10);
    if (num === expected) {
      markers.push({ num, line: i });
      expected += 1;
    }
  }
  const map = new Map<number, string>();
  if (markers.length === 0) return map;
  for (let i = 0; i < markers.length; i += 1) {
    const start = markers[i];
    const end = i + 1 < markers.length ? markers[i + 1].line : lines.length;
    map.set(start.num, lines.slice(start.line + 1, end).join('\n').trim());
  }
  return map;
}

export function parsePaperText(rawText: string, subjectId: string, fileName = ''): ImportDraft {
  const text = rawText.replace(/\r\n/g, '\n').trim();
  const draft = blankImportDraft(subjectId);
  draft.rawText = text;
  draft.fileName = fileName;
  if (text.length < 10) {
    draft.warnings.push('Add some paper text first.');
    return draft;
  }
  // Split paper and mark scheme at the clearest heading.
  const schemeHeading = /^(?:mark\s*scheme|marking\s*guidance|marking\s*scheme|answers?\s*(?:and|&)\s*mark\s*scheme|answers?)\s*:?\s*$/im;
  let paperPart = text;
  let schemePart = '';
  const heading = schemeHeading.exec(text);
  if (heading && heading.index > 20) {
    paperPart = text.slice(0, heading.index).trim();
    schemePart = text.slice(heading.index + heading[0].length).trim();
  } else {
    // Look for an inline "Mark scheme" heading on a line.
    const inline = text.search(/^[#*\s]*mark\s*scheme\b.*$/im);
    if (inline > 20) {
      const lineEnd = text.indexOf('\n', inline);
      paperPart = text.slice(0, inline).trim();
      schemePart = lineEnd > 0 ? text.slice(lineEnd + 1).trim() : '';
    }
  }
  const raws = parseQuestionSegments(paperPart);
  const schemeMap = schemePart ? splitSchemeByQuestion(schemePart) : new Map<number, string>();
  const warnings: string[] = [];
  if (!schemePart) warnings.push('No mark scheme heading was found. Placeholder mark points were added for you to edit.');
  draft.questions = raws.map((rq) => {
    let segment = schemeMap.get(rq.number) || '';
    if (!segment && schemePart && schemeMap.size === 0) {
      // Single scheme block: split lines evenly across questions if there is one question.
      if (raws.length === 1) segment = schemePart;
    }
    const schemePoints = parseSchemeLines(segment, rq.marks);
    const type = detectInteraction(rq.text, rq.marks);
    const questionText = removeMarksTags(rq.text);
    const pairs = type === 'short' && /(draw one line|match each|connect each|match the)/i.test(questionText) ? '' : '';
    return {
      ...blankDraftQuestion(draft.questions.length),
      type,
      question: questionText,
      marks: rq.marks,
      scheme: schemePoints.map((p) => `[${p.mark}] ${p.text}`).join('\n'),
      pairs,
      guidance: /(draw one line|match each|connect each|match the)/i.test(questionText)
        ? 'Tip: change this to a matching question and add pairs below, one per line as left => right.'
        : '',
    };
  });
  if (draft.questions.length === 0) {
    draft.questions = [blankDraftQuestion(0)];
    warnings.push('No numbered questions were detected. Edit the question below, or paste text with numbered questions (1., 2., …).');
  }
  // If mark scheme has one shared block and several questions, attach lines by total marks.
  if (schemePart && schemeMap.size === 0 && raws.length > 1) {
    const all = parseSchemeLines(schemePart, 0);
    let cursor = 0;
    raws.forEach((rq, idx) => {
      const picked: MarkPoint[] = [];
      let sum = 0;
      while (cursor < all.length && sum < rq.marks) {
        picked.push(all[cursor]);
        sum += all[cursor].mark;
        cursor += 1;
      }
      if (picked.length && draft.questions[idx]) {
        draft.questions[idx].scheme = picked.map((p) => `[${p.mark}] ${p.text}`).join('\n');
      }
    });
    if (cursor < all.length) warnings.push('Some mark scheme lines were not matched to a question. Check each scheme before saving.');
  }
  draft.warnings = warnings;
  return draft;
}

export function parsePaperJson(rawText: string, subjectId: string): ImportDraft {
  let data: unknown;
  try {
    data = JSON.parse(rawText);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  const draft = blankImportDraft(subjectId);
  draft.rawText = rawText;
  const root = Array.isArray(data) ? { questions: data } : (data as Record<string, unknown>);
  if (typeof root.title === 'string') draft.title = root.title;
  if (typeof root.subjectId === 'string') draft.subjectId = root.subjectId;
  if (typeof root.board === 'string') draft.board = root.board;
  if (typeof root.year === 'string' || typeof root.year === 'number') draft.year = String(root.year);
  if (typeof root.sourceUrl === 'string') draft.sourceUrl = root.sourceUrl;
  const list = Array.isArray(root.questions) ? root.questions : [];
  if (list.length === 0) throw new Error('The JSON has no "questions" array.');
  draft.questions = list.map((item, idx) => {
    const q = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const question = String(q.question ?? q.text ?? q.prompt ?? '').trim();
    const rawMarks = Array.isArray(q.markScheme) ? (q.markScheme as unknown[]) : [];
    const points: MarkPoint[] = rawMarks.map((p) => {
      if (typeof p === 'string') {
        const m = p.match(/^\[(\d{1,2})\]\s*(.+)$/);
        return m ? { mark: parseInt(m[1], 10), text: m[2] } : { mark: 1, text: p };
      }
      const obj = (p || {}) as Record<string, unknown>;
      return { mark: Math.max(1, Number(obj.mark ?? obj.marks ?? 1) || 1), text: String(obj.text ?? obj.point ?? '') };
    }).filter((p) => p.text);
    let marks = Math.max(0, Number(q.marks ?? 0) || points.reduce((n, p) => n + p.mark, 0));
    if (marks === 0) marks = points.reduce((n, p) => n + p.mark, 0) || 1;
    if (points.length === 0) points.push({ mark: marks, text: 'Add the official mark scheme points here.' });
    const sum = points.reduce((n, p) => n + p.mark, 0);
    if (sum < marks) points.push({ mark: marks - sum, text: 'Any other valid point from the mark scheme.' });
    let type: DraftType = detectInteraction(question, marks, typeof q.type === 'string' ? q.type : undefined);
    let pairsText = '';
    if (Array.isArray(q.pairs)) {
      type = 'short';
      pairsText = (q.pairs as unknown[])
        .map((p) => {
          const pair = (p || {}) as Record<string, unknown>;
          return `${String(pair.left ?? '')} => ${String(pair.right ?? '')}`;
        })
        .filter((l) => !l.startsWith(' =>'))
        .join('\n');
      if (pairsText) type = 'short';
    }
    return {
      ...blankDraftQuestion(idx),
      type,
      question,
      marks,
      scheme: points.map((p) => `[${p.mark}] ${p.text}`).join('\n'),
      pairs: pairsText,
      guidance: typeof q.guidance === 'string' ? q.guidance : '',
    };
  });
  return draft;
}

// ---------------------------------------------------------------------------
// Draft -> PaperQuestion
// ---------------------------------------------------------------------------

export function parseSchemeDraft(text: string, questionMarks: number): MarkPoint[] {
  const points: MarkPoint[] = [];
  for (const line of text.split('\n')) {
    const cleaned = line.trim();
    if (!cleaned) continue;
    const prefix = cleaned.match(/^\[(\d{1,2})\]\s*(.+)$/);
    const suffix = cleaned.match(/^(.*?)\s*(?:\((\d{1,2})(?:\s*marks?)?\)|\[(\d{1,2})(?:\s*marks?)?\])\s*$/i);
    let mark = 1;
    let body = cleaned;
    if (prefix) {
      mark = parseInt(prefix[1], 10) || 1;
      body = prefix[2].trim();
    } else if (suffix) {
      mark = parseInt(suffix[2] || suffix[3] || '1', 10) || 1;
      body = suffix[1].trim();
    }
    if (body && !/^\[\d{1,2}\]$/.test(body)) points.push({ mark, text: body });
  }
  if (points.length === 0) points.push({ mark: Math.max(1, questionMarks), text: 'Add the official mark scheme points here.' });
  let sum = points.reduce((n, p) => n + p.mark, 0);
  if (sum < questionMarks) {
    points.push({ mark: questionMarks - sum, text: 'Any other valid point from the mark scheme.' });
    sum = questionMarks;
  } else if (questionMarks > 0 && sum > questionMarks) {
    let left = questionMarks;
    for (const p of points) {
      p.mark = Math.min(p.mark, Math.max(0, left));
      left -= p.mark;
    }
    return points.filter((p) => p.mark > 0);
  }
  return points;
}

export function parsePairsDraft(text: string): { left: string; right: string }[] {
  const pairs: { left: string; right: string }[] = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^(.+?)\s*(?:=>|->|\|)\s*(.+)$/);
    if (m && m[1].trim() && m[2].trim()) pairs.push({ left: m[1].trim(), right: m[2].trim() });
  }
  return pairs;
}

export function draftsToQuestions(draft: ImportDraft, paperKey: string): PaperQuestion[] {
  const out: PaperQuestion[] = [];
  draft.questions.forEach((dq, index) => {
    const question = dq.question.trim();
    if (!question) return;
    const pairs = parsePairsDraft(dq.pairs);
    const isMatching = pairs.length >= 2 && (dq.type === 'short' || dq.type === 'essay') && /(draw one line|match|connect)/i.test(question);
    const points = parseSchemeDraft(dq.scheme, dq.marks);
    const total = Math.max(1, dq.marks, points.reduce((n, p) => n + p.mark, 0));
    const rawType: DraftType = isMatching ? 'short' : dq.type;
    out.push({
      id: `${paperKey}-q${index + 1}`,
      subjectId: draft.subjectId,
      paper: paperKey,
      topic: 'Imported paper',
      subtopic: draft.title || dq.question.slice(0, 40),
      marks: dq.marks || total,
      type: rawType,
      question,
      markScheme: points,
      guidance: dq.guidance.trim() || undefined,
      interaction: dq.type === 'essay' ? 'essay' : isMatching ? 'matching' : 'text',
      pairs: isMatching ? pairs : undefined,
      sourceLabel: [draft.board, draft.year, draft.title].filter(Boolean).join(' · ') || 'Imported paper',
      custom: true,
    });
  });
  return out;
}
