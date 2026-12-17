// "Paste any text": transcripts, chat exports, minutes, email threads, other languages, junk.
// Every test runs offline through the same rules. No AI, no network.
import { describe, it, expect } from 'vitest';
import { parseNotes, applyEdits, buildEmail } from '../src/lib/parseNotes.js';
import { checkinIcs, notionCsv, notionTodos, linearCsv } from '../src/lib/exporters.js';
import { EXAMPLES, exampleCall } from '../src/lib/example.js';

const S = { lead: 'Nelson', alias: 'N', org: 'Maple', me: 'Chirag', callDate: '2026-12-15', client: '' };
const run = (t, o = {}) => parseNotes(t, { ...S, ...o });
const item = (r, re) => r.items.find((i) => re.test(i.title));
const asks = (r, re) => r.qs.some((q) => re.test(q.text));

const VTT = `WEBVTT

1
00:00:01.200 --> 00:00:04.500
Nelson Ortiz: Thanks for making the time, Priya.

2
00:00:05.000 --> 00:00:12.000
Priya Shah: I'll send over the patient volume numbers by Friday.

3
00:00:12.500 --> 00:00:18.000
Nelson Ortiz: Great. We'll send a revised proposal once we have those.

4
00:00:18.500 --> 00:00:22.000
Priya Shah: Can you also quote for the billing module?

5
00:00:22.500 --> 00:00:25.000
Nelson Ortiz: Let me think about that and come back to you.`;

const OTTER = `Acme Health: rollout sync

Nelson Ortiz  0:00
Hey Priya. Thanks for joining.

Priya Shah (COO)  0:04
Will is going to share the sandbox credentials tomorrow.

Will Chen (IT lead)  0:12
Yep, I'll get those over by end of day.

Priya Shah (COO)  0:20
Can you send a couple of case studies?

Nelson Ortiz  0:24
Absolutely.`;

const BRACKETED = `[00:00:03] Nelson: Let's lock next steps.
[00:00:09] Raj: I can send the API docs on Monday.
[00:00:15] Nelson: Perfect, we'll draft the timeline after that.
[00:01:02] Dana: Could you send us the pricing for lending too?
[00:01:10] Nelson: Sure, I'll put that together.`;

const SLACK = `[10:32 AM] dana: hey, recapping today's call
[10:33 AM] dana: raj is going to send the sandbox keys by thurs
[10:34 AM] nelson: we owe them the revised SOW
[10:35 AM] dana: also can we get a demo for the board next week?`;

const EMAIL = `From: Dana Kim <dana@lakeshorecu.org>
Sent: Tuesday, December 15, 2026 4:12 PM
To: Nelson Ortiz <nelson@maple.vc>
Cc: Priya Lee <priya@lakeshorecu.org>
Subject: Re: Onboarding pilot next steps

Hi Nelson,

Thanks again for today. Raj will send the API docs by Friday.
We'd also like a quote for the lending workflow.
Can we move the check-in to Thursday the 17th?

Best,
Dana
Dana Kim | COO | Lakeshore Credit Union
(555) 010-2234

On Tue, Dec 15, 2026 at 11:02 AM Nelson Ortiz <nelson@maple.vc> wrote:
> Great to meet you all. We'll send the revised timeline by Wednesday.`;

const MINUTES = `Meeting minutes: Acme / Maple sync
Attendees: Sara (CFO), Tom (Ops lead), Nelson
Decisions:
- Go with the 3-month pilot
Action items:
- Action: send signed NDA | Owner: Sara | Due: Fri
- AI: Tom to investigate SSO options by next week
- @nelson draft the pilot plan
- [ ] Maple: share case studies
- Update the security questionnaire
| Task | Owner | Due |
|---|---|---|
| Book kickoff | Tom | 12/22 |`;

