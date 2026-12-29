// Small CSV/TSV helpers for card export and import (RFC 4180 quoting, auto delimiter).

/** Parse CSV or TSV text into rows. Detects comma vs tab from the first non-empty line. */
export function parseDelimited(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const firstLine = src.split('\n').find((line) => line.trim() !== '') || '';
  let tabs = 0;
  let commas = 0;
  let inQuotes = false;
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch === '\t') tabs += 1;
    else if (!inQuotes && ch === ',') commas += 1;
  }
  const delim = tabs > commas ? '\t' : commas > 0 ? ',' : '\t';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === delim) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

/** True when the first non-empty line contains a tab outside quotes (a real TSV file, not a CSV with a quoted tab). */
export function hasUnquotedTab(text: string): boolean {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/).find((line) => line.trim() !== '') || '';
  let inQuotes = false;
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === '\t' && !inQuotes) return true;
  }
  return false;
}

const isHeaderRow = (row: string[]): boolean => {
  const first = (row[0] || '').trim().toLowerCase().replace(/^\uFEFF/, '');
  return first === 'front' || first === 'question' || first === 'q' || first.startsWith('#');
};

/** Convert CSV rows (Front, Back, Tags) into the TSV text the card importer expects. */
export function csvToTsv(text: string): string {
  const rows = parseDelimited(text);
  const clean = (value: string) => value.replace(/\t/g, ' ').replace(/\n+/g, '<br>').trim();
  const lines: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (i === 0 && isHeaderRow(row)) continue;
    if ((row[0] || '').trim().startsWith('#')) continue;
    const front = clean(row[0] || '');
    const back = clean(row[1] || '');
    const tags = clean(row[2] || '');
    if (!front) continue;
    lines.push(`${front}\t${back}\t${tags}`);
  }
  return lines.join('\n');
}

function csvCell(value: string): string {
  const v = value.replace(/\r\n?/g, '\n');
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Build an Excel/Anki-friendly CSV with Front, Back and Tags columns. */
export function cardsToCsv(cards: { front: string; back: string; tags: string[] }[]): string {
  const lines = ['Front,Back,Tags'];
  for (const card of cards) {
    lines.push([card.front, card.back, card.tags.join(' ')].map(csvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}
