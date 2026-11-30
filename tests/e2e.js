// End-to-end check of the book <-> PrairieLearn connection, in headless
// Chromium. Expects PrairieLearn on :3000 with pl-course/ loaded and the book
// served on :8000 (see README, "Run it locally").
//
//   npm install && npm test
const assert = require('node:assert');
const { chromium } = require('playwright');

const PL = process.env.PL_URL || 'http://localhost:3000';

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const pl = await ctx.newPage();

  // Find the reading's question through the student assessments page.
  await pl.goto(`${PL}/pl/course_instance/1/assessments`);
  await pl.click('text=Reading 1: Introduction');
  await pl.click('text=Book: Introduction');
  const status = () => pl.locator('.pl-book-page .status').textContent();

  // A message from any origin but the book's is ignored.
  await pl.evaluate(() => window.postMessage(
    { type: 'book-progress', v: 2, section: 'intro', steps: { done: 3, total: 3 } }, '*'));
  await pl.waitForTimeout(200);
  assert.doesNotMatch(await status(), /3\/3/, 'accepted a message from the wrong origin');

  // Open the book from the button: a second window, with window.opener set.
  const [book] = await Promise.all([ctx.waitForEvent('page'), pl.click('.pl-book-page button.open')]);
  await book.waitForLoadState();
  assert.match(book.url(), /\?report=/);
  await book.waitForSelector('text=/Progress recorded at/');

  await book.click('button.mark-read');
  await pl.waitForFunction(() => /Steps read: 1\/3/.test(document.querySelector('.pl-book-page .status').textContent));

  // "Next" drops ?report=; the step still reports, from sessionStorage.
  await book.click('nav.steps a');
  await book.waitForLoadState();
  await book.click('button.mark-read');
  await pl.waitForFunction(() => /Steps read: 2\/3/.test(document.querySelector('.pl-book-page .status').textContent));

  await pl.click('button:has-text("Save & Grade")');
  await pl.waitForLoadState();
  // The submission panel shows what was submitted; the score is done/total.
  await pl.waitForSelector('.pl-book-page-submission:has-text("Steps read: 2/3")');
  assert.match(await pl.locator('body').innerText(), /0\.6\d\/1/, 'expected a score of 2/3 of a point');

  console.log('ok: 2 of 3 steps reported, saved and graded');
  await browser.close();
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
