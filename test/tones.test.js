// Email tones: five ways to write the same recap. A tone changes the wording, never the facts.
import { describe, it, expect } from 'vitest';
import { parseNotes, applyEdits, buildEmail, TONES } from '../src/lib/parseNotes.js';
import { EXAMPLES, exampleCall, DEFAULT_SETTINGS } from '../src/lib/example.js';

const IDS = TONES.map((t) => t[0]);
const calls = EXAMPLES.map((ex) => { const c = exampleCall(ex.id); return [ex.id, parseNotes(c.notes, c.settings)]; });
const bullets = (body) => body.split('\n').filter((l) => /^- /.test(l));
const CONTRACTION = /\b(we|you|they|i|it|that|there|here|let|don|can|won|isn|aren|doesn|didn|what|who)[’'](ll|re|ve|d|s|t|m)\b/i;

describe('tone list', () => {
  it('offers five tones, each with a label and a one-line hint', () => {
    expect(IDS).toEqual(['concise', 'standard', 'detailed', 'formal', 'friendly']);
    TONES.forEach(([, label, hint]) => { expect(label).toMatch(/^[A-Z]/); expect(hint.length).toBeGreaterThan(5); });
  });
});

describe.each(calls)('%s call', (id, r) => {
  const by = Object.fromEntries(IDS.map((t) => [t, buildEmail(r, r.items, { tone: t })]));

  it('standard is the same email as before tones existed', () => {
    expect(by.standard.body).toBe(buildEmail(r).body);
    expect(by.standard.subject).toBe(buildEmail(r).subject);
  });

  it('an unknown tone falls back to standard', () => {
    expect(buildEmail(r, r.items, { tone: 'shouty' }).body).toBe(by.standard.body);
    expect(buildEmail(r, r.items, { tone: 'shouty' }).tone).toBe('standard');
  });

  it('every tone keeps every bullet: same facts, different words', () => {
    const n = bullets(by.standard.body).length;
    for (const t of ['formal', 'friendly', 'detailed']) expect(bullets(by[t].body).length, t).toBeGreaterThanOrEqual(n);
    // concise may merge nothing away either: every owed item still has a line
    const owed = r.items.filter((i) => /We owe|They owe/.test(i.type) && i.status !== 'Done').length;
    expect(bullets(by.concise.body).length).toBeGreaterThanOrEqual(owed);
  });

  it('every tone keeps the dates the standard email gives', () => {
    const dates = by.standard.body.match(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d{1,2} [A-Z][a-z]{2}\b/g) || [];
    for (const t of IDS) for (const d of dates) expect(by[t].body, `${t} lost ${d}`).toContain(d);
  });

  it('formal has no contractions and a formal greeting and sign-off', () => {
    expect(by.formal.body).not.toMatch(CONTRACTION);
    expect(by.formal.body).toMatch(/^Dear /);
    expect(by.formal.body).toMatch(/Kind regards,/);
    expect(by.formal.subject).toMatch(/summary and next steps$|^Re: /);
  });

  it('concise is the shortest and detailed the longest', () => {
    const len = (t) => by[t].body.length;
    expect(len('concise')).toBeLessThan(len('standard'));
    expect(len('detailed')).toBeGreaterThan(len('standard'));
    for (const t of IDS) expect(len('concise')).toBeLessThanOrEqual(len(t));
  });

  it('detailed gives owner, date and status under each open item and lists the dates', () => {
    const lines = by.detailed.body.split('\n');
    lines.forEach((l, i) => {
      if (/^- /.test(l) && !lines.slice(0, i).some((x) => /^(Agreed|What we agreed)/i.test(x) && !lines.slice(lines.indexOf(x), i).some((y) => y === ''))) {
        // bullets outside the agreed block are followed by their meta line
        if (/^ {2}Owner: /.test(lines[i + 1] || '')) expect(lines[i + 1]).toMatch(/Owner: .+ · Due: .+ · Status: .+/);
      }
    });
    expect(lines.filter((l) => /^ {2}Owner: /.test(l)).length).toBeGreaterThan(0);
    expect(by.detailed.body).toMatch(/^Call: /m);
  });

  it('friendly is upbeat but makes no promise the standard email doesn’t make', () => {
    expect(by.friendly.body).toMatch(/Great talking|Cheers/);
    const promises = (b) => (b.match(/we’ll send/gi) || []).length;
    expect(promises(by.friendly.body)).toBe(promises(by.standard.body));
  });

  it('no tone leaks placeholders or broken text', () => {
    for (const t of IDS) {
      expect(by[t].body, t).not.toMatch(/undefined|NaN|\[object Object\]|null|\s,|,,|\.\.(?!\.)/);
      expect(by[t].tone).toBe(t);
    }
  });

  it('every tone carries the same recipients', () => {
    for (const t of IDS) {
      expect(by[t].to).toEqual(by.standard.to);
      expect(by[t].toAddr).toEqual(by.standard.toAddr);
      expect(by[t].ccAddr).toEqual(by.standard.ccAddr);
    }
  });
});

describe('tones follow your tracker edits', () => {
  it('an edited title shows in every tone', () => {
    const c = exampleCall('lakeshore'); const r = parseNotes(c.notes, c.settings);
    const we = r.items.find((i) => i.type === 'We owe');
    const items = applyEdits(r.items, { [`${we.type}|${we.title}`]: { title: 'Send the signed pilot agreement' } }, {});
    for (const t of IDS) expect(buildEmail(r, items, { tone: t }).body.toLowerCase(), t).toContain('signed pilot agreement');
  });

  it('a row marked Done drops out of every tone', () => {
    const c = exampleCall('kestrel'); const r = parseNotes(c.notes, c.settings);
    const they = r.items.find((i) => i.type === 'They owe');
    const items = applyEdits(r.items, {}, { [`${they.type}|${they.title}`]: 'Done' });
    for (const t of IDS) expect(bullets(buildEmail(r, items, { tone: t }).body).length, t).toBeLessThan(bullets(buildEmail(r, r.items, { tone: t }).body).length);
  });
});

describe('formal writes out contractions from the notes too', () => {
  it('expands straight and curly apostrophes, any case', () => {
    const r = parseNotes("raj: I'll send the API docs fri\nwe don't need SSO\nDANA: we’re fine with the price, i’ll confirm by mon", DEFAULT_SETTINGS);
    const b = buildEmail(r, r.items, { tone: 'formal' }).body;
    expect(b).not.toMatch(CONTRACTION);
    expect(b).not.toMatch(/[’']ll\b|n[’']t\b/);
  });
});

describe('fuzz: 200 random note sets in every tone', () => {
  const words = ['raj', 'dana', 'we', 'they', 'send', 'docs', 'fri', 'next week', 'can you', 'maybe', 'pricing', 'compliance', 'by 12/22', 'N to decide', 'joint accounts', 'cc priya', 'no', 'not', '??', 'tues 3pm', 'I’ll', "we'll", 'don’t', "they're", 'will share'];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  it('never throws, never leaks placeholders, formal never contracts', () => {
    for (let n = 0; n < 200; n++) {
      const lines = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => Array.from({ length: 2 + Math.floor(rnd() * 8) }, () => words[Math.floor(rnd() * words.length)]).join(' '));
      const r = parseNotes(lines.join('\n'), DEFAULT_SETTINGS);
      for (const t of IDS) {
        const e = buildEmail(r, r.items, { tone: t });
        expect(e.body, `${t}: ${lines.join(' / ')}`).not.toMatch(/undefined|NaN|\[object Object\]/);
        if (t === 'formal') expect(e.body, lines.join(' / ')).not.toMatch(CONTRACTION);
      }
    }
  });
});
