/* global $ */
// Receives progress from a book section opened in another window and parks it
// in the hidden input, so Save submits it. Keyed by section: every step of the
// section reports to the same entry, so the student can move between steps
// and this keeps the latest count.
$(function () {
  $('.pl-book-page').each(function () {
    const root = this;
    const options = JSON.parse(root.dataset.options);
    const bookOrigin = new URL(options.src).origin;
    const input = root.querySelector('input[type=hidden]');
    const status = root.querySelector('.status');
    let progress = {};
    try { progress = JSON.parse(input.value || '{}'); } catch (e) { progress = {}; }
    if (typeof progress !== 'object' || progress === null) progress = {};

    root.querySelector('button.open').addEventListener('click', () => {
      const url = new URL(options.src);
      url.searchParams.set('report', location.origin);
      window.open(url.toString(), 'book-' + options.section);
    });

    window.addEventListener('message', (e) => {
      if (e.origin !== bookOrigin) return;
      const d = e.data;
      if (!d || d.type !== 'book-progress' || d.v !== 2 || !d.section) return;
      progress[d.section] = d;
      input.value = JSON.stringify(progress);

      const mine = progress[options.section];
      if (mine) {
        const s = mine.steps || {};
        status.textContent = `Steps read: ${s.done || 0}/${s.total || 0} — click Save to submit`;
      } else {
        status.textContent =
          `Reading a different chapter (${d.section}); open this one from the button`;
      }
      if (e.source) e.source.postMessage({ type: 'book-progress-ack', section: d.section }, e.origin);
    });
  });
});
