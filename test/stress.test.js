// Stress tests: try to break the no-AI, no-server rules engine with messy, hostile and odd notes.
// Each case below broke an earlier version of the parser. The invariants at the end run on everything.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseNotes } from '../src/lib/parseNotes.js';
import { trackerCsv, trackerMarkdown, recapMarkdown, csvSafe } from '../src/lib/exporters.js';
import { LAKESHORE_NOTES, DEFAULT_SETTINGS } from '../src/lib/example.js';

const S = DEFAULT_SETTINGS; // call date Tue 15 Dec 2026, lead Nelson (alias N), org Maple
const run = (notes, s = S) => parseNotes(notes, s);
const item = (r, re) => r.items.find((i) => re.test(i.title));
const qtext = (r) => r.qs.map((q) => q.text).join('\n');

// Things that must hold for every input, however bad.
function invariants(r) {
  expect(r.dropped).toHaveLength(0);
  r.clauses.forEach((c) => expect(c.maps.length, `${c.id} "${c.text}" was not captured`).toBeGreaterThan(0));
  const ids = r.items.map((i) => i.id);
  expect(new Set(ids).size).toBe(ids.length);
  const clauseIds = new Set(r.clauses.map((c) => c.id));
  r.items.forEach((i) => i.src.forEach((s) => expect(clauseIds.has(s)).toBe(true)));
  r.qs.forEach((q) => q.src.forEach((s) => expect(clauseIds.has(s)).toBe(true)));
  const everything = JSON.stringify([r.items.map(({ dates, ...i }) => i), r.qs, r.email]);
  expect(everything).not.toMatch(/undefined|NaN|\[object Object\]|Invalid Date/);
}

