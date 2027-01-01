import '../styles/study-tools.css';
import type { App } from '../app';
import { esc, icon, plural } from '../ui';
import {
  CHECKLIST_SERIES, PAST_PAPER_SERIES, PAST_PAPER_YEARS, boardOptionsFor, doneKey, loadDonePapers, paperOptionsFor,
  pastPaperUrlFor, trackerSelection, trackerSubjectLabel, trackerSubjects, type DonePaper,
} from '../pastPapers';

function scoreLabel(p: DonePaper): string {
  if (p.score !== null && p.total !== null && p.total > 0) {
    const pct = Math.round((p.score / p.total) * 100);
    return `${p.score}/${p.total} · ${pct}%`;
  }
  if (p.score !== null) return `${p.score} marks`;
  return 'Score not added';
}

function toggleButtonAttrs(subjectId: string, board: string, year: number, series: string, paperId: string, paperTitle: string): string {
  return `data-action="pastpaper-toggle" data-subject-id="${esc(subjectId)}" data-board="${esc(board)}" data-year="${year}" data-series="${esc(series)}" data-paper-id="${esc(paperId)}" data-paper-title="${esc(paperTitle)}"`;
}

export function renderPastPapers(app: App): string {
  const sel = trackerSelection(app);
  const subjects = trackerSubjects(app);
  const subjectName = trackerSubjectLabel(app, sel.subjectId);
  const boards = boardOptionsFor(app, sel.subjectId, sel.board);
  const papers = paperOptionsFor(sel.subjectId, sel.board);
  const link = pastPaperUrlFor(sel.subjectId, sel.board);
  const all = loadDonePapers();
  const mine = all
    .filter((p) => p.subjectId === sel.subjectId && p.board === sel.board)
    .sort((a, b) => b.year - a.year || a.paperTitle.localeCompare(b.paperTitle) || a.series.localeCompare(b.series));
  const lookup = new Map(mine.map((p) => [doneKey(p.subjectId, p.board, p.year, p.series, p.paperId), p]));

  interface ChecklistRow {
    year: number;
    series: string;
    paperId: string;
    paperTitle: string;
    done?: DonePaper;
  }
  const checklist: ChecklistRow[] = [];
  for (const year of PAST_PAPER_YEARS) {
    for (const paper of papers) {
      checklist.push({
        year,
        series: CHECKLIST_SERIES,
        paperId: paper.id,
        paperTitle: paper.title,
        done: lookup.get(doneKey(sel.subjectId, sel.board, year, CHECKLIST_SERIES, paper.id)),
      });
    }
  }
  const unused = checklist.filter((row) => !row.done);
  const checklistDone = checklist.length - unused.length;
  const totalTracked = checklist.length;
  const pct = totalTracked > 0 ? Math.round((checklistDone / totalTracked) * 100) : 0;
  const yearsLabel = `${PAST_PAPER_YEARS[PAST_PAPER_YEARS.length - 1]}–${PAST_PAPER_YEARS[0]}`;

  const subjectOptions = subjects
    .map((id) => `<option value="${esc(id)}" ${id === sel.subjectId ? 'selected' : ''}>${esc(trackerSubjectLabel(app, id))}</option>`)
    .join('');
  const boardSelectOptions = boards
    .map((b) => `<option value="${esc(b)}" ${b === sel.board ? 'selected' : ''}>${esc(b)}</option>`)
    .join('');

  return `<div class="view pastpapers-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Practice · Past papers</p>
        <h1 class="view-title">Past paper tracker</h1>
        <p class="view-sub">Tick off the official papers you have sat, add your score, and see which papers are still unused — so you never repeat one by accident.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="go" data-route="practice">${icon('arrow-left')} Practice</button>
        <button type="button" class="btn btn-secondary" data-action="open-progress-tab" data-tab="timing">${icon('timer')} Timing report</button>
        <button type="button" class="btn btn-primary" data-action="go" data-route="papers">${icon('clipboard-check')} Practise online</button>
      </div>
    </header>

    <section class="pp-controls panel" aria-label="Choose subject and exam board">
      <label class="field pp-field">
        <span class="field-label">Subject</span>
        <select class="select" data-change="pastpaper-subject" aria-label="Subject for past paper tracker">${subjectOptions}</select>
      </label>
      <label class="field pp-field">
        <span class="field-label">Exam board</span>
        <select class="select" data-change="pastpaper-board" aria-label="Exam board for past paper tracker">${boardSelectOptions}</select>
      </label>
      <div class="pp-controls-actions">
        <a class="btn btn-secondary" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${icon('external-link')} Find official papers</a>
      </div>
    </section>

    <div class="pp-stats" aria-label="Tracker summary">
      <div class="pp-stat pp-stat-done">
        <span class="pp-stat-icon">${icon('check-check')}</span>
        <div><strong>${mine.length}</strong><small>${mine.length === 1 ? 'paper done' : 'papers done'}</small></div>
      </div>
      <div class="pp-stat pp-stat-unused">
        <span class="pp-stat-icon">${icon('file-text')}</span>
        <div><strong>${unused.length}</strong><small>still unused</small></div>
      </div>
      <div class="pp-stat">
        <span class="pp-stat-icon">${icon('calendar-days')}</span>
        <div><strong>${checklistDone}/${totalTracked}</strong><small>${CHECKLIST_SERIES} papers ticked</small></div>
      </div>
      <div class="pp-progress-wrap">
        <div class="pp-progress-head"><span>${esc(subjectName)} · ${esc(sel.board)}</span><b>${pct}% covered</b></div>
        <div class="pp-progress" role="img" aria-label="${pct}% of ${subjectName} ${sel.board} ${CHECKLIST_SERIES} papers ticked off"><span style="width:${pct}%"></span></div>
        <small>${yearsLabel} · ${plural(papers.length, 'paper')} per year</small>
      </div>
    </div>

    <section class="pp-section panel" aria-labelledby="pp-checklist-title">
      <div class="pp-section-head">
        <div>
          <h2 id="pp-checklist-title">Official paper checklist</h2>
          <p>${esc(subjectName)} · ${esc(sel.board)} · ${CHECKLIST_SERIES} series. Press a paper to tick it off when you have sat it. Press it again to mark it unused.</p>
        </div>
        <a class="pp-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(sel.board)} past papers ${icon('external-link')}</a>
      </div>
      <div class="pp-years">
        ${PAST_PAPER_YEARS.map((year) => `<div class="pp-year">
          <div class="pp-year-label"><strong>${year}</strong><small>${CHECKLIST_SERIES}</small></div>
          <div class="pp-year-papers">
            ${papers.map((paper) => {
              const rec = lookup.get(doneKey(sel.subjectId, sel.board, year, CHECKLIST_SERIES, paper.id));
              return `<button type="button" class="pp-paper-btn ${rec ? 'is-done' : ''}" ${toggleButtonAttrs(sel.subjectId, sel.board, year, CHECKLIST_SERIES, paper.id, paper.title)} aria-pressed="${rec ? 'true' : 'false'}">
                <span class="pp-tick">${icon(rec ? 'check' : 'plus')}</span>
                <span class="pp-paper-copy"><strong>${esc(paper.title)}</strong><small>${rec ? esc(scoreLabel(rec)) : 'Not done yet'}</small></span>
              </button>`;
            }).join('')}
          </div>
        </div>`).join('')}
      </div>
      <p class="pp-hint">${icon('info')} <span>Papers are grouped by the ${CHECKLIST_SERIES} exam series. Use the form below for November series papers or a paper you sat at school.</span></p>
    </section>

    <section class="pp-section panel" aria-labelledby="pp-done-title">
      <div class="pp-section-head">
        <div>
          <h2 id="pp-done-title">Papers you have done</h2>
          <p>${mine.length > 0 ? 'Add or fix a score so you can see progress over time.' : 'Tick a paper above, or add one you sat at school.'}</p>
        </div>
      </div>
      ${mine.length > 0 ? `<ul class="pp-done-list">
        ${mine.map((p) => `<li class="pp-done-item">
          <div class="pp-done-main">
            <span class="pp-done-tick">${icon('check')}</span>
            <div class="pp-done-copy"><strong>${p.year} · ${esc(p.series)} · ${esc(p.paperTitle)}</strong><small>${esc(scoreLabel(p))}</small></div>
          </div>
          <div class="pp-done-actions">
            <form class="pp-score-form" data-form="pastpaper-score">
              <input type="hidden" name="id" value="${esc(p.id)}" />
              <label class="pp-sr" for="pp-score-${esc(p.id)}">Score for ${p.year} ${esc(p.paperTitle)}</label>
              <input class="input pp-score-input" id="pp-score-${esc(p.id)}" type="number" name="score" min="0" step="1" inputmode="numeric" placeholder="Score" value="${p.score !== null ? p.score : ''}" />
              <span class="pp-of" aria-hidden="true">/</span>
              <label class="pp-sr" for="pp-total-${esc(p.id)}">Total marks for ${p.year} ${esc(p.paperTitle)}</label>
              <input class="input pp-score-input" id="pp-total-${esc(p.id)}" type="number" name="total" min="1" step="1" inputmode="numeric" placeholder="Total" value="${p.total !== null ? p.total : ''}" />
              <button type="submit" class="btn btn-secondary btn-sm">${icon('check')} Save score</button>
            </form>
            <button type="button" class="icon-btn bordered pp-delete" data-action="pastpaper-delete" data-id="${esc(p.id)}" aria-label="Remove ${p.year} ${esc(p.paperTitle)} from the tracker" title="Remove from tracker">${icon('trash-2')}</button>
          </div>
        </li>`).join('')}
      </ul>` : `<p class="pp-empty">${icon('file-text')} <span>No papers ticked yet for ${esc(subjectName)} (${esc(sel.board)}). Tick one in the checklist above or add a paper you sat at school.</span></p>`}
      <details class="pp-add-details">
        <summary>${icon('plus')} Add a paper you have done</summary>
        <form class="pp-add-form" data-form="pastpaper-add">
          <input type="hidden" name="subjectId" value="${esc(sel.subjectId)}" />
          <input type="hidden" name="board" value="${esc(sel.board)}" />
          <label class="field"><span class="field-label">Year</span>
            <select class="select" name="year">${PAST_PAPER_YEARS.map((y) => `<option value="${y}">${y}</option>`).join('')}</select>
          </label>
          <label class="field"><span class="field-label">Series</span>
            <select class="select" name="series">${PAST_PAPER_SERIES.map((s) => `<option value="${esc(s)}">${esc(s)}</option>`).join('')}</select>
          </label>
          <label class="field"><span class="field-label">Paper</span>
            <select class="select" name="paperId">${papers.map((p) => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select>
          </label>
          <label class="field"><span class="field-label">Score (optional)</span>
            <input class="input" type="number" name="score" min="0" step="1" inputmode="numeric" placeholder="e.g. 62" />
          </label>
          <label class="field"><span class="field-label">Out of (optional)</span>
            <input class="input" type="number" name="total" min="1" step="1" inputmode="numeric" placeholder="e.g. 100" />
          </label>
          <button type="submit" class="btn btn-primary">${icon('plus')} Add done paper</button>
        </form>
      </details>
    </section>

    <section class="pp-section panel" aria-labelledby="pp-unused-title">
      <div class="pp-section-head">
        <div>
          <h2 id="pp-unused-title">Still unused</h2>
          <p>${unused.length > 0 ? `${plural(unused.length, 'paper')} left for ${esc(subjectName)} (${esc(sel.board)}), newest first.` : 'Every tracked paper is ticked for this subject and board. Try another board or an older series.'}</p>
        </div>
      </div>
      ${unused.length > 0 ? `<div class="pp-unused-grid">
        ${unused.map((row) => `<div class="pp-unused-item">
          <div class="pp-unused-copy">
            <strong>${row.year} · ${esc(row.paperTitle)}</strong>
            <small>${esc(sel.board)} · ${esc(row.series)}</small>
          </div>
          <div class="pp-unused-actions">
            <button type="button" class="btn btn-secondary btn-sm" ${toggleButtonAttrs(sel.subjectId, sel.board, row.year, row.series, row.paperId, row.paperTitle)}>${icon('check')} Mark done</button>
            <a class="btn btn-ghost btn-sm" href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="Find ${row.year} ${esc(row.paperTitle)} on the ${esc(sel.board)} website">${icon('external-link')} Open</a>
          </div>
        </div>`).join('')}
      </div>` : `<p class="pp-empty">${icon('check-check')} <span>All ${totalTracked} tracked papers are done. Choose another subject or board above to plan the next set.</span></p>`}
    </section>

    <p class="pp-footnote">${icon('info')} Paper listings and links point to the exam board's official past paper pages, which open in a new tab. Keystone does not host official papers.</p>
  </div>`;
}

export default renderPastPapers;
