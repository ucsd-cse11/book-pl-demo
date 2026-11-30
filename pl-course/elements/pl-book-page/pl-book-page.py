"""pl-book-page: grade a reading by the progress the book page reports back.

The book is a static site made of *sections*, and a section is a directory of
*steps* (one HTML page each). A reading assignment is a whole section: the
student opens it from the button this element renders, walks its steps, and
each step page posts the section's progress back to this window (see
book/assets/report.js and the README).

Progress is stored per section, not per step, so every step of the section
updates the same entry, and the score is steps-read over steps-in-section.
The total comes from the book, so nothing here is configured per chapter.

    <pl-book-page src="https://example.org/book/intro/step1.html"></pl-book-page>

Attributes:
  src           (required) any step of the section; the button opens it
  section       section id; defaults to the directory name in src ("intro")
  label         button text
  answers-name  name of the hidden input (default "book")
  weight        weight of this element's score within the question
"""

import json
from urllib.parse import urlparse

import chevron
import lxml.html
import prairielearn as pl

ANSWERS_NAME_DEFAULT = "book"
LABEL_DEFAULT = "Open the chapter"
WEIGHT_DEFAULT = 1


def _attrs(element_html):
    element = lxml.html.fragment_fromstring(element_html)
    pl.check_attribs(
        element, ["src"], ["answers-name", "label", "weight", "section"]
    )
    src = pl.get_string_attrib(element, "src")
    # Steps live one directory down from the book root: .../<section>/<step>.html,
    # so the section is the parent directory of whatever step src points at.
    parts = [p for p in urlparse(src).path.split("/") if p]
    derived = parts[-2] if len(parts) >= 2 else ""
    return {
        "src": src,
        "section": pl.get_string_attrib(element, "section", derived),
        "name": pl.get_string_attrib(element, "answers-name", ANSWERS_NAME_DEFAULT),
        "label": pl.get_string_attrib(element, "label", LABEL_DEFAULT),
        "weight": pl.get_integer_attrib(element, "weight", WEIGHT_DEFAULT),
    }


def _entry(data, a):
    """The stored report for this element's section, or None."""
    d = data["submitted_answers"].get(a["name"])
    if isinstance(d, str):
        try:
            d = json.loads(d)
        except ValueError:
            d = None
    if not isinstance(d, dict):
        return None
    e = d.get(a["section"])
    return e if isinstance(e, dict) else None


def _progress(entry):
    """(done, total) steps for the section."""
    steps = (entry or {}).get("steps") or {}
    total = steps.get("total") or 0
    done = steps.get("done") or 0
    if not isinstance(total, int) or not isinstance(done, int):
        return 0, 0
    return done, total


def prepare(element_html, data):
    _attrs(element_html)


def render(element_html, data):
    if data["panel"] == "answer":
        return ""
    a = _attrs(element_html)
    stored = data["submitted_answers"].get(a["name"])
    if not isinstance(stored, str):
        stored = json.dumps(stored) if stored else ""
    entry = _entry(data, a)
    done, total = _progress(entry)
    ctx = {
        "uuid": pl.get_uuid(),
        "name": a["name"],
        "label": a["label"],
        "src": a["src"],
        "stored": stored,
        "options_json": json.dumps({"src": a["src"], "section": a["section"]}),
        "entry": entry,
        "done": done,
        "total": total,
        "at": (entry or {}).get("at", ""),
        "editable": data["editable"],
        "question": data["panel"] == "question",
        "submission": data["panel"] == "submission",
        "format_error": data["format_errors"].get(a["name"]),
    }
    with open("pl-book-page.mustache", encoding="utf-8") as f:
        return chevron.render(f, ctx).strip()


def parse(element_html, data):
    a = _attrs(element_html)
    raw = data["submitted_answers"].get(a["name"], "")
    if not raw:
        data["format_errors"][a["name"]] = (
            "No progress received yet. Open the chapter with the button and read it."
        )
        return
    try:
        d = json.loads(raw)
    except ValueError:
        data["format_errors"][a["name"]] = "Progress data was not readable."
        return
    if not isinstance(d, dict) or not isinstance(d.get(a["section"]), dict):
        data["format_errors"][a["name"]] = (
            "No progress received for this chapter yet. Open it with the button "
            "and read it."
        )
        return
    data["submitted_answers"][a["name"]] = d


def grade(element_html, data):
    a = _attrs(element_html)
    done, total = _progress(_entry(data, a))
    score = min(1.0, done / total) if total else 0.0
    data["partial_scores"][a["name"]] = {
        "score": score,
        "weight": a["weight"],
        "feedback": f"{done}/{total} steps read" if total else "No progress recorded",
    }
