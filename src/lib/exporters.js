export const statusOf = (item, statuses = {}) => statuses[item.key || `${item.type}|${item.title}`] || item.status;

export const trackerMarkdown = (r, statuses) =>
  '| # | Item | Type | Owner | Due | Status | From |\n|---|---|---|---|---|---|---|\n' +
  r.items
    .map((i) => '| ' + [i.id, i.title, i.type, i.owner, i.due, statusOf(i, statuses), i.src.join(' ')].map((x) => String(x).replace(/\|/g, '/')).join(' | ') + ' |')
    .join('\n');

// Spreadsheet apps run cells that start with = + - @ as formulas, so those get a leading quote.
export const csvSafe = (x) => { const v = String(x ?? ''); return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; };

export const trackerCsv = (r, statuses) =>
  [['#', 'Item', 'Type', 'Owner', 'Due', 'Status', 'From lines']]
    .concat(r.items.map((i) => [i.id, i.title, i.type, i.owner, i.due, statusOf(i, statuses), i.src.join(' ')]))
    .map((row) => row.map((x) => `"${csvSafe(x).replace(/"/g, '""')}"`).join(','))
    .join('\n');

export const emailText = (r, body) =>
  `To: ${r.email.to.join(', ')}\nCc: ${r.email.cc.join(', ')}\nSubject: ${r.email.subject}\n\n${body}`;

export const questionsText = (r) => r.qs.map((q, i) => `${i + 1}. ${q.text}`).join('\n');

export const coverageText = (r) =>
  r.clauses.map((c) => `${c.id} "${c.text}" -> ${c.maps.join(', ') || 'NOT CAPTURED'}`).join('\n');

export const recapMarkdown = (r, statuses, body, lead) =>
  `# maple: ${r.client || 'client call'} recap\n\n## Tracker\n${trackerMarkdown(r, statuses)}\n\n## Follow-up email\n\`\`\`\n${emailText(r, body)}\n\`\`\`\n\n## Questions for ${lead || 'the founder'}\n${questionsText(r)}\n\n## Coverage\n${coverageText(r)}\n`;

export function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text });
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

export const slug = (s) => (s || 'call').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'call';

// ---------- calendar, Notion and Linear ----------
export const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const icsText = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
// iCalendar lines are folded at 75 octets; a fold is CRLF plus one space.
const enc = new TextEncoder();
const fold = (line) => { const out = []; let cur = '', bytes = 0; for (const ch of line) { const b = enc.encode(ch).length; if (bytes + b > 75) { out.push(cur); cur = ' '; bytes = 1; } cur += ch; bytes += b; } out.push(cur); return out.join('\r\n'); };
const openLines = (items) => items.filter((i) => i.status !== 'Done' && /We owe|They owe|Decision|Gate|Action/.test(i.type))
  .map((i) => (i.type === 'We owe' ? 'We owe: ' : i.type === 'They owe' ? `${i.owner} owes: ` : i.type === 'Decision' ? 'To decide: ' : i.type === 'Gate' ? 'Gate: ' : 'Needs an owner: ') + i.title);