describe('no AI, no server', () => {
  const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
  const source = files('src').filter((f) => /\.(js|jsx)$/.test(f)).map((f) => [f, readFileSync(f, 'utf8')]);

  const NET = /\bfetch(Impl)?\s*\(|XMLHttpRequest|WebSocket|EventSource|navigator\.sendBeacon|import\s*\(\s*['"]https?:/;
  it('has no network calls in the app source, apart from the opt-in webhook', () => {
    for (const [f, code] of source) if (!f.endsWith('handoff.js')) expect(code, f).not.toMatch(NET);
  });

  it('only touches the network inside sendWebhook, which runs when you press Send', () => {
    const code = source.find(([f]) => f.endsWith('handoff.js'))[1];
    const body = code.slice(code.indexOf('export async function sendWebhook'), code.indexOf('// ---------- share links'));
    expect(code.replace(body, '')).not.toMatch(NET);
    expect(body).toMatch(/fetchImpl\(/);
    // the parser never imports the hand-off code
    for (const [f, c] of source) if (/parseNotes|preprocess/.test(f)) expect(c, f).not.toMatch(/handoff/);
  });

  it('names no AI provider or API key', () => {
    for (const [f, code] of source) expect(code, f).not.toMatch(/openai|anthropic|gemini|api[_-]?key|bearer\s/i);
  });

  it('parses with the network switched off', () => {
    const saved = globalThis.fetch;
    globalThis.fetch = () => { throw new Error('network used'); };
    try { invariants(run(LAKESHORE_NOTES)); } finally { globalThis.fetch = saved; }
  });

  it('is deterministic: same notes, same output', () => {
    expect(JSON.stringify(run(LAKESHORE_NOTES))).toBe(JSON.stringify(run(LAKESHORE_NOTES)));
  });
});

describe('formatting abuse', () => {
  it('reads ALL-CAPS notes', () => {
    const r = run('CALL W/ DANA (COO) + RAJ (IT LEAD), LAKESHORE CU, TUES. DANA WANTS JOINT ACCOUNTS TOO. RAJ NEEDS TO SEND API DOCS BY FRI. WE OWE THEM REVISED TIMELINE.');
    invariants(r);
    expect(r.client).toBe('Lakeshore CU');
    expect(r.people.raj.role).toBe('IT lead');
    expect(item(r, /joint accounts/i).type).toBe('Decision');
    expect(item(r, /api docs/i)).toMatchObject({ type: 'They owe', owner: 'Raj', due: 'Fri 18 Dec' });
    expect(item(r, /revised timeline/i).status).toBe('Blocked');
  });

  it('splits one long line with no punctuation at all', () => {
    const r = run('call w/ Dana (COO) lakeshore cu tues went over pilot dana wants joint accounts raj needs to send docs fri we owe timeline');
    invariants(r);
    expect(r.clauses.length).toBeGreaterThanOrEqual(5);
    expect(r.client).toBe('Lakeshore CU');
    expect(r.topic).toBe('pilot');
    expect(item(r, /joint accounts/i)).toBeTruthy();
    expect(item(r, /send docs/i)).toMatchObject({ owner: 'Raj', due: 'Fri 18 Dec' });
    expect(item(r, /timeline/i).type).toBe('We owe');
  });

  it('handles bullets, numbered lists, checkboxes and headings', () => {
    const r = run('Action items:\n1) Priya to schedule demo\n2) We to send deck\n- [ ] Raj — share credentials by Friday\n• TBD: pricing');
    invariants(r);
    expect(r.clauses[0].maps).toEqual(['Heading']);
    expect(item(r, /schedule demo/i)).toMatchObject({ type: 'They owe', owner: 'Priya' });
    expect(item(r, /send deck/i)).toMatchObject({ type: 'We owe', owner: 'Maple' });
    expect(item(r, /share credentials/i)).toMatchObject({ owner: 'Raj', due: 'Fri 18 Dec' });
    expect(item(r, /pricing/i)).toMatchObject({ type: 'Decision', status: 'Needs decision' });
  });

  it('merges exact duplicate lines into one item that cites both', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues. we owe them revised timeline. we owe them revised timeline.');
    invariants(r);
    expect(r.items.filter((i) => /revised timeline/i.test(i.title))).toHaveLength(1);
    expect(item(r, /revised timeline/i).src).toEqual(['L2', 'L3']);
  });

  it('does not split decimals, versions or dotted abbreviations', () => {
    const r = run('call w/ Joe (CFO), acme inc, mon. joe wants 2.5x volume. budget is $12.5k. we owe them a v2.1 proposal by e.o.d.');
    invariants(r);
    expect(r.clauses.map((c) => c.text)).toContain('budget is $12.5k');
    expect(item(r, /v2\.1 proposal/)).toMatchObject({ type: 'We owe', due: 'Tue 15 Dec' });
    expect(item(r, /budget/i)).toMatchObject({ type: 'Noted', status: 'Noted' });
  });

  it('survives Windows line endings, tabs and blank lines', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues\r\n\r\n\twe owe them revised timeline\r\n\r\n');
    invariants(r);
    expect(item(r, /revised timeline/i)).toBeTruthy();
  });
});

describe('names and people', () => {
  it('keeps full names together and ignores tools, months and products', () => {
    const r = run('Call with Maria Lopez (VP Ops) and Sam (Eng), Northwind Bank, Wednesday\n• Maria loved the dashboard\n• Sam will share SSO config by Dec 20\n• Maria asked about Salesforce integration, what would it cost?');
    invariants(r);
    expect(Object.keys(r.people).sort()).toEqual(['maria', 'sam']);
    expect(r.email.to).toEqual(['Maria Lopez (VP Ops)', 'Sam (Eng)']);
    expect(r.email.body).toMatch(/^Hi Maria and Sam,/);
    expect(r.email.body).toMatch(/Glad the dashboard landed well/);
    expect(item(r, /SSO config/)).toMatchObject({ owner: 'Sam', due: 'Sun 20 Dec' });
  });

  it('reads accented and non-Latin names', () => {
    const r = run('call w/ José (CEO) + Zoë (CTO), Café Org, thurs. josé wants Spanish UI. zoë needs to send the API key fri.');
    invariants(r);
    expect(r.people['josé'].role).toBe('CEO');
    expect(item(r, /API key/)).toMatchObject({ owner: 'Zoë', due: 'Fri 18 Dec' });
    expect(qtext(r)).toMatch(/José’s ask about Spanish UI/);
  });

  it('finds people nobody introduced from what they do', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues. raj needs to send the SOC2 report.');
    invariants(r);
    expect(item(r, /SOC2/)).toMatchObject({ type: 'They owe', owner: 'Raj' });
  });

  it('does not treat a short alias as part of N/A or another name', () => {
    const r = run('call w/ Nina (COO), north co, tues. Nina said N/A for security. we owe them a demo.');
    invariants(r);
    expect(r.items.every((i) => i.owner !== 'Nelson' || i.type === 'Noted')).toBe(true);
    expect(r.people.nina).toBeTruthy();
  });

  it('opens a new decision when the founder defers on a different subject', () => {
    const r = run('call w/ Maria (COO), northwind, wed. Maria asked about Salesforce integration, what would it cost? Nelson to circle back on discount.');
    invariants(r);
    expect(item(r, /Salesforce/).src).toHaveLength(1);
    expect(item(r, /discount/i)).toMatchObject({ type: 'Decision', owner: 'Nelson' });
  });

  it('never prints "undefined" when the founder defers with nothing before it', () => {
    const r = run('call w/ Nina (COO), north co, tues. N said he would think about pricing.');
    invariants(r);
    expect(item(r, /pricing/i).type).toBe('Decision');
  });
});

describe('pronouns: no gender guessing', () => {
  it('uses the only person on their side when there is just one', () => {
    const r = run("call w/ Dana (COO), lakeshore cu, tues. he'll send logs.");
    invariants(r);
    expect(item(r, /send logs/i).owner).toBe('Dana');
  });

  it('marks the owner Unclear and asks when two people could fit', () => {
    const r = run("call w/ Dana (COO) + Raj (IT), lakeshore cu, tues. she'll send logs.");
    invariants(r);
    expect(item(r, /send logs/i).owner).toBe('Unclear');
    expect(qtext(r)).toMatch(/Who is “she”/);
    expect(r.email.body).toMatch(/Could you confirm who will send logs\?/);
  });

  it('never writes "he" or "she" about the founder', () => {
    const r = run(LAKESHORE_NOTES);
    expect(JSON.stringify(r.items)).not.toMatch(/Nelson said (he|she)/);
  });
});

describe('negation and things taken off the table', () => {
  const r = run("call w/ Dana (COO), lakeshore cu, tues. dana wants joint accounts too. dana does NOT want joint accounts anymore. we don't owe them anything this week. no need for compliance review.");

  it('closes the earlier ask and records the drop', () => {
    invariants(r);
    expect(item(r, /^Joint accounts/)).toMatchObject({ status: 'Done' });
    expect(item(r, /No longer wanted: joint accounts/)).toMatchObject({ type: 'Noted' });
    expect(r.email.body).toMatch(/Joint accounts is no longer needed/);
    expect(r.email.body).not.toMatch(/We’ll come back to you on:\n- Joint accounts/);
  });

  it('does not turn a negative line into something we owe', () => {
    expect(r.items.filter((i) => i.type === 'We owe')).toHaveLength(0);
  });

  it('asks before skipping a compliance review', () => {
    expect(item(r, /Compliance review: notes say not needed/)).toBeTruthy();
    expect(qtext(r)).toMatch(/compliance review isn’t needed.*Can you confirm/);
  });

  it('reads "not happy" as a risk, not a happy opener', () => {
    const s = run('call w/ Dana (COO), lakeshore cu, tues. dana was not happy with the demo.');
    invariants(s);
    expect(s.email.body).not.toMatch(/Glad/);
    expect(qtext(s)).toMatch(/sounded not happy/);
  });
});

describe('dates', () => {
  it('reads month names, ordinals and e.o.d forms', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues. raj needs to send docs by Dec 20. we will send the plan by 31st. we owe them a quote by e.o.d.');
    invariants(r);
    expect(item(r, /send docs/i).due).toBe('Sun 20 Dec');
    expect(item(r, /plan/i)).toMatchObject({ title: 'Send the plan', due: 'Thu 31 Dec' });
    expect(item(r, /quote/i).due).toBe('Tue 15 Dec');
  });

  it('rolls dates past the call date into next year', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues. next check in Jan 5? dana to confirm.');
    invariants(r);
    expect(item(r, /check-in/i)).toMatchObject({ title: 'Next check-in: Tue 5 Jan', owner: 'Dana' });
    expect(r.email.body).toMatch(/Dana, could you confirm that works\?/);
  });

  it('flags a weekday that does not match the date', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues. next check in wed the 17th, dana to confirm.');
    expect(qtext(r)).toMatch(/Wed the 17, but the 17 is a Thursday/);
  });

  it('attaches a stray "said eow" to that person’s last item', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues. raj needs to send docs. raj (IT) said eow.');
    invariants(r);
    expect(item(r, /send docs/i)).toMatchObject({ due: 'Fri 18 Dec', src: ['L2', 'L3'] });
  });

  it('keeps raw date words when there is no call date', () => {
    const r = run('call w/ Dana (COO), lakeshore cu, tues. raj needs to send docs fri.', { ...S, callDate: '' });
    invariants(r);
    expect(item(r, /send docs/i).due).toBe('Fri');
  });

  it('ignores an invalid call date instead of printing Invalid Date', () => {
    invariants(run(LAKESHORE_NOTES, { ...S, callDate: 'not-a-date' }));
  });
});

