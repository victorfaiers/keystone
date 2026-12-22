import type { App } from '../app';
import { isAiConfigured, isOnline } from '../core';
import { activeDecks, deckStats, subjectIds, subjectInfo, subjectStats } from '../derive';
import type { SubjectStats } from '../derive';
import type { ChatMsg, Subject } from '../types';
import { esc, icon, initials, renderMarkdown } from '../ui';

const SUGGESTIONS = [
  { icon: 'calculator', title: 'Worked example', text: 'Explain how to complete the square, step by step, with a worked example.', prompt: 'Explain how to complete the square, step by step, with a worked example.' },
  { icon: 'dna', title: 'Quiz me', text: 'Five exam-style questions, one at a time.', prompt: 'Quiz me on cell biology with 5 exam-style questions. Ask one at a time and wait for my answer.' },
  { icon: 'landmark', title: 'Essay plan', text: 'A paragraph-by-paragraph plan for a 16-mark answer.', prompt: 'Give me a clear paragraph-by-paragraph plan for a 16-mark GCSE History essay. Explain how to use specific evidence.' },
  { icon: 'languages', title: 'Check my writing', text: 'Feedback on a Spanish sentence, with corrections.', prompt: 'Check my Spanish sentence for accuracy, explain each correction and give me a better version: Ayer fui al cine con mis amigos.' },
];

const QUICK_PROMPTS = [
  { label: 'Quiz me in 5 questions', prompt: 'Quiz me on my current subject with 5 GCSE exam-style questions, one at a time.' },
  { label: 'Explain it more simply', prompt: 'Explain the topic we just discussed in a simpler way, with one everyday analogy.' },
  { label: 'Give me exam technique', prompt: 'Give me exam technique tips and a model answer structure for a common question in my current subject.' },
  { label: 'What should I revise next?', prompt: 'Based on a typical GCSE student at my tier, what should I revise next in this subject and why?' },
];

/** Build a revision question from the student's real due counts and mastery, not generic advice. */
function reviseNextPrompt(app: App): string {
  const { ws, catalog, ui } = app;
  const profile = ws.profile!;
  const subjectId = ui.tutor.subjectId;
  const ids = subjectId ? [subjectId] : subjectIds(profile);
  const rows = ids
    .map((id) => ({ info: subjectInfo(catalog, id), stats: subjectStats(ws, id) }))
    .filter((r): r is { info: Subject; stats: SubjectStats } => r.info !== null);
  if (rows.length === 0) return QUICK_PROMPTS[3].prompt;
  const withCards = rows.filter((r) => r.stats.total > 0);
  const ranked = [...(withCards.length ? withCards : rows)].sort((a, b) => a.stats.masteryPct - b.stats.masteryPct || b.stats.due - a.stats.due);
  const focus = ranked[0];
  const decks = activeDecks(ws).filter((d) => (subjectId ? d.subject_id === subjectId : Boolean(d.subject_id && ids.includes(d.subject_id))));
  const deckLines = decks.slice(0, 6).map((d) => {
    const s = deckStats(ws, d.id);
    return `- ${d.title}: ${s.due} due now, ${s.total} cards, ${s.pct}% mastered`;
  });
  const subjectLines = ranked.slice(0, 5).map((r) => `- ${r.info.name}: ${r.stats.total} cards, ${r.stats.due} due now, ${r.stats.masteryPct}% mastered (${r.stats.mastered} of ${r.stats.total} mature)`);
  const exam = profile.exam_date ? `My exam date is ${profile.exam_date}.` : '';
  return `Using my real Keystone progress below, what should I revise next and why? Give me a short, ordered plan for my next 3 study sessions with specific topics to start on.\n\nYear group: ${profile.year_group}. Daily goal: ${profile.daily_goal} reviews. ${exam}\nSubject progress:\n${subjectLines.join('\n')}${deckLines.length ? `\nDecks:\n${deckLines.join('\n')}` : ''}\nMy weakest subject by mastery is ${focus.info.name}.`;
}

function messageHtml(msg: ChatMsg, index: number, studentName: string): string {
  if (msg.role === 'user') {
    return `<div class="msg msg-user">
      <div class="msg-bubble">${esc(msg.content).replace(/\n/g, '<br />')}</div>
      <div class="msg-avatar user-avatar">${esc(initials(studentName))}</div>
    </div>`;
  }
  const body = msg.streaming ? `${esc(msg.content).replace(/\n/g, '<br />')}<span class="stream-caret" aria-hidden="true"></span>` : renderMarkdown(msg.content);
  return `<div class="msg msg-assistant ${msg.error ? 'is-error' : ''} ${msg.streaming ? 'msg-streaming' : ''}">
    <div class="msg-avatar ai-avatar">${icon('sparkles')}</div>
    <div class="msg-bubble">
      <div class="msg-content"${msg.streaming ? ' aria-live="polite"' : ''}>${body}</div>
      ${msg.sources && msg.sources.length > 0 && !msg.streaming && !msg.error ? `<div class="msg-sources"><span class="msg-sources-label">${icon('book-open')} Sources given to the tutor</span>${msg.sources.map((s) => `<span class="msg-source">${esc(s)}</span>`).join('')}</div>` : ''}
      ${msg.streaming ? `<span class="stream-label">${icon('loader-circle')} Writing…</span>` : msg.error ? `<button type="button" class="btn btn-ghost btn-xs" data-action="tutor-retry" data-index="${index}">${icon('refresh-cw')} Remove and try again</button>` : ''}
    </div>
  </div>`;
}

