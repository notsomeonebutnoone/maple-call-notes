// Turns any pasted text into note lines the rules can read. No AI, no server: plain string rules.
// It recognises call transcripts (Zoom/WebVTT, Otter, Teams, bracketed timestamps), chat dumps
// (Slack, WhatsApp), pasted emails (headers, quoted replies, signatures) and meeting minutes
// (Action/Owner/Due fields, @mentions, markdown tables). Anything it doesn't recognise passes
// through untouched, so plain notes behave exactly as before.
// Lines it removes are only structure (timestamps, cue numbers, mail headers, signatures, table
// rules), and every one is listed in `skipped` with the reason, so nothing disappears silently.

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const TS = '\\d{1,2}:\\d{2}(?::\\d{2})?(?:[.,]\\d{1,3})?(?:\\s?[ap]\\.?m\\.?)?';
const CUE_TIME = new RegExp(`^\\s*${TS}\\s*-->\\s*${TS}.*$`, 'i');
const LEAD_TS = new RegExp(`^\\s*[\\[(]?(?:\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{1,4},?\\s+)?${TS}[\\])]?\\s*[-–—]?\\s*`, 'i');
// "Priya Shah  0:03", "Will Chen 00:01:22", "dana  10:32 AM", "Raj Patel (0:03)": a speaker line with no text
const SPEAKER_HEAD = new RegExp(`^\\s*(\\p{L}[\\p{L}'’.-]*(?:\\s+\\p{L}[\\p{L}'’.-]*){0,2}|speaker\\s*\\d+)(?:\\s*\\(([^()]{1,30})\\))?\\s*(?:\\s{2,}|\\s*[|·•]\\s*|\\s+(?=\\(?\\d))\\(?${TS}\\)?\\s*$`, 'iu');
const LABEL = /^\s*(\p{L}[\p{L}'’.-]*(?:\s+\p{L}[\p{L}'’.-]*){0,2}|speaker\s*\d+)\s*(?:\(\s*\d{1,2}:\d{2}(?::\d{2})?\s*\))?\s*:\s+(.+)$/iu;
const TITLE_WORD = /\b(sync|call|meeting|notes|recap|kick-?off|check-?in|intro|demo|review|minutes|catch-?up|standup|workshop|session|debrief)\s*$/i;
const VOICE = /^\s*<v(?:\.[^\s>]+)?\s+([^>]+)>(.*?)(?:<\/v>)?\s*$/i;
const FIELD = new Set(('action actions action item action items ai todo to-do task tasks owner owners due deadline note notes nb ps tbd decision decisions next steps next step agenda attendees participants present invitees ' +
  'subject from to cc bcc date sent re fwd fw fyi q a update updates status summary pricing price budget timeline risk risks blocker blockers question questions answer follow up followup follow-up ' +
  'context background goal goals outcome outcomes open open question open questions takeaway takeaways when where who what why how scope phase step meeting minutes call notes recap ' +
  'monday tuesday wednesday thursday friday saturday sunday today tomorrow update important warning heads up reminder').split(' '));
const MAIL_HEAD = /^\s*(from|to|cc|bcc|sent|date|subject|reply-to)\s*:\s*(.*)$/i;
const WROTE = /^\s*(?:on\s.+\swrote:|.+\s<[^>]+>\s+wrote:|-{2,}\s*(?:original message|forwarded message)\s*-{2,}|begin forwarded message:?)\s*$/i;
const SIGNOFF = /^\s*(?:best|best regards|kind regards|warm regards|regards|cheers|thanks|thank you|many thanks|sincerely|warmly|talk soon|all the best|--|—)\s*,?\s*$/i;
const PUBLIC_MAIL = /^(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|mac|aol|proton|protonmail|hey|fastmail|zoho|gmx|yandex|rediffmail)$/i;
const ACTION_LINE = /^\s*(?:action(?:\s+item)?s?|ai|a\/i|todo|to-do|task|next\s+step|follow[- ]?up)\s*(?:\(([^)]+)\))?\s*[:—–-]\s*(.+)$/i;
const ORG_WORD = /\b(inc|llc|ltd|limited|corp|corporation|co|company|group|labs|health|bank|credit union|cu|capital|partners|ventures|university|college|school|hospital|clinic|dental|studio|agency|systems|technologies|tech|solutions|foundation|fund)\b\.?$/i;

