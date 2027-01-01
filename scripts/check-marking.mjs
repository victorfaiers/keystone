// AI marking calibration: measure the local-first marker and (with --live) the AI
// marker against teacher marks on a set of typical 2-, 4- and 6-mark answers.
//
//   node scripts/check-marking.mjs            offline: dataset checks + local marker
//   node scripts/check-marking.mjs --live     also calls the configured AI provider
//
// Live runs read OMNIROUTE_BASE_URL, OMNIROUTE_API_KEY and OMNIROUTE_MODEL from the
// environment or .env. Secrets are never printed.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'web', 'package.json'));
let esbuild;
try {
  esbuild = require('esbuild');
} catch (error) {
  console.error('Could not load esbuild from web/node_modules. Run "npm run setup" first.');
  console.error(String(error?.message || error));
  process.exit(1);
}

const live = process.argv.includes('--live');
const entry = join(tmpdir(), `keystone-marking-entry-${process.pid}.ts`);
const outfile = join(tmpdir(), `keystone-marking-${process.pid}.mjs`);

let mod;
try {
  writeFileSync(
    entry,
    [
      `export { MARKING_CALIBRATION_CASES } from ${JSON.stringify(join(root, 'web', 'src', 'data', 'markingCalibration.ts'))};`,
      `export { localMarkQuestion, localResultFor } from ${JSON.stringify(join(root, 'web', 'src', 'autoMark.ts'))};`,
      `export { buildMarkingMessages, MARKING_PROMPT_VERSION } from ${JSON.stringify(join(root, 'web', 'src', 'marking.ts'))};`,
    ].join('\n'),
  );
  await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    outfile,
    logLevel: 'silent',
    // The browser-only parts of core.ts are imported by marking.ts but are not called here.
    define: { 'import.meta.env': '{}' },
  });
  mod = await import(pathToFileURL(outfile).href);
} catch (error) {
  console.error('Could not bundle the marking modules for calibration:', error?.message || error);
  process.exitCode = 1;
} finally {
  rmSync(entry, { force: true });
  rmSync(outfile, { force: true });
}
if (!mod) process.exit(1);

const { MARKING_CALIBRATION_CASES: cases, localMarkQuestion, localResultFor, buildMarkingMessages, MARKING_PROMPT_VERSION } = mod;