describe('call transcripts', () => {
  it('reads a Zoom VTT file: cues and timings are set aside, speakers own their lines', () => {
    const r = run(VTT);
    expect(r.formats).toContain('transcript');
    expect(r.skipped.some((s) => /WEBVTT/.test(s.text))).toBe(true);
    expect(r.clauses.some((c) => /-->/.test(c.text))).toBe(false);
    expect(item(r, /patient volume numbers/)).toMatchObject({ type: 'They owe', owner: 'Priya', due: 'Fri 18 Dec' });
    expect(item(r, /revised proposal/)).toMatchObject({ type: 'We owe', status: 'Blocked' });
    expect(item(r, /billing module/i)).toMatchObject({ type: 'Decision', owner: 'Nelson' });
    expect(asks(r, /Which company/)).toBe(true);
  });

  it('reads Otter/Teams headings with roles, and folds "those" into the job already named', () => {
    const r = run(OTTER);
    expect(r.client).toBe('Acme Health');
    expect(r.people.will || r.people.Will).toBeTruthy();
    const creds = r.items.filter((i) => i.type === 'They owe');
    expect(creds).toHaveLength(1);
    expect(creds[0]).toMatchObject({ owner: 'Will', due: 'Tue 15 Dec' });
    expect(asks(r, /two dates/)).toBe(true);
    expect(item(r, /case studies/)).toMatchObject({ type: 'We owe' });
    expect(r.clauses.some((c) => /0:04/.test(c.text))).toBe(false);
  });

  it('reads [00:00:03] Name: lines, and a "Sure" after a request becomes our job', () => {
    const r = run(BRACKETED);
    expect(item(r, /API docs/)).toMatchObject({ type: 'They owe', owner: 'Raj', due: 'Mon 21 Dec' });
    expect(item(r, /^Draft the timeline$/)).toMatchObject({ type: 'We owe', status: 'Blocked' });
    expect(item(r, /pricing for lending/)).toMatchObject({ type: 'We owe' });
  });

  it('reads a Slack export, including the client asking "can we get"', () => {
    const r = run(SLACK);
    expect(item(r, /sandbox keys/)).toMatchObject({ type: 'They owe', owner: 'Raj', due: 'Thu 17 Dec' });
    expect(item(r, /revised SOW/)).toMatchObject({ type: 'We owe' });
    expect(item(r, /demo for the board/i)).toMatchObject({ type: 'Decision' });
    expect(item(r, /demo for the board/i).title).not.toMatch(/next phase/);
  });

  it('asks who was on our side when no speaker is us', () => {
    const r = run('Priya: Raj will send the docs by Friday.\nRaj: Sure, by Friday.\nPriya: We want the billing module too.\nRaj: Agreed.');
    expect(asks(r, /Who on the call was from Maple/)).toBe(true);
  });
});

describe('email threads', () => {
  it('reads headers, signature and the quoted reply without turning them into rows', () => {
    const r = run(EMAIL);
    expect(r.formats).toContain('email');
    expect(r.client).toBe('Lakeshore Credit Union');
    expect(r.email.subject).toMatch(/^Re: Onboarding pilot next steps/);
    expect(r.email.to.join()).toMatch(/Dana/);
    expect(r.email.cc.join()).toMatch(/Priya/);
    expect(item(r, /API docs/)).toMatchObject({ type: 'They owe', owner: 'Raj' });
    expect(item(r, /revised timeline/)).toMatchObject({ type: 'We owe' });
    expect(item(r, /lending workflow/i)).toMatchObject({ type: 'Decision' });
    expect(r.items.find((i) => i.type === 'Meeting').due).toBe('Thu 17 Dec');
    expect(r.clauses.some((c) => /^(From|Sent|Subject):|010-2234/.test(c.text))).toBe(false);
    expect(r.skipped.length).toBeGreaterThan(3);
  });
});

