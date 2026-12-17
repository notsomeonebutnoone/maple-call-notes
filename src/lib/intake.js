// Turning a dropped or opened file into plain text the parser already understands.
// Everything stays in the browser; nothing here touches the network.

export const ACCEPT = '.txt,.md,.markdown,.vtt,.srt,.eml,.html,.htm,.csv,.json,text/plain,text/markdown,text/vtt,message/rfc822,text/html';
export const MAX_FILE = 2 * 1024 * 1024;

const decodeEntities = (s) => s
  .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, '\'')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

// Good enough for meeting notes saved as HTML or an HTML email part: keeps line breaks, drops tags, scripts and styles.
export function htmlToText(html) {
  return decodeEntities(String(html)
    .replace(/<(script|style|head|title)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|h[1-6]|tr|blockquote|section|article|ul|ol|table)>/gi, '\n')
    .replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function decodeQuotedPrintable(s) {
  const bytes = [];
  const src = String(s).replace(/=\r?\n/g, '');
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '=' && /^[0-9A-F]{2}$/i.test(src.slice(i + 1, i + 3))) { bytes.push(parseInt(src.slice(i + 1, i + 3), 16)); i += 2; } else {
      for (const b of new TextEncoder().encode(src[i])) bytes.push(b);
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}
const decodeB64 = (s) => { try { const bin = atob(String(s).replace(/\s+/g, '')); return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))); } catch { return ''; } };

// "=?UTF-8?Q?Caf=C3=A9_sync?=" and "=?utf-8?B?...?=" in subjects and names
export const decodeWords = (s) => String(s || '').replace(/=\?([^?]+)\?([QB])\?([^?]*)\?=/gi, (_, cs, enc, text) =>
  (enc.toUpperCase() === 'B' ? decodeB64(text) : decodeQuotedPrintable(text.replace(/_/g, ' '))));

function splitMessage(raw) {
  const text = String(raw).replace(/\r\n/g, '\n');
  const cut = text.indexOf('\n\n');
  const head = cut < 0 ? text : text.slice(0, cut), body = cut < 0 ? '' : text.slice(cut + 2);
  const headers = {};
  head.replace(/\n[ \t]+/g, ' ').split('\n').forEach((l) => { const m = l.match(/^([\w-]+):\s*(.*)$/); if (m) headers[m[1].toLowerCase()] = m[2]; });
  return { headers, body };
}
function partText({ headers, body }) {
  const type = (headers['content-type'] || 'text/plain').toLowerCase();
  const cte = (headers['content-transfer-encoding'] || '').toLowerCase();
  const boundary = (headers['content-type'] || '').match(/boundary="?([^";]+)"?/i);
  if (/^multipart\//.test(type) && boundary) {
    const parts = body.split('--' + boundary[1]).slice(1).filter((p) => !/^--/.test(p)).map((p) => splitMessage(p.replace(/^\n/, '')));
    const plain = parts.find((p) => /^text\/plain/i.test(p.headers['content-type'] || 'text/plain'));
    const nested = parts.find((p) => /^multipart\//i.test(p.headers['content-type'] || ''));
    const html = parts.find((p) => /^text\/html/i.test(p.headers['content-type'] || ''));
    const pick = plain || nested || html;
    return pick ? partText(pick) : '';
  }
  let out = cte === 'quoted-printable' ? decodeQuotedPrintable(body) : cte === 'base64' ? decodeB64(body) : body;
  if (/^text\/html/.test(type)) out = htmlToText(out);
  return out.trim();
}

// A saved email (.eml) back to the headers and body a person would copy from their mail app.
export function emlToText(raw) {
  const msg = splitMessage(raw);
  const h = msg.headers;
  const head = [['From', h.from], ['To', h.to], ['Cc', h.cc], ['Date', h.date], ['Subject', h.subject]]
    .filter(([, v]) => v).map(([k, v]) => `${k}: ${decodeWords(v)}`);
  return [...head, '', partText(msg)].join('\n').trim();
}

// SubRip captions to WebVTT, which the transcript reader already handles: drop cue numbers.
export function srtToVtt(srt) {
  const lines = String(srt).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  const out = ['WEBVTT', ''];
  lines.forEach((l, i) => { if (/^\d+\s*$/.test(l) && /-->/.test(lines[i + 1] || '')) return; out.push(l.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')); });
  return out.join('\n').trim();
}

// Returns { text } or { error }. name decides the format; content sniffing covers unnamed pastes.
export function importFile(name, text) {
  const n = String(name || '').toLowerCase();
  const ext = (n.match(/\.([a-z0-9]+)$/) || [])[1] || '';
  if (/^(docx?|pdf|pages|odt|rtf|xlsx?|pptx?|zip|png|jpe?g|gif|mp3|m4a|wav|mp4|mov)$/.test(ext)) {
    return { error: `A .${ext} file can’t be read here. Open it, copy the text and paste it in.` };
  }
  const t = String(text ?? '').replace(/^\uFEFF/, '');
  if (!t.trim()) return { error: 'That file is empty.' };
  // binary files read as text are full of control characters
  if ((t.slice(0, 2000).match(/[\u0000-\u0008\u000E-\u001F]/g) || []).length > 10) return { error: 'That file isn’t plain text. Copy its text and paste it in.' };
  if (ext === 'eml' || (!ext && /^(from|received|return-path|mime-version):/im.test(t.slice(0, 300)) && /\n\r?\n/.test(t))) return { text: emlToText(t), format: 'email' };
  if (ext === 'srt') return { text: srtToVtt(t), format: 'captions' };
  if (ext === 'html' || ext === 'htm') return { text: htmlToText(t), format: 'web page' };
  if (ext === 'json') {
    try { const j = JSON.parse(t); const s = typeof j === 'string' ? j : j.text || j.notes || j.transcript || j.content; if (typeof s === 'string') return { text: s, format: 'json' }; } catch { /* fall through */ }
  }
  return { text: t, format: ext === 'vtt' ? 'transcript' : ext || 'text' };
}

export const readAsText = (file) => new Promise((resolve) => {
  if (file.size > MAX_FILE) { resolve({ error: 'That file is over 2 MB. Paste the part about the call instead.' }); return; }
  const fr = new FileReader();
  fr.onload = () => resolve(importFile(file.name, String(fr.result)));
  fr.onerror = () => resolve({ error: 'That file couldn’t be read.' });
  fr.readAsText(file);
});
