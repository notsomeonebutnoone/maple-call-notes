import { describe, it, expect } from 'vitest';
import { parseNotes } from '../src/lib/parseNotes.js';
import { LAKESHORE_NOTES, DEFAULT_SETTINGS } from '../src/lib/example.js';
import { trackerCsv, recapMarkdown } from '../src/lib/exporters.js';

const lakeshore = () => parseNotes(LAKESHORE_NOTES, DEFAULT_SETTINGS);

describe('Lakeshore CU example', () => {
  const r = lakeshore();
  const find = (re) => r.items.find((i) => re.test(i.title));

  it('captures every line of the notes', () => {
    expect(r.clauses).toHaveLength(11);
    expect(r.dropped).toHaveLength(0);
    r.clauses.forEach((c) => expect(c.maps.length).toBeGreaterThan(0));
  });

  it('finds the people, their roles and the client', () => {
    expect(r.client).toBe('Lakeshore CU');
    expect(r.people.dana.role).toBe('COO');
    expect(r.people.raj.role).toBe('IT lead');
    expect(r.people.priya.role).toBe('assistant to Dana');
  });

  it('routes new asks to the founder as decisions', () => {
    expect(find(/joint accounts/i)).toMatchObject({ type: 'Decision', owner: 'Nelson', status: 'Needs decision' });
    const lending = find(/lending workflow/i);
    expect(lending).toMatchObject({ type: 'Decision', owner: 'Nelson' });
    expect(lending.src).toEqual(['L7', 'L8']);
  });

  it('tracks what each side owes with resolved dates', () => {
    expect(find(/API docs/)).toMatchObject({ type: 'They owe', owner: 'Raj', due: 'Fri 18 Dec or week of Mon 21 Dec', status: 'Waiting' });
    expect(find(/revised timeline/i)).toMatchObject({ type: 'We owe', owner: 'Maple', status: 'Blocked' });
  });

  it('keeps the meeting, the compliance gate and the cc rule', () => {
    expect(find(/check-in/i)).toMatchObject({ owner: 'Dana', title: 'Next check-in: Thu 17 Dec or Fri 18 Dec' });
    expect(find(/compliance/i)).toMatchObject({ type: 'Gate', owner: 'Unknown, ask Raj' });
    expect(find(/^Cc Priya/)).toBeTruthy();
    expect(r.email.cc).toEqual(['Priya (assistant to Dana)']);
    expect(r.email.to).toEqual(['Dana (COO)', 'Raj (IT lead)']);
  });

  it('asks the founder about scope, price, owners, dependencies and dates', () => {
    const qs = r.qs.map((q) => q.text).join('\n');
    expect(qs).toMatch(/joint accounts.*paid change/);
    expect(qs).toMatch(/price range/);
    expect(qs).toMatch(/compliance review/);
    expect(qs).toMatch(/revised timeline go out before Raj/);
    expect(qs).toMatch(/after the check-in on Thu 17 Dec/);
  });

  it('writes a follow-up that does not commit to undecided work', () => {
    const b = r.email.body;
    expect(b).toMatch(/^Hi Dana and Raj,/);
    expect(b).toMatch(/Dana, could you confirm which works\?/);
    expect(b).toMatch(/Raj, who should we work with on that review\?/);
    expect(b).not.toMatch(/we will (build|deliver) (joint|lending)/i);
  });

  it('exports CSV and a full recap', () => {
    expect(trackerCsv(r, {}).split('\n')).toHaveLength(r.items.length + 1);
    expect(recapMarkdown(r, {}, r.email.body, 'Nelson')).toMatch(/^# maple: Lakeshore CU recap/);
  });
});

describe('other calls', () => {
  const notes = `sync with Tom (CTO) at Acme Corp, monday
- discussed data migration
- tom worried about downtime
- we'll send a migration plan by fri
- tom to share db credentials tomorrow
- legal needs to sign off on DPA
- next call wed
- random: they're hiring a new PM`;
  const r = parseNotes(notes, { ...DEFAULT_SETTINGS, callDate: '2026-12-14' });

  it('never drops a line it cannot classify', () => {
    expect(r.dropped).toHaveLength(0);
    const review = r.items.find((i) => i.type === 'Review');
    expect(review.title).toMatch(/hiring a new PM/);
    expect(r.qs.some((q) => q.kind === 'unplaced')).toBe(true);
  });

  it('reads org names, relative dates and dependencies', () => {
    expect(r.client).toBe('Acme Corp');
    expect(r.email.to).toEqual(['Tom (CTO)']);
    expect(r.items.find((i) => /credentials/.test(i.title))).toMatchObject({ owner: 'Tom', due: 'Tue 15 Dec' });
    expect(r.items.find((i) => /migration plan/.test(i.title))).toMatchObject({ status: 'Blocked', due: 'Fri 18 Dec' });
  });

  it('flags a negative mood as a question', () => {
    expect(r.qs.some((q) => q.kind === 'risk' && /worried/.test(q.text))).toBe(true);
  });

  it('flags a weekday that does not match the date', () => {
    const m = parseNotes('call with Ana (CEO), beta co, mon. next check in fri the 17th, ana to confirm.', { ...DEFAULT_SETTINGS, callDate: '2026-12-14' });
    expect(m.qs.some((q) => /the 17 is a Thursday/.test(q.text))).toBe(true);
  });

  it('handles empty notes', () => {
    const e = parseNotes('', DEFAULT_SETTINGS);
    expect(e.items).toHaveLength(0);
    expect(e.clauses).toHaveLength(0);
  });
});