describe('meeting minutes', () => {
  it('reads attendees, decisions, action lines, @mentions, checkboxes and tables', () => {
    const r = run(MINUTES);
    expect(item(r, /3-month pilot/)).toMatchObject({ type: 'Agreed', status: 'Done' });
    expect(item(r, /signed NDA/)).toMatchObject({ type: 'They owe', owner: 'Sara', due: 'Fri 18 Dec' });
    expect(item(r, /SSO options/)).toMatchObject({ type: 'They owe', owner: 'Tom' });
    expect(item(r, /pilot plan/)).toMatchObject({ type: 'We owe' });
    expect(item(r, /case studies/)).toMatchObject({ type: 'We owe' });
    expect(item(r, /Book kickoff/)).toMatchObject({ type: 'They owe', owner: 'Tom', due: 'Tue 22 Dec' });
    const orphan = item(r, /security questionnaire/);
    expect(orphan.status).toBe('Needs owner');
    expect(asks(r, /Who owns “update the security questionnaire”/)).toBe(true);
    expect(r.email.body).toMatch(/What we agreed:\n- Go with the 3-month pilot/);
  });
});

describe('text the rules cannot read', () => {
  it.each([
    ['Hindi', 'राज शुक्रवार तक एपीआई डॉक्स भेजेगा। हमें संशोधित समयरेखा भेजनी है।'],
    ['Japanese', 'ラジは金曜日までにAPIドキュメントを送ります。次回のミーティングは木曜日です。'],
    ['Spanish', 'Llamada con Dana. Raj enviará los documentos el viernes. Nosotros enviamos el cronograma.'],
  ])('%s: keeps every line as a Review row and says the rules only read English', (_, text) => {
    const r = run(text);
    expect(r.dropped).toHaveLength(0);
    expect(r.items.length).toBeGreaterThan(1);
    expect(r.items.every((i) => i.type === 'Review')).toBe(true);
    expect(asks(r, /don’t look like English/)).toBe(true);
  });

  it('a soft offer it cannot read as a promise becomes a Review row and a question, not a mood', () => {
    const r = run('call w/ Dana (COO), acme, tues. happy to take a stab at the deck.');
    expect(item(r, /stab at the deck/)).toMatchObject({ type: 'Review' });
    expect(asks(r, /couldn’t place/)).toBe(true);
    expect(r.email.body).not.toMatch(/Glad the/);
  });

  it('pure small talk makes no rows and no questions', () => {
    const r = run('um so yeah. sounds good. thanks everyone!');
    expect(r.items).toHaveLength(0);
    expect(r.qs).toHaveLength(0);
    expect(r.clauses.every((c) => c.kind === 'talk')).toBe(true);
  });

  it('empty and whitespace input give an empty, valid result', () => {
    for (const t of ['', '   ', '\n\n\t']) {
      const r = run(t);
      expect(r.items).toHaveLength(0);
      expect(typeof r.email.body).toBe('string');
    }
  });

  it('a long transcript stays fast', () => {
    const cues = Array.from({ length: 1500 }, (_, k) => `${k + 1}\n00:${String(k % 60).padStart(2, '0')}:00.000 --> 00:${String(k % 60).padStart(2, '0')}:04.000\n${k % 2 ? 'Priya Shah' : 'Nelson Ortiz'}: ${k % 3 ? 'Raj will send the docs by Friday.' : 'Sounds good.'}`).join('\n\n');
    const t0 = performance.now();
    const r = run('WEBVTT\n\n' + cues);
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(r.dropped).toHaveLength(0);
  });
});