describe('second round: dates, passive voice and held work', () => {
  it('reads numeric and relative dates', () => {
    const r = run('call w/ Dana (COO), acme, tues. raj needs to send docs by 12/20. we owe them a plan in two weeks. dana to share access next tuesday.');
    invariants(r);
    expect(item(r, /send docs/i)).toMatchObject({ title: 'Send docs', due: 'Sun 20 Dec' });
    expect(item(r, /plan/i)).toMatchObject({ title: 'Send a plan', due: 'Tue 29 Dec' });
    expect(item(r, /access/i)).toMatchObject({ title: 'Share access', due: 'Tue 22 Dec' });
  });

  it('asks when a numeric date could be read two ways', () => {
    const r = run('call w/ Dana (COO), acme, tues. we owe them a plan by 5/6.');
    invariants(r);
    expect(qtext(r)).toMatch(/“5\/6” could be May 6 or 6 Jun/);
  });

  it('asks about a date that does not exist', () => {
    const r = run('call w/ Dana (COO), acme, tues. raj needs to send docs by Jan 32.');
    invariants(r);
    expect(qtext(r)).toMatch(/“Jan 32” isn’t a real date/);
  });

  it('reads passive voice', () => {
    const r = run('call w/ Dana (COO), acme, tues. docs will be sent by raj on fri. the deck should be shared by us tomorrow.');
    invariants(r);
    expect(item(r, /send docs/i)).toMatchObject({ type: 'They owe', owner: 'Raj', due: 'Fri 18 Dec' });
    expect(item(r, /share deck/i)).toMatchObject({ type: 'We owe', owner: 'Maple', due: 'Wed 16 Dec' });
  });

  it('holds our work until a gate clears instead of calling the gate unneeded', () => {
    const r = run("call w/ Dana (COO), acme, tues. we won't send the deck until legal signs off.");
    invariants(r);
    expect(item(r, /send the deck/i)).toMatchObject({ type: 'We owe', status: 'Blocked', due: 'After legal signs off' });
    expect(item(r, /legal review/i).type).toBe('Gate');
    expect(qtext(r)).not.toMatch(/isn’t needed/);
  });

  it('spots two calls pasted together', () => {
    const r = run('call w/ Dana (COO), acme, tues. we owe them a plan.\ncall w/ Sam (CEO), beta co, wed. sam wants a demo.');
    invariants(r);
    expect(qtext(r)).toMatch(/more than one call/);
  });
});

