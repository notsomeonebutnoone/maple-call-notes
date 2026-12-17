// Getting results out of the page and notes into it, with no server.
// Every function here is pure (or takes its I/O as an argument) so it can be tested in Node.
import { checkinSlot, slotStart, slotEnd, ymd, pad, statusOf } from './exporters.js';

// ---------- addresses ----------
const EMAIL = /^[^\s@<>(),;:"\[\]]+@[^\s@<>(),;:"\[\]]+\.[a-z]{2,}$/i;
export const isEmail = (s) => EMAIL.test(String(s || '').trim());

// "Dana Lee <dana@x.com>, raj@x.com; Priya" -> [{ name, email, valid }]
export function parseAddressList(str) {
  return String(str || '')
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = p.match(/^(.*?)<\s*([^<>\s]+)\s*>\s*$/);
      const name = (m ? m[1] : '').replace(/^["'\s]+|["'\s]+$/g, '');
      const email = (m ? m[2] : p).trim();
      return { name, email, valid: isEmail(email) };
    });
}
export const formatAddress = ({ name, email }) => (name && name !== email ? `${name.replace(/[<>",]/g, '')} <${email}>` : email);
export const addressList = (list) => list.filter((a) => a.email).map(formatAddress).join(', ');
// Bare addresses for URL handoffs: mail apps take names too, but some web composers choke on them.
export const bareList = (str) => parseAddressList(str).filter((a) => a.valid).map((a) => a.email).join(',');

// Default To and Cc from the email draft: people with a known address, and names still missing one.
export function defaultRecipients(email) {
  const pick = (list = []) => ({ value: addressList(list), missing: list.filter((a) => !a.email).map((a) => a.name) });
  const to = pick(email.toAddr), cc = pick(email.ccAddr);
  return { to: to.value, cc: cc.value, missing: [...to.missing, ...cc.missing] };
}

// ---------- mail composers ----------
// Some mail apps cut mailto links past ~2,000 characters; web composers take far more.
export const LIMITS = { mailto: 1900, gmail: 7500, outlook: 7500 };
const q = (params) => Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const crlf = (s) => String(s || '').replace(/\r?\n/g, '\r\n');

export function composeUrl(app, { to = '', cc = '', subject = '', body = '' }) {
  const toB = bareList(to), ccB = bareList(cc);
  let url;
  if (app === 'mailto') url = `mailto:${toB.split(',').map(encodeURIComponent).join(',')}?${q({ cc: ccB, subject, body: crlf(body) })}`;
  else if (app === 'gmail') url = `https://mail.google.com/mail/?${q({ view: 'cm', fs: '1', to: toB, cc: ccB, su: subject, body })}`;
  else if (app === 'outlook') url = `https://outlook.office.com/mail/deeplink/compose?${q({ to: toB, cc: ccB, subject, body })}`;
  else if (app === 'outlook-personal') url = `https://outlook.live.com/mail/0/deeplink/compose?${q({ to: toB, cc: ccB, subject, body })}`;
  else throw new Error(`unknown mail app: ${app}`);
  return url;
}
// When the body would push the link past the app's limit, open the draft without it and hand the body over by clipboard.
export function composePlan(app, msg) {
  const limit = LIMITS[app === 'outlook-personal' ? 'outlook' : app];
  const full = composeUrl(app, msg);
  if (full.length <= limit) return { url: full, copyBody: false };
  return { url: composeUrl(app, { ...msg, body: '(Paste the recap here: it was copied to your clipboard.)' }), copyBody: true };
}