describe('invariants over any input', () => {
  const pool = [VTT, OTTER, BRACKETED, SLACK, EMAIL, MINUTES, ...EXAMPLES.map((e) => e.notes)].flatMap((t) => t.split('\n'));
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  it('200 shuffled mixes: never throws, never drops a line, every unclear row has a question, always an email', () => {
    for (let k = 0; k < 200; k++) {
      const lines = Array.from({ length: 3 + Math.floor(rnd() * 25) }, () => pool[Math.floor(rnd() * pool.length)]);
      const r = run(lines.join('\n'));
      expect(r.dropped).toHaveLength(0);
      r.items.filter((i) => i.type === 'Review' && i.src.length === 1).forEach((i) => expect(r.qs.some((q) => q.src.includes(i.src[0]))).toBe(true));
      r.items.filter((i) => i.status === 'Needs owner').forEach((i) => expect(r.qs.some((q) => q.src.some((s) => i.src.includes(s)))).toBe(true));
      expect(r.email.body.length).toBeGreaterThan(0);
    }
  });
});

describe('editing the tracker updates the email', () => {
  const r = run(EXAMPLES[0].notes);
  const k = (re) => { const i = item(r, re); return `${i.type}|${i.title}`; };

  it('a new title, owner and date show up in the email', () => {
    const view = applyEdits(r.items, { [k(/revised timeline/)]: { title: 'Send the revised rollout timeline', due: 'Wed 16 Dec' } });
    const body = buildEmail(r, view).body;
    expect(body).toMatch(/Revised rollout timeline: we’ll send it by Wed 16 Dec/);
    expect(view.find((i) => i.edited).key).toBe(k(/revised timeline/));
  });

  it('marking an item Done takes it out of the email', () => {
    const view = applyEdits(r.items, {}, { [k(/API docs/)]: 'Done' });
    expect(buildEmail(r, view).body).not.toMatch(/API docs/);
  });

  it('moving a row to another type moves it to that part of the email', () => {
    const view = applyEdits(r.items, { [k(/API docs/)]: { type: 'We owe', owner: 'Maple' } });
    const body = buildEmail(r, view).body;
    expect(body.split('From your side:')[0]).toMatch(/API docs/);
  });

  it('a changed owner is the name in the email', () => {
    const view = applyEdits(r.items, { [k(/API docs/)]: { owner: 'Sam' } });
    expect(buildEmail(r, view).body).toMatch(/- Sam: send API docs/);
  });
});

describe('exports', () => {
  const tw = exampleCall('brightwater');
  const r = parseNotes(tw.notes, tw.settings);

  it('.ics: the check-in at 3pm as a timed event, lines folded under 75 bytes', () => {
    const ics = checkinIcs(r);
    expect(ics).toMatch(/BEGIN:VCALENDAR/);
    expect(ics).toMatch(/DTSTART:20261222T150000/);
    expect(ics).toMatch(/SUMMARY:maple: Brightwater Dental Group check-in/);
    ics.split('\r\n').forEach((l) => expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75));
  });

  it('.ics: an all-day hold when no time is given, and nothing when there is no date', () => {
    const lake = run(EXAMPLES[0].notes);
    expect(checkinIcs(lake)).toMatch(/DTSTART;VALUE=DATE:20261217/);
    expect(checkinIcs(run('raj will send the docs.'))).toBeNull();
  });

  it('Notion and Linear CSVs have the right columns and defuse spreadsheet formulas', () => {
    const evil = run('call w/ Dana (COO), acme, tues. raj will send =HYPERLINK("x") by fri.');
    expect(notionCsv(r).split('\n')[0]).toBe('"Name","Type","Owner","Due","Status","Call","From lines"');
    expect(linearCsv(r).split('\n')[0]).toBe('"Title","Description","Priority","Status","Labels"');
    expect(linearCsv(r)).not.toMatch(/Agreed/);
    expect(notionTodos(r)).toMatch(/^## maple: Brightwater Dental Group follow-ups/);
    expect(notionCsv(evil)).not.toMatch(/",?"=HYPERLINK/);
  });
});