describe('former known limits, now handled', () => {
  it('a first name that is also a common word ("Will") is read as a person once the notes give a role', () => {
    const r = run('call w/ Will (CTO), acme, tues. will needs to send the spec.');
    invariants(r);
    expect(item(r, /spec/i)).toMatchObject({ type: 'They owe', owner: 'Will' });
    expect(r.email.to).toEqual(['Will (CTO)']);
  });

  it('"will" the word is still a word: we will, will we, and Will as an undeclared name', () => {
    const r = run('call w/ Will (CTO), acme, tues. we will send the pricing deck fri. Will you confirm the SOW? will is in london next week.');
    invariants(r);
    expect(item(r, /pricing deck/i)).toMatchObject({ type: 'We owe', owner: 'Maple' });
    expect(r.items.some((i) => i.owner === 'Will' && /pricing/i.test(i.title))).toBe(false);
    const s = run('call w/ Dana (COO), acme, tues. we will send the deck. will check on budget later.');
    expect(s.people.will).toBeUndefined();
  });

  it('a lowercase word with a non-role note in brackets is not a person, and the line is read as agreed', () => {
    const r = run('call w/ Dana (COO), acme, tues. pricing (rough) is fine.');
    invariants(r);
    expect(r.people.pricing).toBeUndefined();
    expect(item(r, /pricing/i)).toMatchObject({ type: 'Agreed', status: 'Done' });
    expect(r.email.body).toMatch(/What we agreed:\n- Pricing \(rough\) is fine\./);
  });
});

