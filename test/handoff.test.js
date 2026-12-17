// Getting the work out: mail drafts, calendars, issue trackers, Slack, webhooks and share links.
// None of these send anything by themselves; they build links and payloads the user opens or sends.
import { describe, it, expect, vi } from 'vitest';
import { parseNotes, buildEmail } from '../src/lib/parseNotes.js';
import { exampleCall, DEFAULT_SETTINGS } from '../src/lib/example.js';
import {
  isEmail, parseAddressList, formatAddress, bareList, defaultRecipients, composeUrl, composePlan, LIMITS,
  calendarUrl, linearIssueUrl, githubIssueUrl, slackRecap, webhookPayload, checkWebhookUrl, sendWebhook,
  encodeShare, decodeShare, readIntake, bookmarklet, MAX_INTAKE,
} from '../src/lib/handoff.js';

const load = (id) => { const c = exampleCall(id); const r = parseNotes(c.notes, c.settings); return { c, r, e: buildEmail(r) }; };
const qs = (url) => Object.fromEntries(new URL(url).searchParams);

describe('addresses', () => {
  it('accepts real addresses and rejects junk', () => {
    ['a@b.co', 'ana.ruiz@kestrelfreight.com', 'x+tag@sub.domain.io'].forEach((a) => expect(isEmail(a), a).toBe(true));
    ['', 'dana', 'a@b', '@b.com', 'a b@c.com', 'a@b.c', 'javascript:alert(1)@x.com>'].forEach((a) => expect(isEmail(a), a).toBe(false));
  });

  it('reads name <address> lists split by commas, semicolons or new lines', () => {
    const l = parseAddressList('Dana Lee <dana@lakeshore.org>; raj@lakeshore.org,\n"Priya" <priya@x.io>, bob');
    expect(l.map((a) => a.email)).toEqual(['dana@lakeshore.org', 'raj@lakeshore.org', 'priya@x.io', 'bob']);
    expect(l.map((a) => a.name)).toEqual(['Dana Lee', '', 'Priya', '']);
    expect(l.map((a) => a.valid)).toEqual([true, true, true, false]);
  });

  it('formats and strips names for links', () => {
    expect(formatAddress({ name: 'Ana Ruiz', email: 'ana@k.com' })).toBe('Ana Ruiz <ana@k.com>');
    expect(formatAddress({ name: 'Ruiz, Ana <x>', email: 'ana@k.com' })).toBe('Ruiz Ana x <ana@k.com>');
    expect(bareList('Ana Ruiz <ana@k.com>, nope, tom@k.com')).toBe('ana@k.com,tom@k.com');
  });

  it('fills To and Cc from a pasted email thread', () => {
    const { e } = load('kestrel');
    const d = defaultRecipients(e);
    expect(d.to).toBe('Ana Ruiz <ana.ruiz@kestrelfreight.com>');
    expect(d.cc).toBe('Tom Becker <tom.becker@kestrelfreight.com>');
    expect(d.missing).toEqual([]);
  });

  it('names the people it has no address for when the notes are plain notes', () => {
    const d = defaultRecipients(load('lakeshore').e);
    expect(d.to).toBe('');
    expect(d.missing).toEqual(expect.arrayContaining(['Dana', 'Raj']));
  });
});