// ---------- calendar ----------
const gcalStamp = (d) => `${ymd(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const isoLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

export function calendarUrl(app, r, items, { client = '', guests = '', tz } = {}) {
  const s = checkinSlot(r, items, { client });
  if (!s) return null;
  const next = new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate() + 1);
  if (app === 'google') {
    const dates = s.timed ? `${gcalStamp(slotStart(s))}/${gcalStamp(slotEnd(s))}` : `${ymd(s.date)}/${ymd(next)}`;
    return `https://calendar.google.com/calendar/render?${q({ action: 'TEMPLATE', text: s.title, dates, details: s.description, add: bareList(guests), ctz: s.timed ? tz : '' })}`;
  }
  if (app === 'outlook') {
    const p = s.timed
      ? { subject: s.title, startdt: isoLocal(slotStart(s)), enddt: isoLocal(slotEnd(s)), body: s.description, to: bareList(guests) }
      : { subject: s.title, startdt: `${s.date.getFullYear()}-${pad(s.date.getMonth() + 1)}-${pad(s.date.getDate())}`, enddt: `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`, allday: 'true', body: s.description, to: bareList(guests) };
    return `https://outlook.office.com/calendar/deeplink/compose?${q({ path: '/calendar/action/compose', rru: 'addevent', ...p })}`;
  }
  throw new Error(`unknown calendar: ${app}`);
}

// ---------- issue trackers ----------
const itemBody = (r, i, statuses) => [
  `Owner: ${i.owner}`, `Due: ${i.due}`, `Status: ${statusOf(i, statuses)}`, `Type: ${i.type}`,
  `Call: ${r.client || 'client call'}${r.topic ? `, ${r.topic}` : ''}`, `From note lines: ${i.src.join(', ')}`,
  '', 'What the notes said:', ...(r.clauses || []).filter((c) => i.src.includes(c.id)).map((c) => `> ${c.text}`),
].join('\n');

export const linearIssueUrl = (r, i, statuses) => `https://linear.new?${q({ title: i.title, description: itemBody(r, i, statuses) })}`;

export const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
export function githubIssueUrl(repo, r, i, statuses) {
  const clean = String(repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, '');
  if (!REPO.test(clean)) return null;
  return `https://github.com/${clean}/issues/new?${q({ title: i.title, body: itemBody(r, i, statuses), labels: 'maple' })}`;
}

// ---------- Slack ----------
const slackEsc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function slackRecap(r, items, statuses = {}, { lead = '', callDate = '' } = {}) {
  const live = items.filter((i) => statusOf(i, statuses) !== 'Done' || i.type === 'Agreed');
  const group = (label, type) => {
    const list = live.filter((i) => i.type === type);
    return list.length ? [`*${label}*`, ...list.map((i) => `• ${slackEsc(i.title)} (${slackEsc(i.owner)}, ${slackEsc(i.due)}) · _${slackEsc(statusOf(i, statuses))}_`)] : [];
  };
  const head = `*${slackEsc(r.client || 'Client call')}${r.topic ? ` · ${slackEsc(r.topic)}` : ''}*${callDate ? ` (${slackEsc(callDate)})` : ''}`;
  const qs = r.qs.length ? [`*Questions for ${slackEsc(lead || 'the founder')}*`, ...r.qs.map((x, n) => `${n + 1}. ${slackEsc(x.text)}`)] : [];
  return [head, ...group('We owe', 'We owe'), ...group('They owe', 'They owe'), ...group('Decisions', 'Decision'), ...group('Gates', 'Gate'), ...group('Meeting', 'Meeting'), ...group('Agreed', 'Agreed'), ...qs]
    .join('\n');
}

// ---------- webhooks (Zapier, Make, n8n, Slack) ----------
export function webhookPayload({ r, items, statuses = {}, email, settings = {} }) {
  return {
    source: 'maple-call-notes',
    version: 1,
    sentAt: new Date().toISOString(),
    call: { client: r.client || '', topic: r.topic || '', date: settings.callDate || '', founder: settings.lead || '', team: settings.org || '' },
    coverage: { captured: r.clauses.length - r.dropped.length, total: r.clauses.length },
    items: items.map((i) => ({ id: i.id, type: i.type, title: i.title, owner: i.owner, due: i.due, status: statusOf(i, statuses), lines: i.src })),
    questions: r.qs.map((x) => x.text),
    email: email ? { to: email.to, cc: email.cc, subject: email.subject, body: email.body, tone: email.tone || 'standard' } : null,
  };
}

