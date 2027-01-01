// Fill the content totals in README.md and web/landing.html from the study data.
//
// The numbers come straight from runContentCheck() in web/src/data/selfcheck.ts,
// so the first page and the README can never drift from what actually ships.
// Runs at build time (scripts/setup.sh), after the content check (check-content.mjs)
// and by hand: `node scripts/sync-content-stats.mjs [--check]`.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const webPkg = join(root, 'web', 'package.json');
const require = createRequire(webPkg);
let esbuild;
try {
  esbuild = require('esbuild');
} catch (error) {
  console.error('Could not load esbuild from web/node_modules. Run "npm run setup" first.');
  console.error(String(error?.message || error));
  process.exit(1);
}

const checkOnly = process.argv.includes('--check');
const entry = join(tmpdir(), `keystone-content-stats-entry-${process.pid}.ts`);
const outfile = join(tmpdir(), `keystone-content-stats-${process.pid}.mjs`);

let report;
let optionSubjects = 0;
try {
  // A tiny entry that exposes the content check and the option-subject list.
  // Importing selfcheck.ts runs its own console report, so hush it for this read.
  writeFileSync(
    entry,
    [
      `export { runContentCheck } from ${JSON.stringify(join(root, 'web', 'src', 'data', 'selfcheck.ts'))};`,
      `export { OPTION_CONTENT } from ${JSON.stringify(join(root, 'web', 'src', 'data', 'optionSubjects.ts'))};`,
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
  });
  const originalLog = console.log;
  console.log = () => {};
  let mod;
  try {
    mod = await import(pathToFileURL(outfile).href);
  } finally {
    console.log = originalLog;
  }
  report = mod.runContentCheck();
  optionSubjects = mod.OPTION_CONTENT?.ragSubjects?.length || 0;
  if (!report || !report.stats) throw new Error('The content check returned no stats.');
  if (report.errors?.length) {
    console.error(`Content check reports ${report.errors.length} error(s):`);
    for (const e of report.errors.slice(0, 10)) console.error(`  - ${e}`);
    process.exit(1);
  }
} catch (error) {
  console.error('Could not read the content totals:', error?.message || error);
  process.exitCode = 1;
} finally {
  rmSync(entry, { force: true });
  rmSync(outfile, { force: true });
}

if (!report) process.exit(1);

const fmt = (n) => new Intl.NumberFormat('en-GB').format(n);
const stats = {
  subjects: fmt(report.stats.subjects),
  ragRows: fmt(report.stats.ragRows),
  topics: fmt(report.stats.topics),
  ko: fmt(report.stats.ko),
  questions: fmt(report.stats.questions),
  optionSubjects: fmt(optionSubjects || Math.max(0, report.stats.subjects - 11)),
};
console.log(
  `Content data: ${stats.subjects} subjects (${stats.optionSubjects} option), ${stats.ragRows} RAG rows, ${stats.topics} topics, ${stats.ko} organisers, ${stats.questions} questions.`,
);

/** Each file gets a list of [name, regex, replacement] rules. */
const files = [
  {
    path: 'README.md',
    rules: [
      [
        'RAG totals',
        /(\*\*RAG \(Red \/ Amber \/ Green\) tracking\*\* — )[\d,]+ subjects and [\d,]+ subtopics across [\d,]+(\r?\n)  topics/,
        `$1${stats.subjects} subjects and ${stats.ragRows} subtopics across ${stats.topics}$2  topics`,
      ],
      ['option subject count', /plus \d+ more GCSE option subjects/, `plus ${stats.optionSubjects} more GCSE option subjects`],
      [
        'organiser total',
        /(\*\*Knowledge organisers, search and retrieval-augmented AI\*\* — )[\d,]+ organisers/,
        `$1${stats.ko} organisers`,
      ],
      [
        'question total and subjects',
        /(\*\*Exam practice\*\* — )[\d,]+ original exam-style questions with mark schemes across all(\r?\n)  [\d,]+ subjects/,
        `$1${stats.questions} original exam-style questions with mark schemes across all$2  ${stats.subjects} subjects`,
      ],
      [
        'current total line',
        /Current total: [\d,]+ subjects, [\d,]+ RAG rows, [\d,]+ topics, [\d,]+\s+knowledge organisers and [\d,]+ practice questions \(\d+ option subjects\)\./,
        `Current total: ${stats.subjects} subjects, ${stats.ragRows} RAG rows, ${stats.topics} topics, ${stats.ko} knowledge organisers and ${stats.questions} practice questions (${stats.optionSubjects} option subjects).`,
      ],
    ],
  },
  {
    path: 'web/landing.html',
    rules: [
      [
        'RAG totals',
        /[\d,]+ RAG rows across [\d,]+ subjects and [\d,]+ topics/,
        `${stats.ragRows} RAG rows across ${stats.subjects} subjects and ${stats.topics} topics`,
      ],
      [
        'question total and subjects',
        /[\d,]+ original exam-style questions across [\d,]+ subjects/,
        `${stats.questions} original exam-style questions across ${stats.subjects} subjects`,
      ],
      ['organiser total', /[\d,]+ organisers for AQA, Edexcel, OCR and Eduqas/, `${stats.ko} organisers for AQA, Edexcel, OCR and Eduqas`],
      [
        'subject count',
        /appear automatically — [\d,]+\s+subjects,/,
        `appear automatically — ${stats.subjects}\n                subjects,`,
      ],
      ['more options count', /\+ \d+ more GCSE options/, `+ ${stats.optionSubjects} more GCSE options`],
    ],
  },
];

let stale = 0;
let changedFiles = 0;
for (const file of files) {
  const full = join(root, file.path);
  const before = readFileSync(full, 'utf8');
  let text = before;
  for (const [name, pattern, replacement] of file.rules) {
    if (!pattern.test(text)) {
      console.error(`${file.path}: could not find the "${name}" wording to update. Check the README/landing text.`);
      stale += 1;
      continue;
    }
    text = text.replace(pattern, replacement);
  }
  if (text !== before) {
    if (checkOnly) {
      console.error(`${file.path}: content totals are out of date. Run "node scripts/sync-content-stats.mjs".`);
      stale += 1;
    } else {
      writeFileSync(full, text);
      changedFiles += 1;
      console.log(`${file.path}: updated content totals.`);
    }
  }
}

if (stale > 0) {
  process.exit(1);
}
if (checkOnly) {
  console.log('README.md and web/landing.html match the content data.');
} else if (changedFiles === 0) {
  console.log('README.md and web/landing.html already match the content data.');
}