describe('mail drafts', () => {
  const { e } = load('kestrel');
  const d = defaultRecipients(e);
  const msg = { to: d.to, cc: d.cc, subject: e.subject, body: e.body };

  it('Gmail compose link carries to, cc, subject and body exactly', () => {
    const u = composeUrl('gmail', msg);
    expect(u.startsWith('https://mail.google.com/mail/?view=cm&fs=1&')).toBe(true);
    const p = qs(u);
    expect(p.to).toBe('ana.ruiz@kestrelfreight.com');
    expect(p.cc).toBe('tom.becker@kestrelfreight.com');
    expect(p.su).toBe(e.subject);
    expect(p.body).toBe(e.body);
  });

  it('Outlook compose links (work and personal) carry the same', () => {
    for (const [app, host] of [['outlook', 'outlook.office.com'], ['outlook-personal', 'outlook.live.com']]) {
      const u = new URL(composeUrl(app, msg));
      expect(u.host).toBe(host);
      expect(u.pathname).toMatch(/deeplink\/compose$/);
      expect(u.searchParams.get('subject')).toBe(e.subject);
      expect(u.searchParams.get('body')).toBe(e.body);
      expect(u.searchParams.get('to')).toBe('ana.ruiz@kestrelfreight.com');
    }
  });

  it('mailto link uses CRLF line breaks and encodes everything', () => {
    const u = composeUrl('mailto', msg);
    expect(u.startsWith('mailto:ana.ruiz%40kestrelfreight.com?')).toBe(true);
    expect(u).toContain('%0D%0A');
    expect(u).not.toMatch(/[\s<>"]/);
    const body = decodeURIComponent(u.match(/body=([^&]*)/)[1]);
    expect(body.replace(/\r\n/g, '\n')).toBe(e.body);
  });

  it('works with no recipients at all', () => {
    expect(composeUrl('mailto', { subject: 'Hi', body: 'x' })).toBe('mailto:?subject=Hi&body=x');
    expect(qs(composeUrl('gmail', { subject: 'Hi', body: 'x' })).to).toBeUndefined();
  });

  it('keeps hostile text inside the parameters', () => {
    const evil = { to: 'a@b.co', subject: 'x&to=evil@x.com', body: 'line\n&cc=evil@x.com#frag ?q=1 %0A' };
    for (const app of ['gmail', 'outlook']) {
      const p = qs(composeUrl(app, evil));
      expect(p.to).toBe('a@b.co');
      expect(p.cc).toBeUndefined();
      expect(p.su ?? p.subject).toBe(evil.subject);
      expect(p.body).toBe(evil.body);
    }
    const m = composeUrl('mailto', evil);
    expect(m.split('?')[0]).toBe('mailto:a%40b.co');
    expect(m.match(/[?&]cc=/g)).toBeNull();
  });

  it('drops invalid addresses from links rather than sending to them', () => {
    expect(qs(composeUrl('gmail', { to: 'dana, raj@x.com', subject: 's', body: 'b' })).to).toBe('raj@x.com');
  });

  it('a long email opens without its body and hands the body over by clipboard', () => {
    const long = { ...msg, body: 'word '.repeat(3000) };
    for (const app of ['mailto', 'gmail', 'outlook']) {
      const p = composePlan(app, long);
      expect(p.copyBody, app).toBe(true);
      expect(p.url.length).toBeLessThanOrEqual(LIMITS[app]);
      expect(decodeURIComponent(p.url)).toMatch(/copied to your clipboard/);
    }
    for (const app of ['mailto', 'gmail', 'outlook']) expect(composePlan(app, msg).copyBody, app).toBe(false);
  });

  it('every example fits a mailto link', () => {
    for (const id of ['lakeshore', 'brightwater', 'kestrel']) expect(composePlan('mailto', { subject: load(id).e.subject, body: load(id).e.body }).copyBody, id).toBe(false);
  });

  it('refuses an unknown mail app', () => expect(() => composeUrl('pigeon', msg)).toThrow());
});

describe('calendar', () => {
  it('a timed check-in becomes a 30-minute Google event with guests', () => {
    const { c, r } = load('brightwater');
    const p = qs(calendarUrl('google', r, r.items, { client: c.settings.client, guests: 'Priya <priya@b.com>, will@b.com', tz: 'Asia/Kolkata' }));
    expect(p.action).toBe('TEMPLATE');
    expect(p.dates).toBe('20261222T150000/20261222T153000');
    expect(p.add).toBe('priya@b.com,will@b.com');
    expect(p.ctz).toBe('Asia/Kolkata');
    expect(p.text).toMatch(/^maple: Brightwater/);
    expect(p.details).toMatch(/Open items:/);
  });

  it('an undated-time check-in is an all-day hold', () => {
    const { r } = load('kestrel');
    const p = qs(calendarUrl('google', r, r.items));
    expect(p.dates).toMatch(/^\d{8}\/\d{8}$/);
    const [a, b] = p.dates.split('/');
    expect(+b - +a).toBeGreaterThanOrEqual(1);
    expect(p.ctz).toBeUndefined();
  });

  it('Outlook gets the same slot', () => {
    const { r } = load('brightwater');
    const p = qs(calendarUrl('outlook', r, r.items));
    expect(p.startdt).toBe('2026-12-22T15:00:00');
    expect(p.enddt).toBe('2026-12-22T15:30:00');
    expect(p.allday).toBeUndefined();
    const k = qs(calendarUrl('outlook', load('kestrel').r, load('kestrel').r.items));
    expect(k.allday).toBe('true');
    expect(k.startdt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('gives null when the notes name no next meeting date', () => {
    const r = parseNotes('raj sends docs fri', DEFAULT_SETTINGS);
    expect(calendarUrl('google', r, r.items)).toBeNull();
  });

  it('crosses month and year ends', () => {
    const r = parseNotes('next check-in thu 31 dec at 4:30pm', { ...DEFAULT_SETTINGS, callDate: '2026-12-29' });
    const p = qs(calendarUrl('google', r, r.items));
    expect(p.dates).toBe('20261231T163000/20261231T170000');
  });
});

describe('issue trackers', () => {
  const { r } = load('lakeshore');
  const item = r.items.find((i) => i.type === 'They owe');

  it('Linear link opens a new issue with the title and the note lines', () => {
    const u = new URL(linearIssueUrl(r, item, {}));
    expect(u.host).toBe('linear.new');
    expect(u.searchParams.get('title')).toBe(item.title);
    const d = u.searchParams.get('description');
    expect(d).toContain(`Owner: ${item.owner}`);
    expect(d).toContain(`Due: ${item.due}`);
    expect(d).toMatch(/^> /m);
  });

  it('GitHub link takes owner/repo, a full URL or a .git URL', () => {
    for (const repo of ['acme/pilot', 'https://github.com/acme/pilot', 'https://github.com/acme/pilot.git', ' acme/pilot/ ']) {
      const u = new URL(githubIssueUrl(repo, r, item, {}));
      expect(u.pathname, repo).toBe('/acme/pilot/issues/new');
      expect(u.searchParams.get('labels')).toBe('maple');
    }
  });

  it('GitHub link refuses anything that isn’t a repo name', () => {
    ['', 'acme', 'acme/pilot/issues', '../../x/y', 'evil.com/a b', 'javascript:alert(1)'].forEach((repo) => expect(githubIssueUrl(repo, r, item, {}), repo).toBeNull());
  });

  it('a status you set shows in the issue', () => {
    const d = new URL(linearIssueUrl(r, item, { [`${item.type}|${item.title}`]: 'Done' })).searchParams.get('description');
    expect(d).toContain('Status: Done');
  });
});

describe('Slack', () => {
  it('groups the tracker under bold headings with statuses', () => {
    const { r } = load('lakeshore');
    const s = slackRecap(r, r.items, {}, { lead: 'Nelson', callDate: '2026-12-15' });
    expect(s.split('\n')[0]).toMatch(/^\*Lakeshore CU · .+\* \(2026-12-15\)$/);
    expect(s).toMatch(/^\*We owe\*$/m);
    expect(s).toMatch(/^\*They owe\*$/m);
    expect(s).toMatch(/^\*Questions for Nelson\*$/m);
    expect(s).toMatch(/^• .+ · _(Open|Waiting|Blocked|Needs decision|Scheduled|Agreed|Needs owner|Noted|Ongoing)_$/m);
  });

  it('escapes Slack control characters so notes can’t ping or link', () => {
    const r = parseNotes('raj to send <!channel> docs & <https://evil.example|click> fri', DEFAULT_SETTINGS);
    const s = slackRecap(r, r.items, {});
    expect(s).not.toMatch(/<!channel>|<https?:/);
    expect(s).toContain('&lt;!channel&gt;');
    expect(s).toContain('&amp;');
  });

  it('leaves Done work out but keeps what was agreed', () => {
    const { r } = load('lakeshore');
    const it0 = r.items.find((i) => i.type === 'We owe');
    const s = slackRecap(r, r.items, { [`${it0.type}|${it0.title}`]: 'Done' });
    expect(s).not.toContain(it0.title);
  });
});

describe('webhooks', () => {
  const { c, r, e } = load('kestrel');
  const payload = webhookPayload({ r, items: r.items, statuses: {}, email: e, settings: c.settings });

  it('payload is versioned JSON with items, questions and the email', () => {
    expect(payload.source).toBe('maple-call-notes');
    expect(payload.version).toBe(1);
    expect(payload.items).toHaveLength(r.items.length);
    expect(payload.items[0]).toEqual(expect.objectContaining({ id: expect.any(String), type: expect.any(String), title: expect.any(String), owner: expect.any(String), due: expect.any(String), status: expect.any(String), lines: expect.any(Array) }));
    expect(payload.questions).toHaveLength(r.qs.length);
    expect(payload.email.subject).toBe(e.subject);
    expect(payload.coverage.captured).toBe(payload.coverage.total);
    expect(() => JSON.parse(JSON.stringify(payload))).not.toThrow();
    expect(JSON.stringify(payload)).not.toMatch(/undefined|NaN/);
  });

  it('accepts only public https addresses', () => {
    expect(checkWebhookUrl('https://hooks.zapier.com/hooks/catch/1/abc').ok).toBe(true);
    expect(checkWebhookUrl('https://hooks.slack.com/services/T/B/x').slack).toBe(true);
    ['', 'hooks.zapier.com/x', 'http://hooks.zapier.com/x', 'ftp://x.com', 'https://localhost:3000/x', 'https://127.0.0.1/x', 'https://192.168.1.5/x', 'https://10.0.0.1/x', 'javascript:alert(1)']
      .forEach((u) => expect(checkWebhookUrl(u).ok, u).toBe(false));
  });

  it('posts JSON as text/plain so no preflight is needed, and reads the answer when allowed', async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200 }));
    const res = await sendWebhook('https://hooks.zapier.com/hooks/catch/1/abc', payload, { fetchImpl: f });
    expect(res).toEqual(expect.objectContaining({ ok: true, confirmed: true }));
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://hooks.zapier.com/hooks/catch/1/abc');
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toMatch(/^text\/plain/);
    expect(JSON.parse(init.body).items).toHaveLength(r.items.length);
  });

  it('falls back to a blind send when the hook blocks browsers, and says so', async () => {
    const f = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce({ type: 'opaque' });
    const res = await sendWebhook('https://hook.eu1.make.com/abc', payload, { fetchImpl: f });
    expect(res).toEqual({ ok: true, confirmed: false });
    expect(f.mock.calls[1][1].mode).toBe('no-cors');
  });

  it('reports a hook that answers with an error', async () => {
    const res = await sendWebhook('https://n8n.example.com/webhook/x', payload, { fetchImpl: async () => ({ ok: false, status: 404 }) });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/404/);
  });

  it('reports a send that never left', async () => {
    const res = await sendWebhook('https://n8n.example.com/webhook/x', payload, { fetchImpl: async () => { throw new TypeError('offline'); } });
    expect(res.ok).toBe(false);
  });

  it('Slack incoming webhooks get the Slack message as a form post', async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200 }));
    await sendWebhook('https://hooks.slack.com/services/T/B/x', payload, { fetchImpl: f, slackText: '*hi*' });
    const init = f.mock.calls[0][1];
    expect(init.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    expect(JSON.parse(new URLSearchParams(init.body).get('payload'))).toEqual({ text: '*hi*' });
  });

  it('never calls the network for a bad address', async () => {
    const f = vi.fn();
    const res = await sendWebhook('http://insecure.example.com', payload, { fetchImpl: f });
    expect(res.ok).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
});