// ----------------------------- dataset validation -----------------------------
const errors = [];
const ids = new Set();
const boards = new Set();
const markSlots = new Set();
for (const c of cases) {
  if (ids.has(c.id)) errors.push(`Duplicate case id: ${c.id}`);
  ids.add(c.id);
  boards.add(c.board);
  markSlots.add(`${c.board}:${c.marks}`);
  if (!['AQA', 'Edexcel', 'OCR', 'Eduqas'].includes(c.board)) errors.push(`${c.id}: unknown board ${c.board}`);
  if (![2, 4, 6].includes(c.marks)) errors.push(`${c.id}: marks must be 2, 4 or 6`);
  if (!c.question || c.question.marks !== c.marks) errors.push(`${c.id}: question.marks does not match marks (${c.marks})`);
  const sum = (c.question?.markScheme || []).reduce((n, p) => n + p.mark, 0);
  if (sum !== c.marks) errors.push(`${c.id}: mark scheme adds to ${sum}, expected ${c.marks}`);
  if (!Number.isInteger(c.teacherMarks) || c.teacherMarks < 0 || c.teacherMarks > c.marks) errors.push(`${c.id}: teacherMarks ${c.teacherMarks} is out of range`);
  if (!c.teacherNote?.trim()) errors.push(`${c.id}: missing teacherNote`);
  if (!c.question?.markScheme?.every((p) => p.text?.trim() && Number.isInteger(p.mark) && p.mark > 0)) errors.push(`${c.id}: invalid mark scheme point`);
}
for (const board of ['AQA', 'Edexcel', 'OCR', 'Eduqas']) {
  for (const marks of [2, 4, 6]) {
    if (!markSlots.has(`${board}:${marks}`)) errors.push(`Calibration set is missing a ${marks}-mark case for ${board}`);
  }
}
if (cases.length < 16) errors.push(`Calibration set needs at least 16 cases (has ${cases.length}).`);
if (errors.length) {
  console.error(`Calibration set FAILED validation (${errors.length} errors):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

const pct = (n, d) => (d > 0 ? `${Math.round((n / d) * 100)}%` : '—');
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
function metrics(rows) {
  const diffs = rows.map((r) => r.given - r.teacher);
  return {
    n: rows.length,
    exact: diffs.filter((d) => d === 0).length,
    within1: diffs.filter((d) => Math.abs(d) <= 1).length,
    mae: mean(diffs.map((d) => Math.abs(d))),
    bias: mean(diffs),
  };
}
const fmtMetrics = (m) =>
  `n=${m.n} · exact ${m.exact}/${m.n} (${pct(m.exact, m.n)}) · within 1 mark ${m.within1}/${m.n} (${pct(m.within1, m.n)}) · MAE ${m.mae.toFixed(2)} · mean bias ${m.bias >= 0 ? '+' : ''}${m.bias.toFixed(2)}`;

// ----------------------------- offline local-first marker -----------------------------
const localRows = [];
for (const c of cases) {
  const local = localMarkQuestion(c.question, c.answer);
  const result = localResultFor(c.question, local);
  localRows.push({
    id: c.id,
    board: c.board,
    marks: c.marks,
    quality: c.quality,
    teacher: c.teacherMarks,
    localEarned: result.total,
    decided: local.decided,
    method: local.decided ? 'local' : 'needs AI',
    missing: local.missing.length,
    reason: local.reason,
  });
}
const decided = localRows.filter((r) => r.decided);
const localMetrics = metrics(decided.map((r) => ({ given: r.localEarned, teacher: r.teacher })));
const needsAi = cases.length - decided.length;

console.log(`AI marking calibration · prompt ${MARKING_PROMPT_VERSION} · ${cases.length} cases across ${boards.size} boards`);
console.log('\nLocal-first marker (settled without AI):');
for (const r of localRows) {
  console.log(
    `  ${r.id.padEnd(26)} ${r.board.padEnd(8)} ${String(r.marks)}m ${r.quality.padEnd(8)} teacher ${r.teacher}  local ${r.localEarned}  ${r.method}${r.decided && r.localEarned !== r.teacher ? '  <-- differs' : ''}`,
  );
}
console.log(`  ${fmtMetrics(localMetrics)} · ${needsAi} case(s) need the AI marker`);

// ----------------------------- live AI marker -----------------------------
function readEnvFile() {
  const out = {};
  const file = join(root, '.env');
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    out[m[1]] = value;
  }
  return out;
}

function extractJson(text) {
  const cleaned = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI reply did not contain JSON.');
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function liveMark(c, env) {
  const base = (env.OMNIROUTE_BASE_URL || '').trim().replace(/\/+$/, '');
  const key = (env.OMNIROUTE_API_KEY || '').trim();
  const model = (env.OMNIROUTE_MODEL || '').trim() || 'auto';
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const messages = buildMarkingMessages(c.question, c.answer, 'not given', c.board);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, temperature: 0.1, max_tokens: 900, stream: false }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const text = (await res.text().catch(() => '')).slice(0, 240).replace(/\s+/g, ' ');
      throw new Error(`AI provider returned HTTP ${res.status}${text ? `: ${text}` : ''}`);
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content ?? data?.content ?? '';
    const parsed = extractJson(content);
    const rawPoints = Array.isArray(parsed.points) ? parsed.points : [];
    let total = 0;
    const awards = c.question.markScheme.map((p, i) => {
      const found = rawPoints.find((item) => Number(item?.index) === i);
      const requested = Number(found?.awarded ?? 0);
      const awarded = Math.max(0, Math.min(p.mark, Number.isFinite(requested) ? Math.round(requested) : 0));
      total += awarded;
      return awarded;
    });
    total = Math.min(c.marks, total);
    return { total: Math.round(total), awards, model, raw: content };
  } finally {
    clearTimeout(timer);
  }
}

let liveSection = '';
let liveRan = false;
let liveGateFailed = false;
if (live) {
  const fileEnv = readEnvFile();
  const env = {
    OMNIROUTE_BASE_URL: process.env.OMNIROUTE_BASE_URL || fileEnv.OMNIROUTE_BASE_URL || '',
    OMNIROUTE_API_KEY: process.env.OMNIROUTE_API_KEY || fileEnv.OMNIROUTE_API_KEY || '',
    OMNIROUTE_MODEL: process.env.OMNIROUTE_MODEL || fileEnv.OMNIROUTE_MODEL || '',
  };
  if (!env.OMNIROUTE_BASE_URL || !env.OMNIROUTE_API_KEY) {
    console.warn('\nLive run skipped: OMNIROUTE_BASE_URL and OMNIROUTE_API_KEY are not set (checked the environment and .env).');
    liveSection = 'Not run: `OMNIROUTE_BASE_URL` / `OMNIROUTE_API_KEY` were not configured.';
  } else {
    console.log(`\nLive AI marking (${env.OMNIROUTE_MODEL || 'auto'})…`);
    const liveRows = [];
    const failures = [];
    let usedModel = env.OMNIROUTE_MODEL || 'auto';
    for (const c of cases) {
      try {
        const out = await liveMark(c, env);
        usedModel = out.model || usedModel;
        liveRows.push({ ...c, given: out.total, awards: out.awards });
        console.log(`  ${c.id.padEnd(26)} teacher ${c.teacherMarks}  AI ${out.total}${out.total !== c.teacherMarks ? '  <-- differs' : ''}  [${out.awards.join(',')}]`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push({ id: c.id, message });
        console.log(`  ${c.id.padEnd(26)} ERROR ${message}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
    if (liveRows.length) {
      liveRan = true;
      const lm = metrics(liveRows.map((r) => ({ given: r.given, teacher: r.teacherMarks })));
      const offByMoreThanOne = liveRows.filter((r) => Math.abs(r.given - r.teacherMarks) > 1).length;
      if (failures.length > 0 || offByMoreThanOne > 0) liveGateFailed = true;
      console.log(`  ${fmtMetrics(lm)}`);
      const lines = [
        '## Live AI marking',
        '',
        `Run: ${new Date().toISOString()} · prompt \`${MARKING_PROMPT_VERSION}\` · model \`${usedModel}\` · answered ${liveRows.length}/${cases.length} case(s)`,
        '',
        `**${fmtMetrics(lm)}**`,
        '',
        '| Case | Board | Marks | Quality | Teacher | AI | Difference | Points awarded |',
        '| --- | --- | --- | --- | --- | --- | --- | --- |',
        ...liveRows.map(
          (r) => `| ${r.id} | ${r.board} | ${r.marks} | ${r.quality} | ${r.teacherMarks} | ${r.given} | ${r.given - r.teacherMarks >= 0 ? '+' : ''}${r.given - r.teacherMarks} | ${r.awards.join('/')} |`,
        ),
      ];
      if (failures.length) {
        lines.push('', `Failures (${failures.length}):`, ...failures.map((f) => `- ${f.id}: ${f.message}`));
      }
      liveSection = lines.join('\n');
    } else {
      const firstError = failures[0]?.message || 'no response';
      console.warn(`\nLive run failed for every case: ${firstError}`);
      liveGateFailed = true;
      liveSection = `Live run failed on ${new Date().toISOString()}: ${firstError}`;
    }
  }
}

