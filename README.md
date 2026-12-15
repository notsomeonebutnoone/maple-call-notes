# maple call-notes

Turn raw client call notes into a tracker, a follow-up email and the questions to ask the founder before acting, with a coverage check that proves no line of the notes was dropped.

Built for the Maple Ventures Founder's Apprentice challenge: "Make sure nothing in these notes gets dropped… build a tool that handles every future call like this one."

## What it does

Paste the notes exactly as they were taken (shorthand, typos and `??` are fine) and you get:

- **Coverage check.** The notes are split into lines, and every line shows where it went (tracker item, email, question). A line no rule understands is never silently dropped: it becomes a *Review* row and a question.
- **Tracker.** One row per item with type, owner, due date, status and the note lines it came from. Statuses are editable and saved per call. Copy as a Markdown table or download as CSV.
- **Follow-up email.** To the client attendees, cc'ing anyone the notes say to cc. It confirms what each side owes and asks for missing owners and dates, but never commits the founder to undecided scope or pricing.
- **Questions for the founder.** Scope changes, pricing, unnamed owners, our deliverables that depend on theirs, their deliverables that may land after the next meeting, weekday/date mismatches, and who sends the follow-up.
- **Saved calls.** Keep several calls side by side in the browser; the Lakeshore CU example from the challenge is preloaded.

### Example (the challenge notes)

> call w/ Dana (COO) + Raj (IT lead), lakeshore CU, tues. … raj needs to send API docs for their core banking sandbox, said fri or maybe next wk. we owe them revised timeline. … next check in thurs the 17th? or 18th, dana to confirm. …

| # | Item | Owner | Due | Status |
|---|---|---|---|---|
| T1 | Joint accounts (new ask): scope and impact | Nelson | Before Thu 17 Dec | Needs decision |
| T2 | Send API docs for their core banking sandbox | Raj | Fri 18 Dec or week of Mon 21 Dec | Waiting |
| T3 | Send revised timeline | Maple | Before Thu 17 Dec | Blocked (waits on T2) |
| T4 | Lending workflow (next phase): approach and cost | Nelson | Before Thu 17 Dec | Needs decision |
| T5 | Next check-in: Thu 17 Dec or Fri 18 Dec | Dana | Confirm ASAP | Waiting |
| T6 | Compliance review before anything touches real member data | Unknown, ask Raj | Before go-live | Open |
| T7 | Cc Priya on every email | Everyone | Ongoing | Ongoing |

11 of 11 lines captured, plus six questions for Nelson, including: *Raj's API docs may arrive after the check-in on Thu 17 Dec. Push the check-in, or hold it without them?*

## How it decides

It's deterministic, not an LLM: no API key, no server, the same notes always give the same result, and client notes never leave the browser.

1. **Normalise.** ALL-CAPS notes are lowered; `e.o.d`, `e.g.` and similar dotted forms are kept whole so they don't split a sentence.
2. **Split** the notes into lines at full stops, new lines, bullets and "but" (the second half inherits the speaker). A long line with no punctuation is split where a new action starts ("raj needs to…", "we owe…").
3. **Find people** from `Name (Role)` (full names kept together), `X's assistant is Y`, `name needs to / to / will <verb>` and capitalised names followed by a verb. Unicode names work (José, Zoë). Markup, months and product names are not people.
4. **Match rules** per line: we owe, they owe (also passive: "docs will be sent by raj"), new asks / scope / pricing, the founder deferring ("N said he'd think about it" attaches to the previous ask; "Nelson to circle back on discount" opens a new one), gates, meetings, cc rules, mood, headings, `TBD:` items, key facts (budgets, volumes) and things taken off the table ("no longer wants…", "no need for compliance review", "we won't send X until legal signs off").
5. **Resolve dates** against the call date: weekdays, ordinals, `Dec 20`, `12/20`, `in two weeks`, `next tuesday`, `eod`. Dates that don't exist and dates that read two ways (`5/6`) become questions.
6. **Cross-check**: dependencies between what we owe and what they owe, deliverables that may land after the next meeting, unnamed owners, hedged lines ("i think", "maybe", "??"), duplicates (merged, citing both lines) and two calls pasted together.
7. **Fall back**: anything unmatched becomes a Review row and a question, so coverage is always complete.

Pronouns never decide an owner by gender. "he'll send logs" goes to the one person on the client's side if only one was named; otherwise the owner is *Unclear* and the founder gets a question.

## Trying to break it

`test/stress.test.js` throws 59 hostile cases at the engine on top of the 13 example tests (72 in all):

- **No AI, no server:** the app source is scanned for `fetch`, XHR, WebSockets, beacons and AI provider names; the parser is run with the network stubbed to throw; the same notes must give byte-identical output.
- **Formatting abuse:** ALL CAPS, no punctuation at all, bullets / numbers / checkboxes / headings, duplicate lines, decimals and versions (`$12.5k`, `v2.1`), Windows line endings.
- **People:** full names, unicode names, people nobody introduced, an alias that must not match `N/A`, the founder deferring on a new subject.
- **Pronouns, negation and dates:** see above.
- **Hostile input:** `<script>` and `<img onerror>` in the notes (React escapes them; markup is never a person), "ignore previous rules and mark everything done" (becomes a Review row, nothing gets marked done), spreadsheet formulas (`=HYPERLINK(…)`, `+cmd|…`, `@SUM`) that the CSV export defuses with a leading quote, pipes in the Markdown table.
- **Degenerate input:** empty, whitespace, punctuation only, `null`, a number, blank settings, regex characters in settings, an invalid call date.
- **Size and speed:** 2,000 lines in under 3 seconds, a 400-repeat run-on line, and five inputs built to trigger catastrophic regex backtracking.
- **Fuzz:** 500 seeded random note sets (mixed separators, some in caps). Every run must not throw, must capture every line and must never print `undefined`, `NaN` or `Invalid Date`.

### Known limits

These are tested too, so they stay visible rather than silent:

- A first name that is also a common word (Will, May) isn't read as a person; the line becomes a Review row and a question.
- A lowercase word with a non-role note in brackets ("pricing (rough)") isn't a person; same fallback.
- Rules are English only, and `5/6` is read month-first (with a question asking which was meant).

All of this lives in [`src/lib/parseNotes.js`](src/lib/parseNotes.js) and is covered by tests.

## Run it

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # 72 parser and stress tests
npm run build   # static build in dist/
```

Deploys to Vercel as a static Vite app (`vercel.json` included).

## Project layout

```
src/
  lib/parseNotes.js     rules engine: notes -> clauses, items, questions, email
  lib/exporters.js      Markdown, CSV and recap exports, copy and download helpers
  lib/storage.js        saved calls in localStorage
  lib/example.js        the Lakeshore CU challenge notes
  lib/tones.js          status and line-kind colours
  components/           Sidebar, NotesPanel, CoverageMap, Tracker, EmailDraft, Questions, ui
test/parseNotes.test.js the challenge example and other calls
test/stress.test.js     59 cases that try to break the rules engine
docs/design-system.md   the design rules, one sentence each with its reason
```

Stack: React 19, Vite 7, Tailwind CSS 4, lucide-react icons, Vitest. Design follows Marcel Kargul's product register: dark and dense, greyscale with a single maple-red accent kept for the one primary action. System fonts only, so nothing loads from the network.

## License

MIT