describe('share links', () => {
  it('round-trips a call with edits, statuses, tone and recipients', async () => {
    const call = { ...exampleCall('lakeshore'), statuses: { 'We owe|x': 'Done' }, edits: { 'They owe|y': { due: 'Mon' } }, tone: 'formal', recipients: { to: 'dana@l.org' } };
    const tok = await encodeShare(call);
    expect(tok).toMatch(/^z[A-Za-z0-9_-]+$/);
    const back = await decodeShare(tok);
    expect(back).toEqual({ notes: call.notes, settings: call.settings, statuses: call.statuses, edits: call.edits, tone: 'formal', recipients: { to: 'dana@l.org' } });
  });

  it('compresses: the Lakeshore call fits in a link under 2,000 characters', async () => {
    const tok = await encodeShare(exampleCall('lakeshore'));
    expect(tok.length).toBeLessThan(2000);
    const plain = Buffer.from(JSON.stringify({ v: 1, notes: exampleCall('lakeshore').notes, settings: exampleCall('lakeshore').settings })).toString('base64url');
    expect(tok.length).toBeLessThan(plain.length * 0.8);
  });

  it('keeps emoji, accents and right-to-left text intact', async () => {
    const notes = 'Café sync 🍁 with José — مرحبا — 日本語 notes\nraj sends docs fri';
    expect((await decodeShare(await encodeShare({ notes }))).notes).toBe(notes);
  });

  it('handles a 200,000-character call', async () => {
    const notes = 'raj sends the api docs fri. '.repeat(7200);
    expect((await decodeShare(await encodeShare({ notes }))).notes).toBe(notes);
  });

  it('reads the uncompressed form too', async () => {
    const plain = 'p' + Buffer.from(JSON.stringify({ v: 1, notes: 'hi' })).toString('base64url');
    expect((await decodeShare(plain)).notes).toBe('hi');
  });

  it('rejects broken or hostile tokens without throwing anything odd', async () => {
    for (const t of ['', 'x', 'z!!!', 'zAAAA', 'p' + Buffer.from('{"v":2,"notes":"x"}').toString('base64url'), 'p' + Buffer.from('[1,2]').toString('base64url'), 'p' + Buffer.from('not json').toString('base64url')]) {
      await expect(decodeShare(t), t).rejects.toThrow();
    }
  });

  it('drops unexpected fields and wrong types', async () => {
    const tok = 'p' + Buffer.from(JSON.stringify({ v: 1, notes: 'n', settings: 'x', statuses: [1], id: 'hack', __proto__: { a: 1 }, emailOverride: 'spoof' })).toString('base64url');
    const back = await decodeShare(tok);
    expect(back).toEqual({ notes: 'n' });
  });
});