// ----------------------------- write the report -----------------------------
const docPath = join(root, 'docs', 'marking-calibration.md');
let previousLive = '';
if (!live && existsSync(docPath)) {
  // Keep the last live run when only refreshing the offline numbers.
  const old = readFileSync(docPath, 'utf8');
  const at = old.indexOf('## Live AI marking');
  if (at >= 0) previousLive = old.slice(at).trim();
}
const liveBody = live
  ? liveSection
  : previousLive.replace(/^## Live AI marking\s*/, '').replace(/\n## How to use this[\s\S]*$/, '').trim() || 'Not run yet. Run `node scripts/check-marking.mjs --live` with the AI provider configured.';
const doc = [
  '# AI marking calibration',
  '',
  'This report is generated by `node scripts/check-marking.mjs` (add `--live` to call the',
  'configured AI provider). It compares marks against strict teacher marks on a set of',
  'typical 2-, 4- and 6-mark GCSE answers for AQA, Edexcel, OCR and Eduqas.',
  '',
  `- Prompt version: \`${MARKING_PROMPT_VERSION}\``,
  `- Calibration set: \`web/src/data/markingCalibration.ts\` (${cases.length} cases across ${boards.size} boards; 2-, 4- and 6-mark questions)`,
  `- Offline report generated: ${new Date().toISOString()}`,
  '',
  '## Offline local-first marker',
  '',
  'Keystone checks an answer against the mark scheme locally before it ever asks the AI.',
  'These are the cases where the local check settled the mark without AI.',
  '',
  `**${fmtMetrics(localMetrics)}** · ${needsAi} case(s) need the AI marker`,
  '',
  '| Case | Board | Marks | Quality | Teacher | Local | Method | Note |',
  '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ...localRows.map((r) => `| ${r.id} | ${r.board} | ${r.marks} | ${r.quality} | ${r.teacher} | ${r.localEarned} | ${r.method} | ${r.reason.replace(/\|/g, '/')} |`),
  '',
  '## Live AI marking',
  '',
  liveBody,
  '',
  '## How to use this',
  '',
  '1. Run `node scripts/check-marking.mjs` after any change to the marking prompt or the local marker.',
  '2. Run `node scripts/check-marking.mjs --live` with `OMNIROUTE_BASE_URL`, `OMNIROUTE_API_KEY` and `OMNIROUTE_MODEL` set to measure the AI itself.',
  '3. A case where the AI is more than one mark away from the teacher mark is a prompt or mark-scheme problem to fix before release.',
].join('\n');
writeFileSync(docPath, `${doc}\n`);
console.log(`\nWrote docs/marking-calibration.md`);

// Offline calibration should be exact on every case the local marker settles alone.
// If this fails, fix the marker or the case; do not lower the bar.
if (live) {
  if (liveGateFailed) {
    console.error('Calibration FAILED: a live AI case was more than one mark away from the teacher mark, or the AI did not answer.');
    process.exitCode = 1;
  } else if (liveRan) {
    console.log('Calibration complete.');
  } else {
    console.warn('Live calibration was not run: no AI provider configured.');
  }
} else {
  if (localMetrics.exact !== localMetrics.n) {
    console.error(`Calibration FAILED: the local marker matched the teacher on ${localMetrics.exact}/${localMetrics.n} settled case(s).`);
    process.exitCode = 1;
  } else if (needsAi === 0) {
    console.log('Calibration complete (all cases settled locally).');
  } else {
    console.log('Calibration complete. Run with --live to measure the AI marker on the remaining cases.');
  }
}
