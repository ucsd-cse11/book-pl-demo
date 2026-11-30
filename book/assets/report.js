// Report mode. When PrairieLearn's <pl-book-page> button opens a step with
// `?report=<PL origin>`, this page posts the section's progress back to the
// window that opened it. Opened any other way, nothing here runs and the page
// is just a page.
//
// What counts as "read" is up to the book. In this demo it's a button
// (step.js); in the real book a step is done when its exercises are. Either
// way, a finished step is recorded as localStorage `done:<pathname>` and
// announced with a `step-done` event, and this file only counts those.
'use strict';

(function () {
  // The origin to report to: from ?report=, or remembered from an earlier step
  // in this tab so that clicking "Next" keeps reporting.
  const KEY = 'report:origin';
  let origin = null;
  const param = new URLSearchParams(location.search).get('report');
  if (param) {
    try { if (new URL(param).origin === param) origin = param; } catch (e) { /* not a URL */ }
    if (origin) try { sessionStorage.setItem(KEY, origin); } catch (e) { /* private mode */ }
  } else {
    try { origin = sessionStorage.getItem(KEY); } catch (e) { /* private mode */ }
  }
  if (!origin) return;

  const target = window.opener;
  const host = new URL(origin).host;
  const status = document.createElement('span');
  status.className = 'report-status';
  const header = document.querySelector('header');
  if (header) header.append(status);

  // Every step page carries the whole section's step list, so any step can
  // report the section's total.
  let meta = null;
  const metaEl = document.querySelector('script[type="application/x-steps"]');
  if (metaEl) { try { meta = JSON.parse(metaEl.textContent); } catch (e) { meta = null; } }

  const isDone = (path) => {
    try { return localStorage.getItem('done:' + path) === '1'; } catch (e) { return false; }
  };
  const stepPath = (s) => new URL(s.url, location.href).pathname;

  function steps() {
    if (!meta || !Array.isArray(meta.steps) || !meta.steps.length) return { done: 0, total: 0 };
    return { done: meta.steps.filter((s) => isDone(stepPath(s))).length, total: meta.steps.length };
  }

  const snapshot = () => ({
    type: 'book-progress',
    v: 2,
    section: (meta && meta.section) || null,
    sectionTitle: (meta && meta.title) || document.title,
    page: location.pathname,
    title: document.title,
    steps: steps(),
    at: new Date().toISOString(),
  });

  let acked = false;
  function send() {
    if (!target || target.closed) {
      status.textContent = `Not reporting to ${host}. Reopen this page from there to record progress.`;
      status.classList.add('lost');
      return;
    }
    // The second argument means only a window at that origin can receive it.
    try { target.postMessage(snapshot(), origin); } catch (e) { /* opener navigated away */ }
    if (!acked) status.textContent = `Reporting progress to ${host}…`;
  }

  // PL acknowledges each report, so the reader can see it's being recorded.
  window.addEventListener('message', (e) => {
    if (e.origin !== origin || !e.data || e.data.type !== 'book-progress-ack') return;
    acked = true;
    const s = snapshot().steps;
    status.textContent = `Progress recorded at ${host}: ${s.done}/${s.total} steps`;
    status.classList.remove('lost');
  });

  document.addEventListener('step-done', send);
  document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
  window.addEventListener('pagehide', send);
  send();
})();