export function checkWebhookUrl(url) {
  let u;
  try { u = new URL(String(url || '').trim()); } catch { return { ok: false, reason: 'That isn’t a full web address.' }; }
  if (u.protocol !== 'https:') return { ok: false, reason: 'Use an https:// address.' };
  if (/^(localhost|127\.|10\.|192\.168\.|0\.0\.0\.0|\[)/.test(u.hostname)) return { ok: false, reason: 'Use a public address, not a local one.' };
  return { ok: true, slack: u.hostname === 'hooks.slack.com', url: u.toString() };
}

// Browsers block reading replies from most hook services, so this sends a "simple" request
// (no preflight) and reports whether the reply could be read.
export async function sendWebhook(url, payload, { fetchImpl = globalThis.fetch, slackText } = {}) {
  const chk = checkWebhookUrl(url);
  if (!chk.ok) return { ok: false, error: chk.reason };
  const body = chk.slack
    ? new URLSearchParams({ payload: JSON.stringify({ text: slackText || JSON.stringify(payload) }) }).toString()
    : JSON.stringify(payload);
  const headers = { 'Content-Type': chk.slack ? 'application/x-www-form-urlencoded' : 'text/plain;charset=UTF-8' };
  try {
    const res = await fetchImpl(chk.url, { method: 'POST', headers, body });
    return { ok: res.ok, confirmed: true, status: res.status, error: res.ok ? '' : `The hook answered ${res.status}.` };
  } catch {
    try {
      await fetchImpl(chk.url, { method: 'POST', mode: 'no-cors', headers, body });
      return { ok: true, confirmed: false };
    } catch {
      return { ok: false, error: 'The request didn’t go out. Check the address and your connection.' };
    }
  }
}

// ---------- share links ----------
const b64url = (bytes) => { let s = ''; bytes.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64url = (str) => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
async function pipe(bytes, stream) { const res = new Response(new Blob([bytes]).stream().pipeThrough(stream)); return new Uint8Array(await res.arrayBuffer()); }

export const SHARE_FIELDS = ['notes', 'settings', 'statuses', 'edits', 'tone', 'recipients'];
export async function encodeShare(call) {
  const data = Object.fromEntries(SHARE_FIELDS.filter((k) => call[k] != null).map((k) => [k, call[k]]));
  const raw = new TextEncoder().encode(JSON.stringify({ v: 1, ...data }));
  if (typeof CompressionStream === 'function') return 'z' + b64url(await pipe(raw, new CompressionStream('deflate-raw')));
  return 'p' + b64url(raw);
}
export async function decodeShare(token) {
  const t = String(token || '');
  if (!/^[zp][A-Za-z0-9_-]+$/.test(t)) throw new Error('This share link is broken.');
  let bytes = unb64url(t.slice(1));
  if (t[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  const obj = JSON.parse(new TextDecoder().decode(bytes));
  if (!obj || obj.v !== 1 || typeof obj.notes !== 'string') throw new Error('This share link is broken.');
  const out = {};
  if (typeof obj.notes === 'string') out.notes = obj.notes;
  for (const k of ['settings', 'statuses', 'edits', 'recipients']) if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k])) out[k] = obj[k];
  if (typeof obj.tone === 'string') out.tone = obj.tone;
  return out;
}

// ---------- notes coming in by link: share links, the bookmarklet and the phone share sheet ----------
export const MAX_INTAKE = 200000;
export function readIntake(href) {
  let u;
  try { u = new URL(href); } catch { return null; }
  const hash = new URLSearchParams(u.hash.replace(/^#/, ''));
  const qs = u.searchParams;
  if (hash.get('share')) return { kind: 'share', token: hash.get('share') };
  const notes = hash.get('notes') ?? qs.get('notes');
  if (notes) return { kind: 'notes', notes: notes.slice(0, MAX_INTAKE) };
  // Web Share Target sends title, text and url as query parameters.
  const parts = [qs.get('title'), qs.get('text'), qs.get('url')].filter((x) => x && x.trim());
  if (parts.length) return { kind: 'notes', notes: [...new Set(parts)].join('\n\n').slice(0, MAX_INTAKE) };
  return null;
}

export const bookmarklet = (origin) =>
  `javascript:(()=>{const s=String(getSelection()).trim()||document.body.innerText;window.open(${JSON.stringify(origin.replace(/\/$/, '') + '/#notes=')}+encodeURIComponent(s.slice(0,60000)),'_blank')})()`;
