import type { App } from '../app';
import { PAPER_SUBJECTS } from '../data/paperSubjects';
import { esc, icon } from '../ui';

export function renderPaperImportModal(app: App): string {
  const draft = app.ui.papers.importDraft;
  if (!draft) return '';
  const editingId = draft.editingId || '';
  const typeOptions: { value: string; label: string }[] = [
    { value: 'short', label: 'Short answer' },
    { value: 'calculate', label: 'Calculate' },
    { value: 'explain', label: 'Explain' },
    { value: 'extended', label: 'Extended answer' },
    { value: 'source', label: 'Source question' },
    { value: 'essay', label: 'Essay (writing workspace)' },
  ];
  const subjectOptions = PAPER_SUBJECTS.map((s) => `<option value="${esc(s.id)}" ${draft.subjectId === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('');
  return `<div class="modal-backdrop" data-action="modal-backdrop">
    <div class="modal import-modal" role="dialog" aria-modal="true" aria-label="Import a past paper">
      <header class="modal-head">
        <div><p class="eyebrow">Import</p><h2>Your own past paper</h2></div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="Close import">${icon('x')}</button>
      </header>
      <form class="modal-form import-form" data-form="paper-import" novalidate>
        <input type="hidden" name="editingId" value="${esc(editingId)}" />
        <input type="hidden" name="qcount" value="${draft.questions.length}" />

        <section class="import-source">
          <div class="import-source-actions">
            <input type="file" id="paper-import-file" accept=".pdf,.txt,.md,.json,.csv,application/pdf,text/plain,application/json" hidden />
            <button type="button" class="btn btn-secondary" data-action="paper-import-pick" ${app.ui.papers.importBusy ? 'disabled' : ''}>${icon('file-up')} ${app.ui.papers.importBusy ? 'Reading file…' : 'Choose PDF, text or JSON'}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-action="paper-import-example">${icon('sparkles')} Load example</button>
            ${draft.fileName ? `<span class="import-file-name">${icon('file-text')} ${esc(draft.fileName)}</span>` : ''}
          </div>
          ${app.ui.papers.importFileError ? `<p class="form-error" role="alert">${esc(app.ui.papers.importFileError)}</p>` : ''}
          <label class="field-label" for="paper-import-raw">Or paste the paper and mark scheme</label>
          <textarea id="paper-import-raw" class="textarea mono import-raw" data-input="paper-import-raw" rows="5" placeholder="Paste numbered questions, then a Mark scheme heading and the mark points…" spellcheck="false">${esc(draft.rawText)}</textarea>
          <div class="import-parse-row">
            <button type="button" class="btn btn-secondary btn-sm" data-action="paper-import-parse">${icon('refresh-cw')} Parse text into questions</button>
            <span class="field-help">Looks for 1., 2., Question 1 and a “Mark scheme” section.</span>
          </div>
          ${draft.warnings.length ? `<ul class="import-warnings">${draft.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        </section>

        <section class="import-meta-grid">
          <label class="field"><span class="field-label">Paper title</span><input class="input" type="text" name="title" data-input="paper-import-meta" data-field="title" value="${esc(draft.title)}" placeholder="e.g. AQA Biology Paper 1 · 2023" maxlength="120" /></label>
          <label class="field"><span class="field-label">Subject</span><select class="select" name="subjectId" data-change="paper-import-subject">${subjectOptions}</select></label>
          <label class="field"><span class="field-label">Exam board</span><input class="input" type="text" name="board" data-input="paper-import-meta" data-field="board" value="${esc(draft.board)}" placeholder="AQA, Edexcel, OCR…" maxlength="40" /></label>
          <label class="field"><span class="field-label">Year</span><input class="input" type="text" name="year" data-input="paper-import-meta" data-field="year" value="${esc(draft.year)}" placeholder="2023" maxlength="12" /></label>
          <label class="field import-url-field"><span class="field-label">Source link (optional)</span><input class="input" type="url" name="sourceUrl" data-input="paper-import-meta" data-field="sourceUrl" value="${esc(draft.sourceUrl)}" placeholder="https://…" maxlength="500" /></label>
        </section>

        ${draft.questions.length === 0 ? `<div class="import-empty">
          <span class="import-empty-icon">${icon('clipboard-check')}</span>
          <div>
            <h3>Nothing parsed yet</h3>
            <p>Choose a file, paste the paper text and press <strong>Parse text</strong>, or add questions by hand. You can edit every question before saving.</p>
            <button type="button" class="btn btn-secondary btn-sm" data-action="paper-import-add-question">${icon('plus')} Add a blank question</button>
          </div>
        </div>` : `<section class="import-questions">
          <div class="import-questions-head">
            <h3>Questions <small>${draft.questions.length}</small></h3>
            <button type="button" class="btn btn-secondary btn-sm" data-action="paper-import-add-question">${icon('plus')} Add question</button>
          </div>
          ${draft.questions.map((q, i) => `<article class="import-q-card">
            <header class="import-q-head">
              <strong>Question ${i + 1}</strong>
              <div class="import-q-controls">
                <label><span class="sr-only">Question type</span><select class="select select-sm" name="q-${i}-type" data-change="paper-import-q" data-index="${i}" data-field="type">${typeOptions.map((o) => `<option value="${o.value}" ${q.type === o.value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>
                <label class="import-marks"><span>Marks</span><input class="input" type="number" min="1" max="100" step="1" name="q-${i}-marks" value="${q.marks}" data-input="paper-import-q" data-index="${i}" data-field="marks" /></label>
                <button type="button" class="icon-btn subtle" data-action="paper-import-remove-question" data-index="${i}" aria-label="Remove question ${i + 1}">${icon('trash-2')}</button>
              </div>
            </header>
            <label class="field"><span class="field-label">Question</span><textarea class="textarea" rows="3" name="q-${i}-question" data-input="paper-import-q" data-index="${i}" data-field="question" placeholder="Question text…">${esc(q.question)}</textarea></label>
            <label class="field"><span class="field-label">Mark scheme <small>One point per line · prefix a mark value as [2]</small></span><textarea class="textarea mono" rows="4" name="q-${i}-scheme" data-input="paper-import-q" data-index="${i}" data-field="scheme" placeholder="[1] Correct point…">${esc(q.scheme)}</textarea></label>
            <details class="import-q-more" ${q.pairs || q.guidance ? 'open' : ''}>
              <summary>Matching pairs and guidance</summary>
              <label class="field"><span class="field-label">Matching pairs <small>Optional · one per line as left =&gt; right</small></span><textarea class="textarea mono" rows="2" name="q-${i}-pairs" data-input="paper-import-q" data-index="${i}" data-field="pairs" placeholder="Photosynthesis =&gt; chloroplasts">${esc(q.pairs)}</textarea></label>
              <label class="field"><span class="field-label">Guidance for the student (optional)</span><input class="input" type="text" name="q-${i}-guidance" data-input="paper-import-q" data-index="${i}" data-field="guidance" value="${esc(q.guidance)}" maxlength="300" /></label>
            </details>
          </article>`).join('')}
        </section>`}

        ${app.ui.papers.importError ? `<p class="form-error" role="alert">${esc(app.ui.papers.importError)}</p>` : ''}
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-action="close-modal">Cancel</button>
          <button type="submit" class="btn btn-primary">${icon('check')} Save imported paper</button>
        </div>
      </form>
    </div>
  </div>`;
}
