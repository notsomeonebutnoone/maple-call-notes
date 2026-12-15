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

1. **Split** the notes into lines at full stops, new lines and "but" (the second half inherits the speaker).
2. **Find people** from `Name (Role)`, `X's assistant is Y` and capitalised names; organisations (`at Acme Corp`, `lakeshore CU`) are kept apart from people.
3. **Match rules** per line: we owe, they owe, new asks / scope / pricing, the founder deferring ("N said he'd think about it" attaches to the previous ask), gates (compliance, legal, security, real data), meetings, cc rules, mood, and context for the email.
4. **Resolve dates** against the call date ("fri" after a Tuesday call is that Friday; "next wk" is the week after).
5. **Cross-check**: dependencies between what we owe and what they owe, deliverables that may land after the next meeting, unnamed owners, hedged lines ("i think", "maybe", "??").
6. **Fall back**: anything unmatched becomes a Review row and a question, so coverage is always complete.

All of this lives in [`src/lib/parseNotes.js`](src/lib/parseNotes.js) and is covered by tests.

## Run it

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # parser tests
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
  components/           TopBar, CallSwitcher, NotesPanel, CoverageMap, Tracker, EmailDraft, Questions
test/parseNotes.test.js
```

Stack: React 19, Vite 7, Tailwind CSS 4, lucide-react icons, Vitest. Visual style shared with [Readimentary](https://readimentary.vercel.app).

## License

MIT
