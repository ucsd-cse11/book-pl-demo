// Stand-in for the book's real "is this step done?" logic: a button.
// Marking a step done records localStorage `done:<pathname>` and fires
// `step-done`, which is all report.js listens for.
'use strict';

(function () {
  const key = 'done:' + location.pathname;
  const btn = document.querySelector('button.mark-read');
  if (!btn) return;
  const isDone = () => { try { return localStorage.getItem(key) === '1'; } catch (e) { return false; } };
  const show = () => {
    btn.textContent = isDone() ? 'Read ✓' : 'Mark this step read';
    btn.disabled = isDone();
  };
  btn.addEventListener('click', () => {
    try { localStorage.setItem(key, '1'); } catch (e) { /* private mode */ }
    show();
    document.dispatchEvent(new Event('step-done'));
  });
  show();
})();