const parseAddr = (s) => {
  const out = [];
  for (const part of s.split(/[,;](?![^<]*>)/)) {
    const m = part.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/) || part.match(/^\s*()([^\s@]+@[^\s@]+)\s*$/) || part.match(/^\s*([^<>@]+?)\s*$/);
    if (!m) continue;
    const name = (m[1] || '').trim(), email = (m[2] || '').trim();
    if (name || email) out.push({ name: name || email.split('@')[0].replace(/[._-]+/g, ' '), email });
  }
  return out;
};

export function preprocess(text, opt = {}) {
  const lead = (opt.lead || '').trim(), alias = (opt.alias || '').trim(), org = (opt.org || '').trim(), me = (opt.me || '').trim();
  const ourNames = [lead, me, org].filter((x) => x && x.length > 1).map((x) => x.toLowerCase());
  const isUs = (name) => {
    const n = String(name || '').toLowerCase().trim();
    if (!n) return false;
    if (/^(we|us|our team|me|i)$/.test(n)) return true;
    if (alias && n === alias.toLowerCase()) return true;
    const first = n.split(/\s+/)[0];
    return ourNames.some((o) => n === o || first === o || n.startsWith(o + ' '));
  };
  const isLead = (name) => { const n = String(name || '').toLowerCase().trim(); return !!lead && (n === lead.toLowerCase() || n.split(/\s+/)[0] === lead.toLowerCase() || (!!alias && n === alias.toLowerCase())); };

  const raw = String(text ?? '').replace(/\r\n?/g, '\n').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\u00A0/g, ' ');
  const L = raw.split('\n');
  const out = [];           // { text, speaker?, side?, assign?, ack?, attendees? }
  const skipped = [];       // { text, why }
  const meta = { formats: new Set(), people: [], subject: '', client: '', cc: [], speakers: [] };
  const person = (name, extra = {}) => {
    name = String(name || '').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 40 || !/\p{L}/u.test(name)) return null;
    let p = meta.people.find((x) => x.name.toLowerCase() === name.toLowerCase() || x.name.split(' ')[0].toLowerCase() === name.split(' ')[0].toLowerCase());
    if (!p) { p = { name, us: isUs(name) }; meta.people.push(p); }
    Object.entries(extra).forEach(([k, v]) => { if (v && !p[k]) p[k] = v; });
    return p;
  };
  const skip = (t, why) => { if (t.trim()) skipped.push({ text: t.trim(), why }); };

  // ---------- pass 1: email structure ----------
  const headRuns = [];
  for (let i = 0; i < L.length; i++) {
    if (!MAIL_HEAD.test(L[i])) continue;
    let j = i; while (j < L.length && (MAIL_HEAD.test(L[j]) || (j > i && /^\s+\S/.test(L[j]) && MAIL_HEAD.test(L[j - 1])))) j++;
    if (j - i >= 2) { headRuns.push([i, j]); i = j - 1; }
  }
  const isMail = headRuns.length > 0 || L.some((l) => WROTE.test(l));
  if (isMail) meta.formats.add('email');
  const drop = new Array(L.length).fill(null);
  headRuns.forEach(([a, b]) => {
    for (let i = a; i < b; i++) {
      drop[i] = 'email header';
      const m = L[i].match(MAIL_HEAD); if (!m) continue;
      const key = m[1].toLowerCase();
      if (key === 'subject' && !meta.subject) meta.subject = m[2].replace(/^\s*((re|fwd?|aw|sv)\s*:\s*)+/i, '').trim();
      if (/^(from|to|cc)$/.test(key)) parseAddr(m[2]).forEach((a) => { const p = person(a.name, { email: a.email }); if (p && key === 'cc' && !p.us) meta.cc.push(p.name); if (p && key !== 'cc') p.addressed = true; });
    }
  });
  if (isMail) {
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (drop[i]) continue;
      if (WROTE.test(l)) { drop[i] = 'quoted-reply marker'; continue; }
      // Gmail can wrap the "On … wrote:" line in two
      if (/^\s*on\s.+[<,]\s*$/i.test(l) && i + 1 < L.length && /wrote:\s*$/.test(L[i + 1])) { drop[i] = drop[i + 1] = 'quoted-reply marker'; i++; continue; }
      if (/^\s*sent from my\b/i.test(l) || /^\s*get outlook for\b/i.test(l)) { drop[i] = 'mail app footer'; continue; }
      if (SIGNOFF.test(l)) {
        drop[i] = 'sign-off';
        // signature: the short lines that follow, up to a blank line before more content, a quote or a header
        let j = i + 1, lines = 0;
        while (j < L.length && lines < 8) {
          const s = L[j];
          if (!s.trim()) { if (j + 1 < L.length && L[j + 1].trim() && !/^\s*>/.test(L[j + 1]) && !WROTE.test(L[j + 1]) && !MAIL_HEAD.test(L[j + 1]) && lines > 0 && !/^[\p{L} .'’-]{1,40}$/u.test(L[j + 1])) break; j++; continue; }
          if (/^\s*>/.test(s) || WROTE.test(s) || MAIL_HEAD.test(s) || s.trim().length > 80 || /[.?!]\s+\p{L}/u.test(s)) break;
          drop[j] = 'signature';
          // "Dana Kim | COO | Lakeshore Credit Union" or "COO, Lakeshore Credit Union"
          const parts = s.split(/\s*[|•·]\s*|\s+[—–]\s+/).map((x) => x.trim()).filter(Boolean);
          if (parts.length >= 2 || ORG_WORD.test(s)) {
            const nameP = parts.find((x) => meta.people.some((p) => p.name.toLowerCase() === x.toLowerCase()));
            const role = parts.find((x) => /\b(ceo|cto|coo|cfo|cio|cmo|vp|head|lead|director|manager|founder|owner|engineer|counsel|partner|president|analyst|officer|chief)\b/i.test(x));
            const orgP = [...parts].reverse().find((x) => x !== nameP && x !== role && !/@|https?:|www\.|\d{3}/.test(x) && /\p{Lu}/u.test(x));
            const p = nameP ? person(nameP) : meta.people.find((x) => !x.us && x.addressed);
            if (p && role && !p.role) p.role = role.replace(/,.*$/, '');
            if (orgP && (!p || !p.us) && !meta.client && orgP.split(' ').length <= 5) meta.client = orgP;
          }
          lines++; j++;
        }
        i = j - 1;
      }
    }
  }

  // ---------- pass 2: transcript and chat structure ----------
  const labels = new Map();
  let tsLines = 0, nonEmpty = 0, labelled = 0;
  L.forEach((l, i) => {
    if (drop[i] || !l.trim()) return;
    nonEmpty++;
    if (/^\s*WEBVTT\b/i.test(l) || CUE_TIME.test(l) || SPEAKER_HEAD.test(l) || LEAD_TS.test(l)) tsLines++;
    const body = l.replace(LEAD_TS, '');
    const m = body.match(LABEL) || body.match(VOICE);
    if (m && !FIELD.has(m[1].toLowerCase().trim())) { labelled++; labels.set(m[1].trim().toLowerCase(), (labels.get(m[1].trim().toLowerCase()) || 0) + 1); }
  });
  const headStyle = L.filter((l) => SPEAKER_HEAD.test(l)).length >= 2; // Otter/Teams: "Name  0:03" on its own line
  const isTranscript = tsLines >= 2 || (labels.size >= 2 && labelled >= 3 && labelled / Math.max(1, nonEmpty) >= 0.5);
  if (isTranscript) meta.formats.add(tsLines >= 2 ? 'transcript' : 'chat');

  // utterances: { speaker, text, i }
  const utter = [];
  let cur = null;
  // in a pasted email, each message's words belong to its sender: the From line, or the "On … X wrote:" line
  const authorAt = new Array(L.length).fill(null);
  if (isMail) {
    let author = null, pending = null;
    for (let i = 0; i < L.length; i++) {
      const hm = drop[i] === 'email header' && L[i].match(/^\s*from\s*:\s*(.*)$/i);
      if (hm) { const a = parseAddr(hm[1])[0]; pending = a ? a.name : null; }
      else if (drop[i] !== 'email header' && pending) { author = pending; pending = null; }
      if (drop[i] === 'quoted-reply marker' && /wrote:\s*$|<\S*$/.test(L[i])) {
        const before = L[i].replace(/\s*<[^>]*>?\s*(?:wrote:)?\s*$/, '').replace(/\s+wrote:\s*$/, '');
        const chunk = before.split(/,|\b(?:at|AM|PM|am|pm|on|On)\b|\d/).pop().trim();
        if (chunk && chunk.split(/\s+/).length <= 3 && /^\p{L}/u.test(chunk)) { const p = person(chunk); author = p ? p.name : chunk; }
      }
      authorAt[i] = author;
    }
  }
  for (let i = 0; i < L.length; i++) {
    let l = L[i];
    if (drop[i]) { skip(l, drop[i]); continue; }
    if (!l.trim()) { cur = isTranscript && cur && cur.fromHead ? cur : null; continue; }
    if (/^\s*>+\s?/.test(l)) l = l.replace(/^\s*(?:>\s?)+/, ''); // quoted mail: keep the words, drop the markers
    if (isTranscript) {
      if (/^\s*WEBVTT\b/i.test(l) || /^\s*(NOTE|STYLE|REGION)\b/.test(l) && /^\s*WEBVTT/i.test(L[0] || '')) { skip(l, 'transcript header'); continue; }
      if (CUE_TIME.test(l)) { skip(l, 'timestamp'); continue; }
      if (/^\s*\d+\s*$/.test(l) && (CUE_TIME.test(L[i + 1] || '') || !L[i - 1] || !L[i - 1].trim())) { skip(l, 'cue number'); continue; }
      const head = l.match(SPEAKER_HEAD);
      if (head && !FIELD.has(head[1].toLowerCase())) { skip(l, 'speaker and timestamp'); cur = { speaker: head[1].trim(), fromHead: true, fresh: true }; person(head[1].trim(), { role: head[2] }); continue; }
      if (headStyle && !cur) { utter.push({ speaker: null, text: l, i }); continue; }
      const body = l.replace(LEAD_TS, '');
      const v = body.match(VOICE);
      const m = v || (!headStyle && body.match(LABEL));
      if (m && !FIELD.has(m[1].toLowerCase().trim())) {
        const sp = m[1].trim(), said = m[2].replace(/<\/?[^>]+>/g, '').trim();
        if (cur && !cur.fromHead && cur.speaker.toLowerCase() === sp.toLowerCase() && utter.length && utter[utter.length - 1].speaker === cur.speaker) { const u0 = utter[utter.length - 1]; u0.text = u0.text.replace(/\s*$/, '') + (/[.!?…]$/.test(u0.text.trim()) ? ' ' : '. ') + said; }
        else utter.push({ speaker: sp, text: said, i });
        cur = { speaker: sp };
        continue;
      }
      if (cur) {
        const prev = utter[utter.length - 1];
        const said = l.trim().replace(/<\/?[^>]+>/g, '');
        if (prev && prev.speaker === cur.speaker && !cur.fresh) prev.text = prev.text.replace(/\s*$/, '') + (/[.!?…,]$/.test(prev.text.trim()) ? ' ' : '. ') + said;
        else { utter.push({ speaker: cur.speaker, text: said, i }); cur.fresh = false; }
        continue;
      }
    }
    utter.push({ speaker: authorAt[i], text: l, i, mail: !!authorAt[i] });
  }

  // ---------- pass 3: who is who ----------
  const speakers = [...new Set(utter.filter((u) => u.speaker).map((u) => u.speaker))];
  meta.speakers = speakers;
  speakers.forEach((s) => person(s));
  const first = (s) => {
    const p = person(s);
    if (/^speaker\s*\d+$/i.test(s)) return cap(s.toLowerCase()).replace(/\s*(\d+)$/, ' $1');
    return p ? p.name.split(' ')[0] : s;
  };
  const anyUsSpeaker = speakers.some(isUs);
  meta.noUsSpeaker = isTranscript && speakers.length > 0 && !anyUsSpeaker;

  // ---------- pass 4: rewrite each utterance into a note line ----------
  const ACTV = '(send|share|confirm|provide|get|give|intro(?:duce)?|loop|set up|book|schedule|sign|forward|check|follow up|review|draft|prepare|update|put together|quote|write|build|look into|investigate|email|call|ping|create|deliver|finish|fix|test|reach out|connect)';
  const FUT = "(?:i['’]ll|i will|i['’]m going to|i am going to|i['’]m gonna|i can|i could|i need to|i have to|i['’]ll go ahead and|i['’]ll try to|let me)";
  const WEFUT = "(?:we['’]ll|we will|we['’]re going to|we are going to|we['’]re gonna|we can|we need to|we have to|we['’]ll go ahead and)";
  const ASK = '(?:can|could|would) you(?: (?:please|also|maybe|guys))*(?: be able to)?';
  const ACCEPT = /^\s*(?:(?:um|uh|so|oh|and)[,\s]+)*(?:sure|yes|yeah|yep|yup|absolutely|of course|definitely|will do|happy to|no problem|for sure|certainly|totally|ok(?:ay)?|sounds good|we can do that|can do)\b/i;
  const FILLER = /^\s*(?:(?:um+|uh+|so|okay|ok|yeah|right|well|and|like|you know|i mean|basically|honestly|alright|anyway)[,\s]+)+/i;
  let tableCols = null; // set while walking a markdown table
  const pushLine = (o) => { if (o.text && o.text.trim()) out.push(o); };

  const hasUsSpeaker = utter.some((x) => x.speaker && isUs(x.speaker));
  utter.forEach((u, k) => {
    let t = u.text.trim();
    if (!u.speaker) {
      t = t.replace(/^\s*(?:(?:[-*•‣◦·]|\d+[.)])\s+)+/, '');
      // ---- meeting minutes: Action / Owner / Due fields, @mentions, "[ ] Maple: share x", markdown tables ----
      if (/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(t)) { skip(t, 'table rule'); return; }
      if (/^\s*\|.*\|\s*$/.test(t)) {
        const cells = t.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (cells.every((c) => /^(#|no\.?|task|item|action|action item|what|owner|assignee|who|due|due date|deadline|when|date|status|notes?|description)$/i.test(c) || !c)) { tableCols = cells.map((c) => c.toLowerCase()); skip(t, 'table header'); return; }
        if (tableCols) {
          const col = (re) => { const ix = tableCols.findIndex((c) => re.test(c)); return ix >= 0 ? cells[ix] || '' : ''; };
          const task = col(/^(task|item|action|action item|what|description)$/), who = col(/^(owner|assignee|who)$/), due = col(/^(due|due date|deadline|when|date)$/);
          if (task) { pushLine({ text: t, assign: { who, task, due }, raw: t }); return; }
        }
        pushLine({ text: cells.filter(Boolean).join(' — '), raw: t }); return;
      }
      if (/^\s*(?:attendees|participants|present|invitees|on the call)\s*[:—–-]\s*(.+)$/i.test(t)) {
        const list = t.replace(/^[^:—–-]+[:—–-]\s*/, '');
        list.split(/\s*(?:,|;|\band\b|&|\+)\s*/).forEach((n) => { const m = n.match(/^([^()]+?)\s*(?:\(([^)]+)\))?$/); if (m && m[1].trim().split(/\s+/).length <= 3) person(m[1].trim(), { role: m[2] }); });
        pushLine({ text: t, attendees: true }); return;
      }
      const am = t.match(ACTION_LINE);
      if (am) {
        let who = am[1] || '', task = am[2], due = '';
        const fields = task.split(/\s*[|;]\s*|\s+[—–]\s+|\s+-\s+(?=(?:owner|assignee|who|due|deadline|by|when)\b)/i);
        task = fields.shift();
        fields.forEach((f) => { const m = f.match(/^(owner|assignee|who|due|deadline|by|when)\s*[:=]?\s*(.+)$/i); if (m) { if (/owner|assignee|who/i.test(m[1])) who = m[2].trim(); else due = m[2].trim(); } else task += ' ' + f; });
        const inline = !who && task.match(/^@?(\p{L}[\p{L}'’-]*)\s+(?:to|will|['’]ll|needs? to|should)\s+(.+)$/iu);
        if (inline && !/^(we|i|they|he|she|someone|team)$/i.test(inline[1]) ? true : false) { who = inline[1]; task = inline[2]; }
        else if (inline && /^(we|i)$/i.test(inline[1])) { who = 'we'; task = inline[2]; }
        pushLine({ text: t, assign: { who, task, due }, raw: t }); return;
      }
      const at = t.match(/^\s*@(\p{L}[\p{L}'’.-]*)\s*[:,—–-]?\s+(.+)$/u);
      if (at) { pushLine({ text: t, assign: { who: at[1], task: at[2].replace(/^(?:to|will|please|pls)\s+/i, ''), due: '' }, raw: t }); return; }
      const lab = t.match(/^\s*(?:\[[ x]?\]\s*)?(\p{L}[\p{L}'’.-]*(?:\s+\p{L}[\p{L}'’.-]*)?)\s*[:—–]\s+(.+)$/u);
      if (lab && isUs(lab[1]) && new RegExp(`^${ACTV}\\b`, 'i').test(lab[2])) { pushLine({ text: t, assign: { who: 'we', task: lab[2], due: '' }, raw: t }); return; }
      // a title line before anyone speaks: "Brightwater Dental Group: intake pilot sync"
      if (!out.length && !meta.title && isTranscript && t.split(/\s+/).length <= 10 && TITLE_WORD.test(t) && !/[.?!]$/.test(t)) {
        meta.title = t;
        const parts = t.split(/\s*(?::|\s[-–—|/]\s|\sx\s)\s*/).map((x) => x.trim()).filter((x) => x && !isUs(x) && !(org && x.toLowerCase() === org.toLowerCase()));
        if (parts.length >= 2 && !meta.client) { meta.client = parts[0]; meta.topic = parts.slice(1).join(' ').replace(TITLE_WORD, '').trim(); }
        pushLine({ text: t, title: true, raw: t }); return;
      }
      pushLine({ text: t, raw: t });
      return;
    }

    // ---- a spoken line ----
    const sp = u.speaker, us = isUs(sp), leadSp = isLead(sp);
    const F = us ? 'we' : first(sp);
    const nextU = utter.slice(k + 1).find((x) => x.speaker && x.speaker !== sp);
    const prevClient = [...utter.slice(0, k)].reverse().find((x) => x.speaker && !isUs(x.speaker) && x.speaker !== sp);
    t = t.replace(FILLER, '');
    // the reply to a request: "Sure, I'll put that together" right after "Can you send the pricing?"
    const prev = utter[k - 1];
    const prevAsked = prev && prev.speaker && prev.speaker !== sp && new RegExp(`\\b${ASK}\\s+${ACTV}`, 'i').test(prev.text);
    if (prevAsked && ACCEPT.test(t) && t.split(/\s+/).length <= 14 && !/\b(but|except|however|not)\b/i.test(t)) { pushLine({ text: t, speaker: sp, ack: true, raw: u.text }); return; }
    const accepted = nextU && ACCEPT.test(nextU.text) && utter.indexOf(nextU) === k + 1 && !/\b(but|except|however|not)\b/i.test(nextU.text);
    if (!us) t = t.replace(/\b(?:can|could) we (?:also |maybe |please )*(?:get|have|see)\b/gi, `${F} would like`);
    t = t
      .replace(new RegExp(`\\b${FUT}\\s+(think about|consider|decide|mull|look at|check|get back|circle back|come back)`, 'gi'), (_, v) => (leadSp ? `${lead} will ${v}` : us ? `we will ${v}` : `${F} will ${v}`))
      .replace(new RegExp(`\\b${FUT}\\b`, 'gi'), () => (us ? 'we will' : `${F} will`))
      .replace(new RegExp(`\\b${WEFUT}\\b`, 'gi'), (m) => (us ? m : `${F} will`))
      .replace(/\b(?:we|i)['’]d (also |really )?like\b/gi, (_, a) => (us ? `we would ${a || ''}like` : `${F} would ${a || ''}like`))
      .replace(/\b(?:we|i) (also |really )?(want|need)\b/gi, (_, a, v) => (us ? `we ${a || ''}${v}` : `${F} ${a || ''}${v}s`))
      .replace(/\bmy team\b/gi, us ? 'our team' : `${F}'s team`)
      .replace(/\b(?:we['’]re|we are)\b/gi, (m) => (us ? m : `${F}'s team is`))
      .replace(/\b(?:we['’]ve|we have)\b/gi, (m) => (us ? m : `${F}'s team has`))
      .replace(/\bour\b/gi, (m) => (us ? m : 'their'))
      .replace(/\bwe\s+([a-z]+)\b/gi, (m, v) => {
        if (us || /^(will|can)$/i.test(v)) return m;
        // "we run 220 trucks" -> "Sam's team runs 220 trucks"
        const third = { do: 'does', have: 'has', are: 'is', were: 'was', go: 'goes' }[v.toLowerCase()]
          || (/^(could|should|would|might|must|may|did|had|also|just|only|still|really|already|never|always|usually|don't|didn't|won't|can't)$/i.test(v) || /s$/i.test(v) ? v : v + 's');
        return `${F}'s team ${third}`;
      })
      .replace(/\bwe\b(?!\s+(?:will|can)\b)/gi, (m) => (us ? m : `${F}'s team`))
      // "can you send us the pricing?" from their side: our job if we said yes, an open ask if not
      .replace(new RegExp(`\\b${ASK}\\s+(?:also\\s+)?${ACTV}\\b\\s*(?:(?:us|me|over)\\s+)*(.*?)\\??$`, 'i'), (_, verb, rest) => {
        const what = rest.replace(/[?.!]+$/, '');
        if (us) { const to = nextU && !isUs(nextU.speaker) ? nextU.speaker : prevClient ? prevClient.speaker : null; return to ? `${first(to)} will ${verb} ${what}${to === (nextU && nextU.speaker) ? '' : '?'}` : `they will ${verb} ${what}?`; }
        return accepted ? `we will ${verb} ${what}` : `${F} asked if we can ${verb} ${what}?`;
      });
    // their "you" is us: "I can get you sandbox access" -> "Will will get us sandbox access"
    if (!us && hasUsSpeaker) t = t
      .replace(/\byou['’]re\b/gi, 'we are').replace(/\byou['’]ll\b/gi, 'we will').replace(/\byou['’]ve\b/gi, 'we have')
      .replace(/\byours\b/gi, 'ours').replace(/\byour\b/gi, 'our')
      .replace(/\b(before|after|until|when|once|if|so|that|unless|because)\s+you\b/gi, '$1 we')
      .replace(/\byou\b(?=\s+(?:all|guys)?\s*(?:can|will|should|need|must|have|are|were|do|did|touch|start|go|send|share|get|use|access|deploy|launch|run|begin|ship|move)\b)/gi, 'we')
      .replace(/\byou(?:\s+guys|\s+all)?\b/gi, 'us');
    // a bare instruction from our side ("Nelson: send them the deck") reads as our action
    if (us && new RegExp(`^${ACTV}\\b`, 'i').test(t)) t = 'we will ' + t;
    else if (!us && new RegExp(`^${ACTV}\\b`, 'i').test(t) && !isTranscript) t = `${F}: ${t}`;
    pushLine({ text: t, speaker: sp, us, raw: u.text });
  });

  // ---------- pass 5: client name, when the notes don't say it ----------
  if (!meta.client) {
    const dom = meta.people.filter((p) => !p.us && p.email).map((p) => p.email.split('@')[1] || '').map((d) => d.toLowerCase().split('.')).find((parts) => parts.length >= 2 && !PUBLIC_MAIL.test(parts[parts.length - 2]));
    if (dom) meta.client = cap(dom[dom.length - 2]);
  }
  meta.formats = [...meta.formats];
  return { lines: out, skipped, meta };
}

export default preprocess;