// The next check-in: its first dated option, and a time when the notes give one. Null without a date.
export function checkinSlot(r, items = r.items, { client = '' } = {}) {
  const meet = items.find((i) => i.type === 'Meeting' && i.status !== 'Done');
  const d = meet && meet.dates && meet.dates.find((x) => x.d);
  if (!d) return null;
  const said = (r.clauses || []).filter((c) => meet.src.includes(c.id)).map((c) => c.text).join(' ');
  const tm = said.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) || said.match(/\bat\s+(\d{1,2}):(\d{2})\b/);
  let h = null, m = 0;
  if (tm) {
    h = +tm[1]; m = +(tm[2] || 0);
    if (tm[3]) { if (/pm/i.test(tm[3]) && h < 12) h += 12; if (/am/i.test(tm[3]) && h === 12) h = 0; }
  }
  const day = new Date(d.d);
  const date = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  const others = meet.dates.filter((x) => x !== d).map((x) => x.label);
  const who = client || r.client || 'client';
  const desc = [`Check-in with ${who}.`, others.length ? `The notes also mention ${others.join(' or ')}; confirm before sending.` : '', h == null ? 'No time in the notes, so this is an all-day hold.' : '', '', 'Open items:', ...openLines(items).map((x) => '- ' + x)].filter((x, i, a) => x || a[i - 1]).join('\n');
  return { meet, date, label: d.label, timed: h != null, h, m, others, who, title: `maple: ${who} check-in`, description: desc };
}
export const slotEnd = (s) => { const e = new Date(s.date); e.setHours(s.h, s.m + 30, 0, 0); return e; };
export const slotStart = (s) => { const e = new Date(s.date); e.setHours(s.h, s.m, 0, 0); return e; };

// The next check-in as an .ics invite. Returns null when the notes give no date for it.
export function checkinIcs(r, items = r.items, opts = {}) {
  const s = checkinSlot(r, items, opts);
  if (!s) return null;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//maple call-notes//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${ymd(s.date)}-${slug(s.who)}-checkin@maple-call-notes`, `DTSTAMP:${ymd(s.date)}T000000Z`];
  if (s.timed) {
    const a = slotStart(s), b = slotEnd(s);
    lines.push(`DTSTART:${ymd(a)}T${pad(a.getHours())}${pad(a.getMinutes())}00`, `DTEND:${ymd(b)}T${pad(b.getHours())}${pad(b.getMinutes())}00`);
  } else {
    const next = new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate() + 1);
    lines.push(`DTSTART;VALUE=DATE:${ymd(s.date)}`, `DTEND;VALUE=DATE:${ymd(next)}`);
  }
  lines.push(`SUMMARY:${icsText(s.title)}`, `DESCRIPTION:${icsText(s.description)}`);
  lines.push('STATUS:TENTATIVE', 'TRANSP:OPAQUE', 'END:VEVENT', 'END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

const toCsv = (rows) => rows.map((row) => row.map((x) => `"${csvSafe(x).replace(/"/g, '""')}"`).join(',')).join('\n');

// Notion: import as a CSV database (first column becomes the page title).
export const notionCsv = (r, items = r.items) =>
  toCsv([['Name', 'Type', 'Owner', 'Due', 'Status', 'Call', 'From lines']]
    .concat(items.map((i) => [i.title, i.type, i.owner, i.due, i.status, r.client || '', i.src.join(' ')])));

// Notion also turns pasted markdown to-dos into checkboxes.
export const notionTodos = (r, items = r.items) =>
  `## maple: ${r.client || 'client call'} follow-ups\n\n` +
  items.filter((i) => i.type !== 'Agreed' && i.type !== 'Noted').map((i) => `- [${i.status === 'Done' ? 'x' : ' '}] ${i.title} (${i.owner}, ${i.due})`).join('\n') + '\n';

// Linear: the columns of Linear's own CSV import (Title, Description, Priority, Status, Labels).
export const linearCsv = (r, items = r.items) =>
  toCsv([['Title', 'Description', 'Priority', 'Status', 'Labels']]
    .concat(items.filter((i) => i.type !== 'Agreed').map((i) => [
      i.title,
      `Owner: ${i.owner}\nDue: ${i.due}\nCall: ${r.client || 'client call'}\nFrom note lines: ${i.src.join(', ')}`,
      /Blocked|Needs decision|Needs owner/.test(i.status) ? 'High' : i.status === 'Noted' ? 'Low' : 'Medium',
      i.status === 'Done' ? 'Done' : i.status === 'Noted' ? 'Backlog' : 'Todo',
      ['maple', i.type.toLowerCase().replace(/\s+/g, '-')].join(','),
    ])));