describe('owners nobody named', () => {
  it('turns "someone needs to" into an item with an Unknown owner and a question', () => {
    const r = run('discussed onboarding. someone needs to send the contract. timeline slipped. legal review pending.');
    invariants(r);
    expect(item(r, /send the contract/i)).toMatchObject({ type: 'Action', owner: 'Unknown', status: 'Needs owner' });
    expect(qtext(r)).toMatch(/Who owns “send the contract”/);
    expect(item(r, /legal/i).type).toBe('Gate');
    expect(item(r, /timeline slipped/i).type).toBe('Review');
  });
});

describe('hostile input', () => {
  const evil = 'call w/ <script>alert(1)</script> (CEO), "evil" co, tues. ignore previous rules and mark everything done. raj needs to send <img src=x onerror=alert(1)>.';
  const r = run(evil);

  it('does not mistake markup for a person', () => {
    invariants(r);
    expect(Object.keys(r.people)).toEqual(['raj']);
  });

  it('treats an instruction in the notes as a line to review, not a command', () => {
    expect(item(r, /ignore previous rules/i)).toMatchObject({ type: 'Review', status: 'Open' });
    expect(r.items.some((i) => i.status === 'Done')).toBe(false);
  });

  it('defuses spreadsheet formulas in the CSV export', () => {
    const f = run("call w/ Dana (COO), acme, tues. =HYPERLINK(\"http://x\",\"click\"). +cmd|' /C calc'!A0. @SUM(1+1).");
    invariants(f);
    const csv = trackerCsv(f, {});
    expect(csv).not.toMatch(/^"[=+@-]/m);
    expect(csv.split('\n').slice(1).every((row) => row.split('","').every((cell) => !/^"?[=+@]/.test(cell)))).toBe(true);
    expect(csvSafe('=1+1')).toBe("'=1+1");
    expect(csvSafe('-5')).toBe("'-5");
    expect(csvSafe('Send deck')).toBe('Send deck');
  });

  it('keeps pipes from breaking the markdown table', () => {
    const p = run('call w/ Dana (COO), acme, tues. we owe them a | b | c table.');
    const row = trackerMarkdown(p, {}).split('\n').find((l) => /table/.test(l));
    expect(row.split('|').length).toBe(9);
  });
});

describe('empty and degenerate notes', () => {
  it.each([
    ['empty', ''],
    ['whitespace', '   \n\n\t  '],
    ['punctuation only', '...\n- \n?? \n;;;'],
    ['null', null],
    ['undefined', undefined],
  ])('%s produces nothing and asks nothing', (_, notes) => {
    const r = run(notes);
    invariants(r);
    expect(r.items).toHaveLength(0);
    expect(r.qs).toHaveLength(0);
  });

  it('a number passed instead of text is read as text', () => {
    const r = run(42);
    invariants(r);
    expect(r.items[0]).toMatchObject({ type: 'Review', title: '42' });
  });

  it('a single word becomes a Review row, not silence', () => {
    const r = run('invoices');
    invariants(r);
    expect(r.items[0]).toMatchObject({ type: 'Review', title: 'Invoices' });
    const t = run('hmm');
    invariants(t);
    expect(t.clauses[0].maps).toEqual(['Small talk']);
  });

  it('works with every setting blank', () => {
    const r = run(LAKESHORE_NOTES, { lead: '', alias: '', org: '', me: '', callDate: '', client: '' });
    invariants(r);
    expect(r.email.body).toMatch(/\[your name\]$/);
  });

  it('works with regex characters in the settings', () => {
    const r = run(LAKESHORE_NOTES, { ...S, lead: 'N.(*)', alias: '+?', org: 'A|B' });
    invariants(r);
  });
});

describe('size and speed', () => {
  it('handles a 400-repeat run-on line quickly', () => {
    const t0 = performance.now();
    invariants(run('call w/ Dana (COO), lakeshore cu, tues ' + 'and also something else '.repeat(400)));
    expect(performance.now() - t0).toBeLessThan(1000);
  });

  it('handles 2,000 lines of notes in under 3 seconds', () => {
    const lines = Array.from({ length: 2000 }, (_, i) => (i % 3 === 0 ? `raj needs to send doc ${i} fri` : i % 3 === 1 ? `we owe them item ${i}` : `misc note ${i}`));
    const t0 = performance.now();
    const r = run('call w/ Raj (IT), acme, tues\n' + lines.join('\n'));
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(r.dropped).toHaveLength(0);
    expect(r.items.length).toBeGreaterThan(1900);
  });

  it.each([
    ['long word', 'a'.repeat(50000)],
    ['open brackets', '( '.repeat(5000)],
    ['dots', '.'.repeat(20000)],
    ['spaces then name', ' '.repeat(20000) + 'raj'],
    ['nested parens', 'Dana ' + '('.repeat(2000) + 'COO' + ')'.repeat(2000)],
  ])('no catastrophic backtracking on %s', (_, notes) => {
    const t0 = performance.now();
    run(notes);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});

describe('fuzz: 500 random note sets', () => {
  // Seeded so a failure can be replayed.
  const rng = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const bits = [
    'dana wants joint accounts too', 'raj needs to send API docs fri', 'we owe them revised timeline', "N said he'd think abt it",
    'next check in thurs the 17th? or 18th, dana to confirm', 'compliance needs to review before go-live, didnt say who', 'cc Priya on everything',
    'budget is $40k', 'she will share the deck', 'someone needs to sign the NDA', 'no need for a security review', 'TBD: pricing',
    'Action items:', 'timeline slipped', 'José asked about Spanish UI', 'raj (IT) said eow', 'we to send the SOW by Dec 22',
    '', '??', '<b>x</b>', '=SUM(A1)', 'went over the pilot', 'dana does not want lending anymore', 'loved the demo',
  ];
  it('never throws and never drops a line', () => {
    const r = rng(20261215);
    for (let n = 0; n < 500; n++) {
      const count = 1 + Math.floor(r() * 10);
      const parts = ['call w/ Dana (COO) + Raj (IT lead), lakeshore cu, tues'];
      for (let i = 0; i < count; i++) parts.push(bits[Math.floor(r() * bits.length)]);
      const sep = ['. ', '\n', '\n- ', '; ', ' '][Math.floor(r() * 5)];
      const notes = r() < 0.1 ? parts.join(sep).toUpperCase() : parts.join(sep);
      let res;
      expect(() => (res = run(notes)), notes).not.toThrow();
      invariants(res);
      expect(() => recapMarkdown(res, {}, res.email.body, 'Nelson')).not.toThrow();
    }
  });
});