describe('notes coming in by link', () => {
  it('reads a share token, notes in the hash or query, and the phone share sheet', () => {
    expect(readIntake('https://m.app/#share=zabc')).toEqual({ kind: 'share', token: 'zabc' });
    expect(readIntake('https://m.app/#notes=raj%20sends%20docs')).toEqual({ kind: 'notes', notes: 'raj sends docs' });
    expect(readIntake('https://m.app/?notes=a%0Ab')).toEqual({ kind: 'notes', notes: 'a\nb' });
    expect(readIntake('https://m.app/?title=Call%20notes&text=raj%20sends%20docs&url=https%3A%2F%2Fnotion.so%2Fx')).toEqual({ kind: 'notes', notes: 'Call notes\n\nraj sends docs\n\nhttps://notion.so/x' });
  });

  it('ignores a plain visit and repeated share parts', () => {
    expect(readIntake('https://m.app/')).toBeNull();
    expect(readIntake('https://m.app/#email')).toBeNull();
    expect(readIntake('not a url')).toBeNull();
    expect(readIntake('https://m.app/?title=same&text=same').notes).toBe('same');
  });

  it('caps very large intake', () => {
    expect(readIntake('https://m.app/#notes=' + 'a'.repeat(MAX_INTAKE + 50)).notes).toHaveLength(MAX_INTAKE);
  });

  it('the bookmarklet sends the selection, or the page text, to this site', () => {
    const code = bookmarklet('https://maple-call-notes.vercel.app/');
    expect(code.startsWith('javascript:')).toBe(true);
    expect(code).toContain('"https://maple-call-notes.vercel.app/#notes="');
    expect(code).toContain('getSelection()');
    expect(code).toContain('encodeURIComponent');
    // it is valid JavaScript
    expect(() => new Function(code.replace(/^javascript:/, ''))).not.toThrow();
  });
});