export function renderTutor(app: App): string {
  const { ws, catalog, ui, serverInfo } = app;
  const profile = ws.profile!;
  const ai = ui.aiSettings;
  const configured = isAiConfigured(ai, serverInfo);
  const tutor = ui.tutor;
  const subjects = subjectIds(profile).map((id) => subjectInfo(catalog, id));
  const activeSubject = tutor.subjectId ? subjectInfo(catalog, tutor.subjectId) : null;
  const clientKey = Boolean(ai.apiKey.trim());
  const model = clientKey ? ai.model || 'auto' : serverInfo?.ai_model || ai.model || 'auto';
  const baseUrl = clientKey ? ai.baseUrl : serverInfo?.ai_base_url || ai.baseUrl;
  const hasAssistant = tutor.messages.some((m) => m.role === 'assistant' && !m.error && !m.streaming);
  const chatEmpty = tutor.messages.length === 0;
  const online = isOnline();
  const ready = configured && online;
  const streaming = tutor.messages.some((m) => m.streaming);

  return `<div class="view tutor-view">
    <header class="view-head">
      <div>
        <p class="eyebrow">Omniroute AI</p>
        <h1 class="view-title">Your <em>study tutor.</em></h1>
        <p class="view-sub">Hints, examples, quizzes and essay plans for your subjects.</p>
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-secondary" data-action="open-ai-settings">${icon('settings')} AI settings</button>
      </div>
    </header>

    ${!online ? `<div class="ai-banner offline-banner" role="status">
      <span class="ai-banner-icon">${icon('cloud-off')}</span>
      <div class="ai-banner-copy">
        <strong>Offline mode — the AI tutor is paused</strong>
        <span>Notes, flashcards, Smart Mix, tasks and vault sync keep working offline. Tutor answers need a connection; this chat is kept until you reconnect.</span>
      </div>
    </div>` : ''}
    ${!configured ? `<div class="ai-banner" role="status">
      <span class="ai-banner-icon">${icon('sparkles')}</span>
      <div class="ai-banner-copy">
        <strong>Connect Omniroute to switch on your AI tutor</strong>
        <span>Use a local Omniroute instance or any OpenAI-compatible cloud endpoint. The key stays in this browser (or on your server) and is never synced.</span>
      </div>
      <button type="button" class="btn btn-primary btn-sm" data-action="open-ai-settings">${icon('plug')} Set up Omniroute</button>
    </div>` : ''}

    <div class="tutor-layout">
      <section class="chat-panel">
        <div class="chat-head">
          <div class="chat-head-left">
            <span class="chat-status-dot ${ready ? 'is-online' : ''}"></span>
            <span>${!online ? 'AI paused while offline' : activeSubject ? `Tutoring ${esc(activeSubject.name)}` : 'General study tutor'}</span>
            ${activeSubject ? `<span class="badge badge-soft">${esc(activeSubject.spec.split('·')[0].trim())}</span>` : ''}
          </div>
          <button type="button" class="link-btn small" data-action="tutor-clear" ${chatEmpty ? 'disabled' : ''}>${icon('trash-2')} Clear chat</button>
        </div>
        <div class="chat-knowledge-bar">
          <button type="button" class="knowledge-toggle ${tutor.useKnowledge ? 'is-on' : ''}" data-action="tutor-knowledge" role="switch" aria-checked="${tutor.useKnowledge}">
            ${icon('book-open')} <span>Use knowledge organisers</span><b>${tutor.useKnowledge ? 'On' : 'Off'}</b>
          </button>
          <span class="chat-knowledge-hint">${tutor.useKnowledge ? 'Searches your organisers, notes and RAG weak areas. Answers cite what they used, e.g. [KO: title].' : 'Organiser search is off: answers use general knowledge only.'}</span>
        </div>
        <div class="chat-messages" id="tutor-messages">
          ${chatEmpty ? `<div class="chat-welcome">
            <div class="chat-welcome-icon">${icon('sparkles')}</div>
            <h2>What shall we work through?</h2>
            <p>Pick a starting point or type your own question below. ${configured ? 'Your tutor knows your subjects and tiers.' : 'Connect Omniroute above to start chatting.'}</p>
            <div class="suggestion-grid">
              ${SUGGESTIONS.map((s) => `<button type="button" class="suggestion-card" data-action="tutor-suggest" data-prompt="${esc(s.prompt)}">
                <span class="suggestion-icon">${icon(s.icon)}</span>
                <strong>${esc(s.title)}</strong>
                <small>${esc(s.text)}</small>
                <span class="suggestion-go">${icon('arrow-up-right')}</span>
              </button>`).join('')}
            </div>
          </div>` : `<div class="msg-list">
            ${tutor.messages.map((m, i) => messageHtml(m, i, profile.name)).join('')}
            ${tutor.loading && !streaming ? `<div class="msg msg-assistant"><div class="msg-avatar ai-avatar">${icon('sparkles')}</div><div class="msg-bubble typing-bubble"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-label">Thinking through it…</span></div></div>` : ''}
          </div>`}
        </div>
        <form class="chat-composer" data-form="tutor">
          <textarea id="tutor-input" data-input="tutor-input" name="message" rows="1" maxlength="4000" placeholder="${!online ? 'You are offline — reconnect to ask the AI tutor…' : configured ? `Ask ${activeSubject ? activeSubject.short_name : 'your tutor'} anything…` : 'Set up Omniroute to start asking questions…'}" aria-label="Message your AI tutor">${esc(tutor.input)}</textarea>
          ${tutor.loading
            ? `<button type="button" class="send-btn stop-btn" data-action="tutor-cancel" aria-label="Stop answer">${icon('square')}</button>`
            : `<button type="submit" class="send-btn" ${!online ? 'disabled' : ''} aria-label="Send message">${icon('arrow-up')}</button>`}
        </form>
        <p class="composer-hint">${tutor.loading ? 'Answer in progress · press the stop button to cancel and keep any text shown.' : `Enter to send · Shift + Enter for a new line · ${online ? 'AI can make mistakes — check with your notes and teacher.' : 'Tutor answers resume when you reconnect.'}`}</p>
      </section>

      <aside class="tutor-side">
        <section class="panel side-panel">
          <div class="panel-head"><h2 class="panel-title">Subject focus</h2></div>
          <select class="select" data-change="tutor-subject" aria-label="Tutor subject focus">
            <option value="" ${tutor.subjectId === '' ? 'selected' : ''}>General study skills</option>
            ${subjects.map((s) => `<option value="${esc(s.id)}" ${tutor.subjectId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          </select>
          <p class="side-note">${icon('graduation-cap')}<span>The tutor adapts to <strong>${esc(profile.year_group)}</strong> and your tier choices.</span></p>
        </section>

        <section class="panel side-panel">
          <div class="panel-head"><h2 class="panel-title">Quick prompts</h2></div>
          <div class="quick-prompt-list">
            ${QUICK_PROMPTS.map((q) => {
              const prompt = q.label === 'What should I revise next?' ? reviseNextPrompt(app) : q.prompt;
              return `<button type="button" class="quick-prompt" data-action="tutor-suggest" data-mode="append" data-prompt="${esc(prompt)}" ${tutor.loading || !online ? 'disabled' : ''}>${esc(q.label)} ${icon('arrow-right')}</button>`;
            }).join('')}
          </div>
        </section>

        <section class="panel side-panel card-factory">
          <div class="panel-head"><h2 class="panel-title">Turn answers into cards</h2></div>
          <p class="side-note">${icon('layers')}<span>Send your last tutor answer to the flashcard generator and keep the best bits in Recall.</span></p>
          <button type="button" class="btn btn-secondary btn-sm btn-block" data-action="ai-cards-from-chat" ${hasAssistant ? '' : 'disabled'}>${icon('layers')} Make flashcards</button>
        </section>

        <section class="panel side-panel ai-status-card">
          <div class="ai-status-top">
            <span class="chat-status-dot ${ready ? 'is-online' : ''}"></span>
            <strong>${!online ? 'Offline — AI paused' : configured ? 'Omniroute ready' : 'Not connected'}</strong>
          </div>
          <dl class="ai-facts">
            <div><dt>Model</dt><dd>${esc(model)}</dd></div>
            <div><dt>Endpoint</dt><dd title="${esc(baseUrl)}">${esc(baseUrl.replace(/^https?:\/\//, ''))}</dd></div>
            <div><dt>Key</dt><dd>${clientKey ? 'Saved in this browser' : configured ? 'Set on the server' : 'Not set'}</dd></div>
          </dl>
          <button type="button" class="link-btn small" data-action="open-ai-settings">${icon('settings')} Manage AI settings</button>
        </section>
      </aside>
    </div>
  </div>`;
}
