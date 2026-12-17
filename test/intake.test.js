// Files in: whatever a notes app, a recorder or a mail app saves, read as plain text in the browser.
import { describe, it, expect } from 'vitest';
import { importFile, emlToText, srtToVtt, htmlToText, decodeQuotedPrintable, decodeWords } from '../src/lib/intake.js';
import { parseNotes } from '../src/lib/parseNotes.js';
import { DEFAULT_SETTINGS } from '../src/lib/example.js';

const EML = [
  'Return-Path: <ana.ruiz@kestrelfreight.com>',
  'From: Ana Ruiz <ana.ruiz@kestrelfreight.com>',
  'To: Nelson Ortiz <nelson@maple.vc>',
  'Cc: Tom Becker <tom.becker@kestrelfreight.com>',
  'Subject: =?UTF-8?Q?Dispatch_pilot_=E2=80=94_next_steps?=',
  'Date: Tue, 15 Dec 2026 10:02:00 +0000',
  'MIME-Version: 1.0',
  'Content-Type: multipart/alternative; boundary="b1"',
  '',
  '--b1',
  'Content-Type: text/plain; charset=UTF-8',
  'Content-Transfer-Encoding: quoted-printable',
  '',
  'Hi Nelson,',
  '',
  'Tom will send the carrier rate sheets by Monday. Can you send the pilot pl=',
  'an by Thursday? Caf=C3=A9 chat was great.',
  '',
  '--b1',
  'Content-Type: text/html; charset=UTF-8',
  '',
  '<p>Hi Nelson,</p><p>HTML copy</p>',
  '--b1--',
].join('\r\n');

describe('saved emails (.eml)', () => {
  it('keeps the headers a person would copy and the plain-text body', () => {
    const t = emlToText(EML);
    expect(t).toMatch(/^From: Ana Ruiz <ana.ruiz@kestrelfreight.com>$/m);
    expect(t).toMatch(/^Cc: Tom Becker <tom.becker@kestrelfreight.com>$/m);
    expect(t).toMatch(/^Subject: Dispatch pilot — next steps$/m);
    expect(t).toContain('Can you send the pilot plan by Thursday? Café chat was great.');
    expect(t).not.toContain('HTML copy');
    expect(t).not.toMatch(/Return-Path|MIME-Version|boundary|--b1/);
  });

  it('parses into owners and the right addresses', () => {
    const r = parseNotes(importFile('thread.eml', EML).text, DEFAULT_SETTINGS);
    expect(r.items.some((i) => /rate sheets/i.test(i.title) && i.owner === 'Tom')).toBe(true);
  });

  it('falls back to the HTML part when there is no plain text', () => {
    const raw = 'From: a@b.co\nSubject: x\nContent-Type: text/html\n\n<div>raj sends <b>docs</b> fri<br>dana&nbsp;confirms</div><script>alert(1)</script>';
    const t = emlToText(raw);
    expect(t).toContain('raj sends docs fri\ndana confirms');
    expect(t).not.toMatch(/<|alert/);
  });

  it('decodes base64 bodies and encoded names', () => {
    const raw = `From: =?utf-8?B?${Buffer.from('José Núñez').toString('base64')}?= <jose@x.io>\nContent-Transfer-Encoding: base64\n\n${Buffer.from('raj sends docs fri ✓').toString('base64')}`;
    const t = emlToText(raw);
    expect(t).toContain('From: José Núñez <jose@x.io>');
    expect(t).toContain('raj sends docs fri ✓');
  });

  it('is detected without the .eml name, from its headers', () => {
    expect(importFile('', 'From: a@b.co\nTo: c@d.co\nSubject: hi\n\nbody here').format).toBe('email');
    expect(importFile('', 'from the call: raj sends docs').format).toBe('text');
  });
});

describe('captions (.srt) and transcripts (.vtt)', () => {
  const SRT = '1\r\n00:00:01,200 --> 00:00:04,500\r\nNelson Ortiz: Thanks for the time.\r\n\r\n2\r\n00:00:05,000 --> 00:00:12,000\r\nPriya Shah: I’ll send the volume numbers by Friday.\r\n';
  it('turns SubRip into WebVTT without cue numbers', () => {
    const v = srtToVtt(SRT);
    expect(v.startsWith('WEBVTT')).toBe(true);
    expect(v).toContain('00:00:01.200 --> 00:00:04.500');
    expect(v).not.toMatch(/^\d+$/m);
  });

  it('a .srt file parses with the speaker as owner', () => {
    const r = parseNotes(importFile('call.srt', SRT).text, DEFAULT_SETTINGS);
    expect(r.items.some((i) => /volume numbers/i.test(i.title) && /Priya/.test(i.owner))).toBe(true);
    expect(r.dropped).toHaveLength(0);
  });

  it('a .vtt file passes through untouched', () => {
    const v = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nhi';
    expect(importFile('x.vtt', v)).toEqual({ text: v, format: 'transcript' });
  });

  it('keeps a number that is part of the words', () => {
    expect(srtToVtt('1\n00:00:01,000 --> 00:00:02,000\n14\nclinics')).toContain('\n14\nclinics');
  });
});

describe('other files', () => {
  it('reads markdown and text as they are, minus a byte-order mark', () => {
    expect(importFile('notes.md', '\uFEFF# Sync\n- raj sends docs')).toEqual({ text: '# Sync\n- raj sends docs', format: 'md' });
  });

  it('reads a saved web page as text', () => {
    const t = importFile('notes.html', '<html><head><title>T</title><style>p{}</style></head><body><h1>Sync</h1><ul><li>raj &amp; dana</li><li>fri</li></ul></body></html>').text;
    expect(t).toBe('Sync\n\n- raj & dana\n- fri');
  });

  it('reads JSON exports that hold the text in a common field', () => {
    expect(importFile('otter.json', JSON.stringify({ transcript: 'raj sends docs' })).text).toBe('raj sends docs');
    expect(importFile('x.json', '{"a":1}').text).toBe('{"a":1}');
  });

  it('turns away files it can’t read, with a reason a person can act on', () => {
    for (const n of ['a.docx', 'b.pdf', 'c.png', 'd.mp3', 'e.zip']) expect(importFile(n, 'x').error, n).toMatch(/copy the text|can’t be read/i);
    expect(importFile('empty.txt', '   \n').error).toMatch(/empty/);
    expect(importFile('bin.txt', '\u0000\u0001\u0002'.repeat(20) + 'abc').error).toMatch(/plain text/);
  });

  it('decodes quoted-printable soft breaks and multi-byte characters', () => {
    expect(decodeQuotedPrintable('caf=C3=A9 =\nok =E2=9C=93')).toBe('café ok ✓');
    expect(decodeWords('=?UTF-8?Q?a_b?= and =?x?B?' + Buffer.from('c').toString('base64') + '?=')).toBe('a b and c');
  });

  it('keeps HTML entities as characters, never as markup', () => {
    expect(htmlToText('&lt;script&gt;x&lt;/script&gt; &#9989; &#x1F341;')).toBe('<script>x</script> ✅ 🍁');
  });
});
