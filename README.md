# Book readings graded in PrairieLearn

A small working demo of how [UCSD CSE 11](https://ucsd-cse11.github.io/fa26/)
gives credit for reading its online book. Students open a chapter from a
PrairieLearn question, read through its steps on the book's site, and the
question records how many steps they finished.

The book is a plain static site on a different host than PrairieLearn. There
is no LTI, no server, no API key, and no shared login. The two pages talk to
each other in the student's browser with
[`window.postMessage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage).

**See it with the real book, no install needed:** the
[Progress Tracking Demo](https://ucsd-cse11.github.io/book/fa26/assets/report-demo.html)
plays PrairieLearn's part. Open any chapter of the
[CSE 11 book](https://ucsd-cse11.github.io/book/fa26/) from it, work through
a step or two, and watch the reports arrive. Use a regular browser window; see
the note under "Run it locally".

```
book/          a static "book": one section ("intro") with three steps
  assets/report.js   posts the section's progress to the PL window that opened it
  assets/step.js     stand-in for "this step is done" (a button)
pl-course/     a minimal PrairieLearn course
  elements/pl-book-page/   the custom element: button, listener, grader
  questions/reading-intro/ one reading question
  courseInstances/Demo/    one assessment containing it
tests/e2e.js   the whole flow in headless Chromium
```

## How it works

1. **The question opens the book.** `<pl-book-page src=".../intro/step1.html">`
   renders a button. Clicking it opens the step in a new window with
   `?report=<PrairieLearn's origin>` added to the URL.

2. **The book page reports progress.** `report.js` runs only when the page has
   `?report=` (or remembers it from an earlier step in the same tab, so "Next"
   keeps working). Each step page carries the section's step list in a
   `<script type="application/x-steps">` block, so any step can count the
   whole section. A step counts as read when `localStorage` has
   `done:<path>` for it. The page sends a message to `window.opener`:

   ```json
   {"type": "book-progress", "v": 2,
    "section": "intro", "sectionTitle": "Introduction",
    "page": "/intro/step2.html", "title": "…",
    "steps": {"done": 2, "total": 3},
    "at": "2026-11-30T22:06:04.849Z"}
   ```

   It sends when the page loads, when a step is marked read, and when the page
   is hidden or closed.

3. **PrairieLearn keeps the latest report.** The element's JS
   (`pl-book-page.js`) accepts messages only from the book's origin (taken
   from `src`). It stores the latest report for each section in a hidden input
   and replies `{"type": "book-progress-ack"}`, so the book can show
   "Progress recorded".

4. **Save, then grade.** The hidden input is submitted like any other answer.
   The Python grader (`pl-book-page.py`) scores `done / total` for the
   question's section. The total comes from the book, so adding or removing a
   step needs no change in PrairieLearn.

Both `postMessage` calls name their target origin, and both listeners check
`event.origin`. That keeps other sites from reading or sending progress.

### What "read" means is up to the book

In this demo a step is done when you click a button. In the CSE 11 book a step
is done when its exercises and code checks are finished. `report.js` doesn't
care which: whatever marks a step done sets `localStorage["done:" + path]` and
dispatches a `step-done` event.

## This is participation credit, not proctoring

The browser reports the progress, so a student who wants to can fake it: set
the `localStorage` keys, post their own message from the book's origin, or edit
the hidden input before saving. This design trusts students the way a reading
checkbox does. We use it for low-stakes reading credit, and it shouldn't be
used for anything where cheating would matter.

## Run it locally

You need Docker and Python 3.

```bash
# 1. Serve the book on :8000
python3 -m http.server 8000 -d book
```

```bash
# 2. In another terminal, run PrairieLearn with this course on :3000
docker run -it --rm -p 3000:3000 -v "$PWD/pl-course:/course" prairielearn/prairielearn
```

3. Open <http://localhost:3000/pl>, click **Load from disk**, then go to
   **BOOK-DEMO → Assessments → Reading 1 → Book: Introduction**.
4. Click **Open the Introduction**, mark a step or two read, come back, and
   click **Save & Grade**.

The book has to open as a real second window for `window.opener` to exist.
Some embedded browsers (in IDEs, for example) open popups in the same tab,
which breaks the connection. Use a regular browser.

To run the same flow automatically:

```bash
npm install && npx playwright install chromium && npm test
```

## Using it in your own course

- Copy `pl-course/elements/pl-book-page/` into your course's `elements/`.
- Add `assets/report.js` to your book's pages, along with the
  `application/x-steps` block listing the section's steps. Then decide what
  marks a step done.
- Point each reading question's `src` at the first step of its section. The
  section id defaults to the step's parent directory, or you can set it with
  `section="…"`.
- Each reading is its own assessment, worth whatever points you like. The
  element's score is the fraction of steps read.

## License

MIT. See [LICENSE](LICENSE).