describe('the three demo inputs', () => {
  it('Brightwater transcript: the right owners, no stray rows', () => {
    const ex = exampleCall('brightwater');
    const r = parseNotes(ex.notes, ex.settings);
    expect(r.client).toBe('Brightwater Dental Group');
    expect(r.items.filter((i) => i.type === 'Review')).toHaveLength(0);
    expect(item(r, /revised SOW/)).toMatchObject({ type: 'We owe', due: 'Fri 18 Dec' });
    expect(item(r, /case studies/)).toMatchObject({ type: 'We owe' });
    expect(item(r, /vendor questionnaire/)).toMatchObject({ type: 'They owe', owner: 'Will' });
    expect(item(r, /sandbox access/)).toMatchObject({ type: 'They owe', owner: 'Will', due: 'Tue 22 Dec' });
    expect(item(r, /Spanish-language forms/)).toMatchObject({ type: 'Decision', owner: 'Nelson' });
    expect(r.items.find((i) => i.type === 'Meeting')).toMatchObject({ owner: 'Priya', status: 'Waiting' });
    expect(item(r, /Cc Marcus/)).toBeTruthy();
    expect(asks(r, /clunky/)).toBe(true);
  });

  it('Kestrel email: thank-yous are small talk, the decision is about the step, not the quote', () => {
    const ex = exampleCall('kestrel');
    const r = parseNotes(ex.notes, ex.settings);
    expect(r.items.filter((i) => i.type === 'Review')).toHaveLength(0);
    expect(item(r, /customs paperwork/i).title).toMatch(/^Customs paperwork step/);
    expect(item(r, /Rotterdam/)).toMatchObject({ type: 'Agreed', title: 'Agreed: starting with the Rotterdam lane' });
    expect(r.email.cc.join()).toMatch(/Tom/);
  });
});

describe('a fresh transcript (the one handed to Jj to paste)', () => {
  const NORTHWIND = `Northwind Logistics: route planning pilot kickoff

Nelson Ortiz  0:00
Hi Sam, hi Leah. Thanks for joining.

Sam Patel (Head of Ops)  0:05
Thanks for having us. So quick context, we run about 220 trucks across 3 depots.

Nelson Ortiz  0:14
Great. On our side, I'll send the pilot plan by Monday.

Sam Patel (Head of Ops)  0:21
Can you also share a sample ROI model?

Nelson Ortiz  0:25
Sure, happy to.

Leah Moreno (IT lead)  0:30
I'll send the API credentials for the dispatch system on Wednesday. Our infosec team has to approve before you connect to production.

Sam Patel (Head of Ops)  0:42
We'd also like driver mobile alerts. Not sure that's in the pilot scope.

Nelson Ortiz  0:50
Let me think about that one and get back to you.

Sam Patel (Head of Ops)  0:58
Honestly the last vendor's reports were confusing, so keep ours simple.

Nelson Ortiz  1:05
Noted. Let's do the next check-in Friday the 8th at 11am? Sam to confirm.

Sam Patel (Head of Ops)  1:12
Works for me. Oh, and loop in Priya from finance on the invoices going forward.

Nelson Ortiz  1:18
Will do. Thanks both!
`;
  it('every job lands with the right owner and the client\'s "we" and "you" are read from their side', () => {
    const r = run(NORTHWIND, { callDate: '2026-12-17' });
    expect(r.items.filter((i) => i.type === 'Review')).toHaveLength(0);
    expect(item(r, /220 trucks/).title).toBe("Sam's team runs about 220 trucks across 3 depots");
    expect(item(r, /pilot plan/)).toMatchObject({ type: 'We owe', status: 'Open', due: 'Mon 21 Dec' });
    expect(item(r, /ROI model/)).toMatchObject({ type: 'We owe' });
    expect(item(r, /API credentials/)).toMatchObject({ type: 'They owe', owner: 'Leah', due: 'Wed 23 Dec' });
    expect(item(r, /Infosec review/).title).toBe('Infosec review before we connect to production');
    expect(item(r, /mobile alerts/i)).toMatchObject({ type: 'Decision' });
    expect(r.email.body).toMatch(/Next check-in: Fri 8 Jan at 11am\. Sam, could you confirm that works\?/);
  });
});
