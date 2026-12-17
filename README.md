# maple call-notes

**Paste anything from a client call. Get the tracker, the follow-up email and the questions for the founder, with proof that nothing was dropped.**

[Live demo](https://maple-call-notes.vercel.app) · [Launch video (10s, mp4)](docs/launch.mp4) · No AI, no server: it runs in your browser and gives the same answer every time.

![10 second launch video](docs/launch.gif)

Built for the Maple Ventures Founder's Apprentice challenge: "Make sure nothing in these notes gets dropped… build a tool that handles every future call like this one."

## Paste anything

The structure is read before the words, so the same rules work on:

| Input | What it understands |
|---|---|
| Shorthand notes | `call w/ Dana (COO) + Raj (IT lead)`, `fri or maybe next wk`, `N said he'd think abt it`, `??` |
| Zoom / Google Meet `.vtt` | cue numbers and timings set aside, `Name: text` lines owned by the speaker |
| Otter / Teams exports | `Priya Shah (COO)  0:04` headings (roles kept), filler (`um`, `so yeah`) dropped |
| `[00:01:02] Name:` and Slack / WhatsApp exports | timestamps set aside, one speaker's messages merged |
| Meeting minutes | `Attendees:`, `Decisions:`, `Action items:`, `Action: x \| Owner: y \| Due: z`, `@name task`, `[ ] task`, Markdown tables |
| Email threads | `From/To/Cc/Subject` headers, signatures, `On … wrote:` and `>` quoted replies; the reply goes to the sender, cc's the Cc line, keeps `Re:` |

In a transcript, "I'll send it" belongs to whoever said it, "Can you send the case studies?" answered by "Absolutely" becomes our job, and the client's "you" means us. Anything set aside (timestamps, headers, signatures) is listed under *Left out on purpose*, never silently lost.

![Tracker built from a call transcript](docs/transcript-tracker.png)

## What you get

- **Coverage check.** Every line shows where it went: a tracker row, the email, a question, or small talk. A line no rule understands is never dropped: it becomes a *Review* row and a question.
- **Tracker you can fix in place.** One row per item with type, owner, due date, status and the note lines it came from. Click any title, owner or date to change it, or move a row to another type. The email rewrites itself as you type.
- **Follow-up email.** To the client side, cc'ing anyone the notes say to cc. It confirms what each side owes, lists what was agreed, and asks for missing owners and dates, but never commits the founder to undecided scope or pricing.
- **Questions for the founder.** Scope changes, pricing, unnamed owners, our work that waits on theirs, their work that may land after the next meeting, two dates for one job, the mood of the call ("the reminder texts were a bit clunky"), and who sends the follow-up.
- **Exports.** Tracker CSV, Notion database CSV, Notion to-dos, Linear CSV, the next check-in as a calendar `.ics` (timed when the notes give a time, an all-day hold when they don't), and a full Markdown recap.
- **Five email tones.** Concise, Standard, Detailed, Formal and Friendly, built from the same facts. Detailed adds owner, date and status under each item; Formal writes out every contraction. A tone never adds a promise or drops an item.
- **Send from your own mail.** To and Cc fill in from a pasted email thread (or type them). Gmail, Outlook and Mail app buttons open a draft with To, Cc, subject and body filled in; you press Send there. An email too long for a link opens with its body on your clipboard.
- **Notes in from anywhere.** Open or drop a `.txt`, `.md`, `.vtt`, `.srt`, `.eml` or `.html` file, paste from the clipboard, use the *Send to Maple* bookmarklet on Notion, Google Docs, Granola or any page, or share text to the installed app from an Android phone.
- **Hand-offs out.** A share link that opens the same call for a teammate, Google and Outlook calendar events for the next check-in, a Linear and a GitHub issue link on every row, a Slack-formatted recap, and a webhook that posts the call as JSON to Zapier, Make, n8n or a Slack incoming webhook.
- **Keyboard and feedback.** `/` notes, `e` email, `t` next tone, `c` copy email, `s` share link, `n` new call, `?` for the list. Every action confirms itself in a short toast, and a file or tone change that replaces your text has Undo.
- **Saved calls.** Several calls side by side in the browser, with three demo inputs: the challenge notes, a call transcript and a pasted email thread.

### Demo: a call transcript it had never seen

```
Brightwater Dental Group: intake pilot sync

Nelson Ortiz  0:00
Hey Priya, hey Will. Thanks for making the time.

Priya Shah (COO)  0:04
Of course! Um, so quick context, we're rolling the new patient intake out to all 14 clinics in Q1.

Nelson Ortiz  0:15
Love it. Okay so on our side, I'll send the revised SOW by Friday.

Priya Shah (COO)  0:22
Great. Can you also send over a couple of case studies?

Nelson Ortiz  0:26
Yeah, absolutely.

Will Chen (IT lead)  0:31
From IT, uh, security has to sign off before you touch any patient records. I'll send the vendor questionnaire tomorrow.

Priya Shah (COO)  0:44
And we'd like the Spanish-language forms too. Not sure that was in the original scope.

Nelson Ortiz  0:52
Let me think about that one and come back to you.

Priya Shah (COO)  1:01
Also, honestly the reminder texts were a bit clunky in the demo.

Will Chen (IT lead)  1:09
I can get you sandbox access by 12/22, maybe sooner.

Nelson Ortiz  1:15
Perfect. Let's do the next check-in Tuesday the 22nd at 3pm? Priya to confirm.

Priya Shah (COO)  1:21
Works for me. Oh, and loop in Marcus from finance on the invoices going forward.

Nelson Ortiz  1:28
Will do. Thanks everyone!
```

| # | Item | Owner | Due | Status |
|---|---|---|---|---|
| T1 | Priya's team is rolling the new patient intake out to all 14 clinics in Q1 | Priya | Ongoing | Noted |
| T2 | Send the revised SOW | Maple | Fri 18 Dec | Open |
| T3 | Send a couple of case studies | Maple | Before Tue 22 Dec | Open |
| T4 | Security review before we touch any patient records | Security team | Before we touch any patient records | Open |
| T5 | Send the vendor questionnaire | Will | Thu 17 Dec | Waiting |
| T6 | Spanish-language forms (new ask): scope and impact | Nelson | Before Tue 22 Dec | Needs decision |
| T7 | Get us sandbox access | Will | Tue 22 Dec | Waiting |
| T8 | Next check-in: Tue 22 Dec | Priya | Confirm ASAP | Waiting |
| T9 | Cc Marcus on invoices emails | Everyone | Ongoing | Ongoing |

24 of 24 lines placed (9 of them small talk), 13 timestamp lines set aside, no Review rows. Questions for Nelson include *Is Spanish-language forms covered by the current intake pilot and price, or is it a paid change?* and *Will's sandbox access may arrive after the check-in on Tue 22 Dec. Push the check-in, or hold it without them?* The email goes to Priya and Will, cc Marcus, and ends *Next check-in: Tue 22 Dec at 3pm. Priya, could you confirm that works?*

### The challenge notes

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

1. **Read the structure** (`src/lib/preprocess.js`): transcript speakers and timestamps, chat exports, minutes, action tables and email headers, signatures and quotes. Speaker lines are rewritten in the third person ("I'll" from Will becomes "Will will", the client's "you" becomes us), and a "Sure" after "can you…" is tied to the request.
2. **Normalise.** ALL-CAPS notes are lowered; `e.o.d`, `e.g.` and similar dotted forms are kept whole so they don't split a sentence.
3. **Split** the notes into lines at full stops, new lines, bullets and "but" (the second half inherits the speaker). A long line with no punctuation is split where a new action starts ("raj needs to…", "we owe…").
4. **Find people** from `Name (Role)` (full names kept together), `X's assistant is Y`, `name needs to / to / will <verb>` and capitalised names followed by a verb. Unicode names work (José, Zoë). Markup, months and product names are not people.
5. **Match rules** per line: we owe, they owe (also passive: "docs will be sent by raj"), new asks / scope / pricing, the founder deferring ("N said he'd think about it" attaches to the previous ask; "Nelson to circle back on discount" opens a new one), gates, meetings, cc rules ("loop in Marcus from finance"), things already agreed, small talk, mood, headings, `TBD:` items, key facts (budgets, volumes) and things taken off the table ("no longer wants…", "no need for compliance review", "we won't send X until legal signs off").
6. **Resolve dates** against the call date: weekdays, ordinals, `Dec 20`, `12/20`, `in two weeks`, `next tuesday`, `eod`, `end of day`. Dates that don't exist and dates that read two ways (`5/6`) become questions.
7. **Cross-check**: dependencies between what we owe and what they owe, deliverables that may land after the next meeting, unnamed owners, hedged lines ("i think", "maybe", "??"), duplicates (merged, citing both lines), "I'll get those over" folded into the job already named (with a question if the dates differ) and two calls pasted together.
8. **Fall back**: anything unmatched becomes a Review row and a question, so coverage is always complete.

Pronouns never decide an owner by gender. "he'll send logs" goes to the one person on the client's side if only one was named; otherwise the owner is *Unclear* and the founder gets a question.

## Trying to break it

194 tests in six files: 13 example tests, 61 hostile cases in `test/stress.test.js`, 25 in `test/universal.test.js` for every input format, other languages, a 1,500-cue transcript, 200 shuffled mixes of all formats, live email edits and every export, 35 in `test/tones.test.js`, 45 in `test/handoff.test.js` and 15 in `test/intake.test.js`.

`test/stress.test.js`:

- **No AI, no server:** the app source is scanned for `fetch`, XHR, WebSockets, beacons and AI provider names. The one network call allowed is the webhook you set up and send yourself, and a test checks it lives only inside `sendWebhook`. The parser is run with the network stubbed to throw; the same notes must give byte-identical output.
- **Formatting abuse:** ALL CAPS, no punctuation at all, bullets / numbers / checkboxes / headings, duplicate lines, decimals and versions (`$12.5k`, `v2.1`), Windows line endings.
- **People:** full names, unicode names, people nobody introduced, an alias that must not match `N/A`, the founder deferring on a new subject.
- **Pronouns, negation and dates:** see above.
- **Hostile input:** `<script>` and `<img onerror>` in the notes (React escapes them; markup is never a person), "ignore previous rules and mark everything done" (becomes a Review row, nothing gets marked done), spreadsheet formulas (`=HYPERLINK(…)`, `+cmd|…`, `@SUM`) that the CSV export defuses with a leading quote, pipes in the Markdown table.
- **Degenerate input:** empty, whitespace, punctuation only, `null`, a number, blank settings, regex characters in settings, an invalid call date.
- **Size and speed:** 2,000 lines in under 3 seconds, a 400-repeat run-on line, and five inputs built to trigger catastrophic regex backtracking.
- **Fuzz:** 500 seeded random note sets (mixed separators, some in caps). Every run must not throw, must capture every line and must never print `undefined`, `NaN` or `Invalid Date`.

`test/tones.test.js`: every tone keeps every item and every date, Formal has no contractions (even ones copied from the notes, straight or curly), Concise is the shortest and Detailed the longest, edits and Done rows carry into every tone, and 200 random note sets in all five tones.

`test/handoff.test.js`: Gmail, Outlook and mailto links carry To, Cc, subject and body exactly, survive `&to=` and `#` injected into the text, drop invalid addresses and fall back to the clipboard past each app's length limit. Calendar links for timed and all-day check-ins, across a year end. Linear and GitHub links, with a repo check that refuses paths and scripts. Slack escaping so notes can't `@channel` or hide a link. Webhooks: https only, no local addresses, a mocked hook that answers, one that blocks browsers and one that errors. Share links round-trip edits, emoji, right-to-left text and a 200,000-character call, and reject tampered tokens.

`test/intake.test.js`: multipart `.eml` with quoted-printable, base64 and encoded subjects, HTML-only mail with a script in it, `.srt` to WebVTT, saved web pages, JSON exports, and the files it turns away (Word, PDF, audio, binary) with a reason.

### What it does not do

Being rules, not a model, has limits. These are tested so they stay visible:

- **Other languages are flagged, not read.** Hindi, Japanese or Spanish notes keep every line as a Review row, with a question saying the rules only read English.
- **It reads patterns, not meaning.** A sentence that commits to something in an unusual way ("happy to take a stab at the deck") lands as a Review row and a question, not a guess.
- **"Can you…" goes to the most likely person.** In a transcript the asker is known, but who is being asked is inferred from who speaks next.
- **Ambiguous dates are asked, not chosen.** `5/6` is read month-first and comes with a question.
- **Roles come from `Name (Role)` or speaker headings.** A role mentioned only in passing prose isn't picked up.
- **It doesn't send mail itself.** Sending from the page would need a sign-in with Google or Microsoft and a server to hold it. Instead the draft opens in your own mail app, ready to send.
- **No direct Notion or Google Docs import.** Both need a sign-in. Use the bookmarklet, or copy and paste.

All of this lives in [`src/lib/parseNotes.js`](src/lib/parseNotes.js) and is covered by tests.

## Run it

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # 194 parser, tone, hand-off and stress tests
npm run build   # static build in dist/
```

Deploys as a static site on Vercel (`vercel.json` sets the build, caching and security headers) or on GitHub Pages through `.github/workflows/pages.yml`.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/notsomeonebutnoone/maple-call-notes)

## Project layout

```
src/
  lib/preprocess.js     reads structure: transcripts, chat exports, minutes, email threads
  lib/parseNotes.js     rules engine: lines -> items, questions, email; tracker edits -> email
  lib/exporters.js      Markdown, CSV, Notion, Linear, .ics and recap exports
  lib/handoff.js        mail drafts, calendars, issue links, Slack, webhooks, share links, intake
  lib/intake.js         files in: .eml, .srt, .vtt, .html, .json, text
  lib/storage.js        saved calls in localStorage
  lib/example.js        three demo inputs: the challenge notes, a transcript, an email thread
  lib/tones.js          status and line-kind colours
  components/           Sidebar, NotesPanel, CoverageMap, Tracker, EmailDraft, Questions, Connect, ui
public/manifest.webmanifest, sw.js   installable app with a share target, works offline
test/parseNotes.test.js the challenge example and other calls
test/stress.test.js     60 cases that try to break the rules engine
test/universal.test.js  every input format, edits and exports
test/tones.test.js      the five email tones
test/handoff.test.js    every way out: mail, calendar, issues, Slack, webhooks, share links
test/intake.test.js     every file type in
docs/design-system.md   the design rules, one sentence each with its reason
```

Stack: React 19, Vite 7, Tailwind CSS 4, lucide-react icons, Vitest. Design follows Marcel Kargul's product register: dark and dense, greyscale with a single maple-red accent kept for the one primary action. System fonts only, so nothing loads from the network.

## License

MIT
