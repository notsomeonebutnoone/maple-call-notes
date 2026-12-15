export const statusOf = (item, statuses = {}) => statuses[`${item.type}|${item.title}`] || item.status;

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
