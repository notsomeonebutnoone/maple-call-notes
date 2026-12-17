// Rules-based call-notes parser. No AI, no server: plain string rules that run in the browser.
// preprocess() first turns transcripts, chat dumps, pasted emails and minutes into note lines.
// Every clause of the notes must end up mapped to something (an item, a question, the email or
// a context slot). Anything no rule understands becomes a Review row plus a question, so nothing drops.

import { preprocess } from './preprocess.js';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const B = '\\p{L}\\p{N}_'; // unicode-aware "word" characters, since \b only knows ASCII
const wre = (s, flags = 'iu') => new RegExp(`(?<![${B}])` + esc(s) + `(?![${B}])`, flags);

const WD = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6 };
const WDN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const WEEKDAY = '(mon|monday|tues?|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)';
const monthIdx = (m) => MN.findIndex((x) => m.toLowerCase().startsWith(x.toLowerCase()));

const STOP = new Set(('The This That Then They Them Their There These Those And But Also Next Call Meeting Went Over Said Need Needs Will Maybe Mentioned Asked Owe We Our Us You Your I Me My He She It His Her Hers Its Who What When Where Why How ' +
  'Someone Somebody Anyone Anybody Everyone Everybody Nobody None All Both Team Client Customer Sync Notes Note Agenda Action Actions Items Item Todo Tbd Fyi Re Follow Followup Recap Summary Attendees Takeaways Update Updates ' +
  'Legal Compliance Security Infosec Privacy Audit Risk Procurement Finance Pricing Price Budget Scope Pilot Demo Discussed Covered Reviewed Talked Please Thanks Thank Hi Hello Ok Okay Yes No Not ' +
  'Monday Tuesday Wednesday Thursday Friday Saturday Sunday Mon Tue Tues Wed Thu Thur Thurs Fri Sat Sun Today Tomorrow Week Weekend Eod Eow Asap ' +
  'January February March April May June July August September October November December Jan Feb Mar Apr Jun Jul Aug Sep Sept Oct Nov Dec').split(' '));
const PRONOUN = /^(he|she|they|he'll|she'll|they'll|he’ll|she’ll|they’ll|he'd|she'd|they'd)$/i;
const NOBODY = /^(someone|somebody|anyone|anybody|who|tbd)$/i;
// first names that are also everyday words: only read as a name when the notes say so (a role in
// brackets, a speaker label, an email header) and then only where it can't be the everyday word
const COMMON = /^(will|may|june|april|august|mark|bill|grace|hope|joy|faith|rose|sue|pat|art|chase|summer|dawn|eve|max|ray|guy|frank|rich|drew|jack|sunny|bob)$/i;
const SMALLTALK = ['thanks for making the time', 'thanks for taking the time', 'thank you for your time', 'thanks for your time', 'thanks for joining', 'thanks for the time', 'thanks for having me', 'thanks for today',
  'thanks again for today', 'thanks again', 'great to meet you', 'nice to meet you', 'good to meet you', 'good to see you', 'happy to be here', 'glad to be here', 'sounds good', 'sounds great', 'that makes sense', 'does that make sense', 'makes sense',
  'no worries', 'no problem', 'of course', 'will do', 'for sure', 'got it', 'see you', 'talk soon', 'good morning', 'good afternoon', 'good evening', 'how are you', 'doing well', 'all good', 'can you hear me', 'you\'re on mute',
  'let\'s get started', 'let\'s dive in', 'one sec', 'hold on', 'thank you', 'thanks', 'thx', 'hi', 'hey', 'hello', 'great', 'perfect', 'awesome', 'cool', 'nice', 'ok', 'okay', 'sure', 'yes', 'yeah', 'yep', 'yup',
  'right', 'absolutely', 'exactly', 'totally', 'definitely', 'bye', 'um', 'umm', 'uh', 'uhh', 'hmm', 'mm hmm', 'uh huh', 'haha', 'lol', 'sorry', 'welcome', 'so', 'well', 'alright', 'anyway', 'best', 'regards', 'cheers', 'again', 'everyone', 'both', 'all', 'guys', 'folks', 'team', 'today', 'too', 'much', 'very', 'you', 'there', 'oh',
  'noted', 'love it', 'love that', 'works for me', 'that works', 'recapping today\'s call', 'recapping the call', 'quick recap', 'quick agenda', 'next steps', 'let\'s lock', 'let\'s', 'lock', 'quick', 'agenda', 'then', 'recapping', 'recap', 'today\'s call', 'wrap up', 'kick off', 'go over'];
const ENGLISH = /^(the|and|to|we|will|is|a|of|for|on|with|by|send|need|needs|they|it|that|this|be|call|next|our|their|i|you|in|at|or|if|not|can|should|wants?|asked|said|about|from|up|by|before|after)$/i;
const ROLEWORD = /\b(ceo|cto|coo|cfo|cio|cmo|cro|cpo|ciso|vp|svp|evp|head|lead|director|manager|mgr|eng|engineer|engineering|ops|operations|it|founder|co-?founder|owner|pm|product|sales|marketing|finance|legal|compliance|security|president|partner|analyst|admin|assistant|ea|pa|hr|counsel|architect|developer|dev|design|designer|support|success|procurement|chair|board|principal|associate|intern|consultant|advisor|gm|md|chief|officer|exec)\b/i;
const ACT = '(send|share|confirm|provide|get|give|intro(?:duce)?|loop|set up|book|schedule|sign|forward|check|follow up|review|draft|prepare|update)';
const NEG = /\b(not|no longer|doesn'?t|don'?t|does not|do not|won'?t|will not|isn'?t|aren'?t|no need|n\/a|anymore|cancel(?:l?ed)?|dropp?ed|scrap(?:ped)?|off the table)\b|\bno\s+(?:compliance|legal|security|review|sign[- ]?off|approval)\b/i;
const NEG_OK = /\bnot sure\b|\bwhether or not\b|\bif not\b|\bnot yet\b/i;

export function parseNotes(text, opt = {}) {
  const UNSURE = /\?|\bi think\b|\bmaybe\b|\bprobably\b|\bnot sure\b|\bunclear\b|\btbd\b|\bpossibly\b|\bi guess\b|didn'?t say|did not say/i;
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const clean = (s) => s.replace(/\s+/g, ' ').replace(/^[\s,;:+—–-]+|[\s,;:+?!.—–-]+$/g, '').trim();
  const fix = (s) => s.replace(/\babt\b/gi, 'about').replace(/\bw\/\s?/gi, 'with ').replace(/\bwk\b/gi, 'week').replace(/\bpls\b/gi, 'please');
  const ACRO = /^(cu|llc|ai|it|hr|us|uk|eu|usa|nyc|sf|la)$/i;
  const titleCase = (s) => s.split(' ').map((w) => (ACRO.test(w) ? w.toUpperCase() : w === w.toLowerCase() ? cap(w) : w)).join(' ');

  // 0. normalise. ALL-CAPS notes are lowered so the rules (written for normal notes) still fire.
  const pre = preprocess(text, opt);
  const joined = pre.lines.map((l) => l.text).join('\n');
  const letters = (joined.match(/\p{L}/gu) || []).length;
  const shouting = letters > 20 && (joined.match(/\p{Lu}/gu) || []).length / letters > 0.7;
  const norm = (x) => (shouting ? x.toLowerCase() : x)
    .replace(/\be\.o\.d\b\.?/gi, 'eod').replace(/\be\.o\.w\b\.?/gi, 'eow').replace(/\ba\.s\.a\.p\b\.?/gi, 'asap')
    .replace(/\be\.g\./gi, 'eg').replace(/\bi\.e\./gi, 'ie').replace(/\bvs\./gi, 'vs').replace(/\b(mr|mrs|ms|dr)\./gi, '$1');

  const lead = (opt.lead || 'Nelson').trim();
  const alias = (opt.alias || '').trim();
  const us = (opt.org || 'Us').trim();
  const me = (opt.me || '').trim();
  const LB = `(?<![${B}/])`, RB = `(?![${B}/])`; // "/" excluded so alias N never matches N/A
  const aliasRe = alias ? new RegExp(LB + esc(alias) + RB, alias.length < 3 && !shouting ? 'u' : 'iu') : null;
  const leadNameRe = new RegExp(LB + esc(lead) + RB, 'iu');
  const leadHit = (t) => leadNameRe.test(t) || (!!aliasRe && aliasRe.test(t));
  const leadSwap = (t) => (aliasRe ? t.replace(new RegExp(aliasRe.source, aliasRe.flags + 'g'), lead) : t);

  let cd = null;
  if (opt.callDate && /^\d{4}-\d{2}-\d{2}$/.test(opt.callDate)) { const [y, m, d] = opt.callDate.split('-').map(Number); cd = new Date(y, m - 1, d); }
  const fmt = (d) => WDN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()];
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  // 1. clauses: split on sentence ends and "but"; long unpunctuated lines are split before action starts.
  const RUN = new RegExp(`\\s+(?=(?:we|i)\\s+(?:owe|need|needs|will|'ll|should|must|have to|to)\\b|(?:went over|discussed|covered|reviewed)\\b|\\p{L}+\\s+(?:needs? to|wants?|asked|is going to|promised to)(?![${B}])|(?:next|follow[- ]?up)\\s+(?:check[- ]?in|call|meeting|sync)\\b)`, 'iu');
  const clauses = [];
  const push = (p, extra = {}) => { p = clean(p); if (p) clauses.push({ id: 'L' + (clauses.length + 1), text: p, maps: [], ...extra }); };
  pre.lines.forEach((pl) => {
    const extra0 = { speaker: pl.speaker || null, ack: !!pl.ack };
    if (pl.assign) { push(norm(pl.text).replace(/^\s*(?:(?:[-*•‣◦·]|\d+[.)]|\[[ x]?\])\s+)+/i, ''), { ...extra0, assign: { who: norm(pl.assign.who || ''), task: norm(pl.assign.task || ''), due: norm(pl.assign.due || '') } }); return; }
    if (pl.attendees) { push(norm(pl.text), { ...extra0, attendees: true }); return; }
    if (pl.title) { push(norm(pl.text), { ...extra0, title: true }); return; }
    let line = norm(pl.text);
    line = line.replace(/^\s*(?:(?:[-*•‣◦·]|\d+[.)]|\[[ x]?\])\s+)+/i, '');
    const sents = line.split(/(?<=[\p{L}\p{N})\]?!"'])[.!;]+(?=\s|$)|\.\s+|(?<=\?)\s+(?=\p{Lu}\p{Ll})|[।॥。！？]+\s*/u);
    sents.forEach((s) => {
      const heading = /:\s*$/.test(s) && s.trim().split(/\s+/).length <= 4;
      s = clean(s); if (!s) return;
      let segs = [s];
      if (sents.length === 1 && s.length > 80) { const parts = s.split(RUN); if (parts.length >= 3) segs = parts; }
      segs.forEach((seg) => seg.split(/\s+but\s+/i).forEach((p, i) => push(p, { ...extra0, inherit: i > 0, heading })));
    });
  });

  // 2. people
  const people = {};
  const isUsName = (n) => { const x = String(n || '').toLowerCase().trim(); return !!x && (/^(we|us|me|i|our team)$/.test(x) || leadHit(x) || x === us.toLowerCase() || (!!me && (x === me.toLowerCase() || x.split(/\s+/)[0] === me.toLowerCase())) || x.split(/\s+/)[0] === lead.toLowerCase()); };
  const addP = (n, role, full, force) => {
    if (!n || n.length < 2 || PRONOUN.test(n) || NOBODY.test(n) || leadHit(n) || isUsName(n)) return;
    const common = STOP.has(cap(n.toLowerCase()));
    if (common && !(force && COMMON.test(n))) return;
    if (/^(we|i)$/i.test(n)) return;
    const k = n.toLowerCase();
    if (!people[k]) people[k] = { name: /^speaker \d+$/i.test(k) ? cap(k) : cap(k), full: '', role: '', side: 'client', common: common || COMMON.test(n) };
    if (full && !people[k].full) people[k].full = full;
    if (role && !people[k].role) people[k].role = shouting ? cap(role.split(' ').map((w) => (w.length <= 3 ? w.toUpperCase() : w)).join(' ')) : role;
  };
  // people the structure told us about: speakers, email senders and recipients, attendees
  pre.meta.people.forEach((p) => {
    if (p.us || isUsName(p.name)) return;
    const parts = p.name.split(/\s+/);
    const key = /^speaker\s*\d+$/i.test(p.name) ? 'Speaker ' + p.name.replace(/\D/g, '') : parts[0];
    addP(norm(key), p.role ? norm(p.role) : '', parts.length > 1 && !/^speaker/i.test(p.name) ? p.name : '', true);
    if (people[norm(key).toLowerCase()] && p.email) people[norm(key).toLowerCase()].email = p.email;
  });
  const all = clauses.map((c) => c.text).join('. ');
  for (const m of all.matchAll(/(?<![\p{L}\p{N}_<\/])(?:(\p{Lu}[\p{Ll}'’-]+)\s+)?(\p{L}[\p{Ll}'’-]+)\s*\(([^()<>]*\p{L}[^()<>]*)\)/gu)) {
    const role = clean(m[3]); if (role.length > 30) continue;
    const first = m[1] && !STOP.has(m[1]) ? m[1] : null;
    const key = first || m[2];
    if (/^\p{Lu}/u.test(key) || ROLEWORD.test(role) || shouting) addP(key, role, first ? first + ' ' + m[2] : '', ROLEWORD.test(role));
  }
  for (const m of all.matchAll(/(?<![\p{L}_])(\p{L}+)['’]?s\s+(assistant|ea|pa|manager|boss|cto|ceo|coo|cfo)\s+is\s+(\p{L}+)/giu)) { addP(m[1]); addP(m[3], (m[2].length < 4 ? m[2].toUpperCase() : m[2].toLowerCase()) + ' to ' + cap(m[1].toLowerCase())); }
  for (const m of all.matchAll(/(?<![\p{L}_])(\p{Lu}\p{Ll}+)\s+(?:from|in|on)\s+(finance|legal|it|ops|operations|security|compliance|procurement|hr|marketing|sales|engineering|product|accounting|billing)(?![\p{L}])/gu)) addP(m[1], m[2].length <= 3 ? m[2].toUpperCase() : m[2].toLowerCase());
  const actRe = new RegExp(`^(\\p{L}+)(?:\\s+(?:needs? to|will|is going to|promised to|to)|['’]ll|\\s*[—–:])\\s+${ACT}(?![${B}])`, 'iu');
  clauses.forEach((c) => { const m = fix(c.text).match(actRe); if (m) addP(m[1]); });
  const noParens = all.replace(/\([^)]*\)/g, ' ');
  const fullNames = new Set(Object.values(people).map((p) => p.full.split(' ')[1]).filter(Boolean));
  for (const m of noParens.matchAll(/(?<![\p{L}\p{N}_])(\p{Lu}\p{Ll}{2,})(?=\s+(?:needs?|wants?|will|said|says|asked|mentioned|loved|liked|thinks|agreed|is|was|to|has|had|can|could|would|should)(?![\p{L}])|['’]ll)/gu)) {
    if (!fullNames.has(m[1])) addP(m[1]);
  }
  const pnames = Object.keys(people);
  const clientPeople = () => pnames.filter((k) => people[k].side === 'client' && !/\bto\s/.test(people[k].role));
  // where person k is named in t (-1 if not). A name that is also a word ("Will", "May") counts only
  // when capitalised mid-sentence, or at the start of a line followed by something only a name can be followed by.
  const nameAt = (k, t) => {
    if (!people[k] || !people[k].common) { const m = new RegExp(`(?<![${B}])` + esc(k) + `(?![${B}])(?!['’]s assistant)`, 'iu').exec(t); return m ? m.index : -1; }
    const start = new RegExp('^' + esc(k) + `(?=\\s*(?:needs?\\b|wants?\\b|said\\b|says\\b|asked\\b|to\\b|is\\b|was\\b|has\\b|had\\b|will\\b|['’]ll|[—–:(]|,? (?:who|from)\\b))`, 'iu');
    if (start.test(t)) return 0;
    if (shouting) return -1;
    const re = new RegExp(`(?<![${B}])` + esc(cap(k)) + `(?![${B}])`, 'gu');
    for (const m of t.matchAll(re)) if (m.index > 0) return m.index;
    return -1;
  };
  const findPeople = (t) => {
    const hits = [];
    pnames.forEach((k) => { const i = nameAt(k, t); if (i >= 0) hits.push({ k, i }); });
    if (leadHit(t)) { const m = (aliasRe && aliasRe.exec(t)) || leadNameRe.exec(t); if (m) hits.push({ k: '#lead', i: m.index }); }
    const w = /(^|[^\p{L}])(we|we'll|we're|us|our)(?![\p{L}])/iu.exec(t);
    if (w && !/\b(if|whether)\s+we\b/i.test(t.slice(Math.max(0, w.index - 9), w.index + 4))) hits.push({ k: '#us', i: w.index });
    return hits.sort((a, b) => a.i - b.i).map((h) => h.k);
  };
  const nm = (k) => (k === '#lead' ? lead : k === '#us' ? us : k === '#unclear' ? 'Unclear' : people[k] ? people[k].name : k);
  // He/she never decides an owner by itself: only when one person on their side was named do we use them.
  const pronounOwner = () => { const cp = clientPeople(); return cp.length === 1 ? cp[0] : '#unclear'; };

  // 3. dates, resolved against the call date
  const DRE = new RegExp(`\\b(?:${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b|(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}(?![a-z])|${WEEKDAY}\\b(?:\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)\\b)?|(?:the\\s+)?(\\d{1,2})(st|nd|rd|th)\\b|next\\s+(wk|week)\\b|(eod|eow|asap|tomorrow|today)\\b|end of (?:the )?(?:week|day)\\b|(\\d{1,2})\\/(\\d{1,2})(?![\\d/])|in\\s+(\\d+|a|one|two|three|four)\\s+(days?|weeks?)\\b)`, 'gi');
  const parseDates = (t) => {
    const out = []; let mismatch = null;
    for (const m of t.matchAll(DRE)) {
      if (!cd) { out.push({ label: cap(m[0].toLowerCase()) }); continue; }
      const md = (mi, day) => { let d = new Date(cd.getFullYear(), mi, day); if (d < cd) d = new Date(cd.getFullYear() + 1, mi, day); return d; };
      const real = (mi, day) => day >= 1 && day <= new Date(2024, mi + 1, 0).getDate();
      if (m[1] || m[4]) { const mi = monthIdx(m[1] || m[4]), day = +(m[2] || m[3]); if (mi >= 0 && real(mi, day)) { const d = md(mi, day); out.push({ label: fmt(d), d }); } else mismatch = '“' + m[0] + '” isn’t a real date.'; }
      else if (m[11]) {
        const a = +m[11], b = +m[12];
        // 12/20 can only be month/day and 20/12 only day/month; 5/6 could be either, so we ask.
        const [mi, day] = a > 12 ? [b - 1, a] : [a - 1, b];
        if (mi >= 0 && mi < 12 && real(mi, day)) { const d = md(mi, day); out.push({ label: fmt(d), d }); if (a <= 12 && b <= 12 && a !== b) mismatch = '“' + m[0] + '” could be ' + MN[a - 1] + ' ' + b + ' or ' + b + ' ' + MN[b - 1] + '; I read it as ' + MN[a - 1] + ' ' + b + '.'; }
        else mismatch = '“' + m[0] + '” isn’t a real date.';
      } else if (m[13]) { const n = { a: 1, one: 1, two: 2, three: 3, four: 4 }[m[13].toLowerCase()] || +m[13]; const d = addDays(cd, /week/i.test(m[14]) ? n * 7 : n); out.push({ label: fmt(d), d }); }
      else if (m[5]) {
        const wd = WD[m[5].toLowerCase()];
        if (m[6]) {
          const n = +m[6]; let d = new Date(cd.getFullYear(), cd.getMonth(), n); if (d < cd) d = new Date(cd.getFullYear(), cd.getMonth() + 1, n);
          if (d.getDay() !== wd) mismatch = 'Notes say ' + WDN[wd] + ' the ' + n + ', but the ' + n + ' is a ' + WDL[d.getDay()] + '.';
          out.push({ label: fmt(d), d });
        } else { const n = (wd - cd.getDay() + 7) % 7 || 7; const d = addDays(cd, n); out.push({ label: fmt(d), d }); }
      } else if (m[7]) { const n = +m[7]; let d = new Date(cd.getFullYear(), cd.getMonth(), n); if (d < cd) d = new Date(cd.getFullYear(), cd.getMonth() + 1, n); out.push({ label: fmt(d), d }); }
      else if (m[9]) { const mon = addDays(cd, ((8 - cd.getDay()) % 7) || 7); out.push({ label: 'week of ' + fmt(mon), d: mon, end: addDays(mon, 4) }); }
      else { const k = (m[10] || (/end of (?:the )?day/i.test(m[0]) ? 'eod' : 'eow')).toLowerCase(); const d = k === 'tomorrow' ? addDays(cd, 1) : k === 'eow' || /end of (?:the )?week/.test(m[0]) ? addDays(cd, (5 - cd.getDay() + 7) % 7) : cd; out.push({ label: k === 'asap' ? 'ASAP' : fmt(d), d }); }
    }
    return { out, mismatch };
  };
  const stripDate = (s) => clean(s
    .replace(new RegExp(`\\s*\\b(by|on|before|until)?\\s*\\b(${MONTH}\\s+\\d{1,2}\\w*|\\d{1,2}(st|nd|rd|th)?\\s+(of\\s+)?${MONTH}(?![a-z])).*$`, 'i'), '')
    .replace(/\s*\b(by|on|before|until)\s+(the\s+)?\d{1,2}(st|nd|rd|th)\b.*$/i, '')
    .replace(/\s*\b(by|on|before|until)?\s*\b(\d{1,2}\/\d{1,2}|in\s+(\d+|a|one|two|three|four)\s+(days?|weeks?)\b|(next\s+)?(tomorrow|today|eod|eow|asap|next (wk|week)|end of (the )?(week|day)|this week|(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)(day|sday|nesday|rsday|urday)?\b)).*$/i, ''));
  const dueStr = (ds) => ds.map((x) => x.label).join(' or ');

  // 4. walk clauses
  const items = [], qs = [], email = { opener: '', topic: '', to: [], cc: [], day: '', client: opt.client || pre.meta.client || '' };
  let lastSubj = null, lastDecision = null, section = '';
  const smallTalk = (t) => {
    let x = ' ' + t.toLowerCase().replace(/[^\p{L}\s'’]/gu, ' ').replace(/’/g, "'").replace(/\s+/g, ' ') + ' ';
    for (const ph of SMALLTALK) x = x.split(' ' + ph + ' ').join(' ');
    x = x.trim(); if (!x) return /\p{L}/u.test(t);
    // a thank-you with nothing to do in it: "Thanks for walking us through the board yesterday"
    if (/^(?:thanks|thank you|appreciate|great|nice|good|lovely)\s+(?:so much\s+)?(?:for|to|chatting|meeting|seeing|catching|talking)\b/i.test(t) && !/\b(send|share|will|need|needs|can|could|should|by|before|owe|confirm)\b/i.test(t)) return true;
    const w = x.split(' ');
    return w.length <= 2 && w.every((y) => !!people[y] || leadHit(y) || isUsName(y));
  };
  const PRON = /^(?:(?:get|send|share|pass|forward|bring)\s+)?(?:those|them|it|that|these|this)(?:\s+(?:over|across|along|through|to (?:us|you)))?$/i;
  const LATER = /\s+(?:once|after|when)\s+(?:we\s+(?:have|get|receive|see)\s+)?(?:those|that|them|it|these|this)\b.*$|\s+(?:after that|then)$/i;
  const add = (c, it) => {
    // "I'll get those over by Friday" is the same job someone already named for that person
    if (it.type === 'They owe' && PRON.test((it.title || '').trim())) {
      const prev = [...items].reverse().find((x) => x.type === 'They owe' && x.owner === it.owner);
      if (prev) {
        if (!prev.src.includes(c.id)) prev.src.push(c.id); c.maps.push(prev.id);
        if (it.dates && it.dates.length && it.due !== prev.due) {
          if (prev.dates && prev.dates.length) q(c, prev.owner + '’s ' + (prev.what || prev.title).toLowerCase().replace(/^(?:the|their)\s+/, '') + ' has two dates in the notes: ' + prev.due + ' and ' + it.due + '. Which is right?', 'date');
          Object.assign(prev, { due: it.due, dates: it.dates });
        }
        return prev;
      }
    }
    // "we'll send a revised proposal once we have those" waits on the last thing they owe
    if (it.type === 'We owe' && LATER.test(it.title || '')) {
      const dep = [...items].reverse().find((x) => x.type === 'They owe');
      it.title = it.title.replace(LATER, ''); if (it.what) it.what = it.what.replace(LATER, '');
      if (dep) it.depOn = dep.id;
    }
    const key = (it.type + '|' + it.title).toLowerCase();
    const dup = items.find((x) => (x.type + '|' + x.title).toLowerCase() === key);
    if (dup) { if (!dup.src.includes(c.id)) dup.src.push(c.id); c.maps.push(dup.id); dup.dup = true; return dup; }
    it.id = 'T' + (items.length + 1); it.src = [c.id]; it.unsure = UNSURE.test(c.text); items.push(it); c.maps.push(it.id); return it;
  };
  const q = (c, text, kind) => {
    if (qs.some((x) => x.text === text)) { const ex = qs.find((x) => x.text === text); if (c && !ex.src.includes(c.id)) ex.src.push(c.id); if (c) c.maps.push(ex.id); return ex.id; }
    const id = 'Q' + (qs.length + 1); qs.push({ id, text, src: c ? [c.id] : [], kind }); if (c) c.maps.push(id); return id;
  };
  const lastOf = (k) => [...items].reverse().find((i) => i.ownerKey === k);
  const headerRe = /^(call|meeting|sync|catch[- ]?up|chat|intro|demo|notes|minutes|meeting minutes|kick-?off|recap)\b/i;

  clauses.forEach((c, idx) => {
    const t = fix(c.text).replace(/^(?:(?:um+|uh+|so|okay|ok|oh|and|honestly|well|yeah|basically|anyway|right|(?:quick|some|for|a bit of)\s+context|fyi)[,:\s]+)+(?=\p{L})/iu, ''), tl = t.toLowerCase();
    // "Sure, I'll put that together" answering "can you send the pricing?": the work is already on the tracker
    if (c.ack) {
      const prevIds = clauses[idx - 1] ? clauses[idx - 1].maps.filter((m) => /^T\d+$/.test(m)) : [];
      if (prevIds.length) { prevIds.forEach((id) => { const it = items.find((x) => x.id === id); if (it && !it.src.includes(c.id)) it.src.push(c.id); c.maps.push(id); }); c.kind = 'owe'; return; }
    }
    if (smallTalk(t) && !(idx === 0 && headerRe.test(t))) { c.maps.push('Small talk'); c.kind = 'talk'; return; }
    // "Attendees: Sara (CFO), Tom (Ops lead), Nelson" names who the email goes to
    if (c.title) { if (!email.topic && pre.meta.topic) email.topic = pre.meta.topic; c.maps.push('Email: subject'); c.kind = 'context'; return; }
    // "Priya to confirm" on its own, right after the check-in line
    const lastIt = items[items.length - 1];
    const confirmOnly = t.match(/^(\p{L}+)\s+(?:to|will|can|should)\s+confirm(?:\s+(?:that|it|the (?:time|date)))?$/iu);
    if (confirmOnly && lastIt && lastIt.meeting && people[confirmOnly[1].toLowerCase()]) {
      const k = confirmOnly[1].toLowerCase(); Object.assign(lastIt, { owner: nm(k), due: 'Confirm ASAP', status: 'Waiting', confirmer: k }); lastIt.src.push(c.id); c.maps.push(lastIt.id); c.kind = 'meet'; return;
    }
    if (c.attendees) {
      pnames.forEach((k) => { if (nameAt(k, t) >= 0 && !/\bto\s/.test(people[k].role) && !email.to.includes(k)) email.to.push(k); });
      c.maps.push('Email: to'); c.kind = 'context'; return;
    }
    // minutes rows with their own owner field: "Action: send NDA | Owner: Sara | Due: Fri", "@raj share logs"
    if (c.assign) {
      const a = c.assign, who = clean(a.who || ''), task = clean(fix(a.task || ''));
      const { out: ads, mismatch: am } = parseDates(task + (a.due ? ' ' + a.due : ''));
      const dueTxt = ads.length ? dueStr(ads) : a.due ? cap(clean(a.due)) : '';
      const title = cap(stripDate(task) || task);
      const what = stripDate(task).replace(/^(send|share|deliver|prepare|draft|write|get|put together|build|create|revise|update)\s+(them\s+|you\s+)?/i, '').replace(/^(a|an|the)\s+/i, '');
      if (!who || NOBODY.test(who)) {
        add(c, { title, type: 'Action', owner: 'Unknown', due: dueTxt || 'Not given', dates: ads, status: 'Needs owner', what });
        q(c, 'Who owns “' + title.toLowerCase() + '”, us or ' + (email.client || 'them') + '? The notes don’t say.', 'owner'); c.kind = 'owe-them';
      } else if (isUsName(who)) {
        add(c, { title, type: 'We owe', owner: us, due: dueTxt || 'Before next check-in', dates: ads, status: 'Open', what }); c.kind = 'owe';
      } else {
        const k = who.toLowerCase().split(/\s+/)[0];
        if (!people[k]) { addP(who.split(/\s+/)[0], '', who.includes(' ') ? who : '', true); if (people[k]) pnames.push(k); }
        add(c, { title, type: 'They owe', owner: people[k] ? nm(k) : cap(who), ownerKey: people[k] ? k : null, due: dueTxt || 'Not given', dates: ads, status: 'Waiting', what }); c.kind = 'owe-them';
      }
      if (am) q(c, am + ' Which date is right?', 'date');
      return;
    }
    let ps = findPeople(t);
    const pron = t.match(/^(he|she|they)(?:['’](?:ll|d|s))?\b/i);
    if (!ps.length && c.inherit && lastSubj) ps = [lastSubj];
    if (!ps.length && pron && !/^they$/i.test(pron[1])) ps = [pronounOwner()];
    const subj = ps[0] || null; if (subj && subj[0] !== '#') lastSubj = subj;
    const { out: ds, mismatch } = parseDates(t);
    let hit = false, dateAsked = false;

    // header line: the first clause, when it names the call or its people
    if (idx === 0 && (headerRe.test(t) || (/\bwith\b/i.test(t) && pnames.some((k) => wre(k).test(t))))) {
      pnames.forEach((k) => { if (wre(k).test(t) && !/\bto\s/.test(people[k].role)) email.to.push(k); });
      const dm = t.match(new RegExp(`\\b${WEEKDAY}\\b`, 'i')); if (dm) email.day = WDL[WD[dm[1].toLowerCase()]];
      const am = t.match(/\b(?:at|from)\s+(\p{L}[\w&.]*(?:\s+\p{Lu}[\w&.]*)*)/u);
      if (!email.client && am) email.client = titleCase(am[1]);
      if (!email.client) t.split(/,\s*/).slice(1).forEach((f) => { f = clean(f); if (f && !findPeople(f).length && !parseDates(f).out.length && !/\b(mon|tue|tues|wed|thu|thurs|fri|sat|sun)\w*\b/i.test(f) && f.length < 50) email.client = email.client || titleCase(clean(f.replace(/["'“”<>]/g, ''))); });
      if (!email.client && !t.includes(',')) {
        let rest = t.replace(/\([^)]*\)/g, ' ').replace(headerRe, '').replace(/\b(with|minutes|notes|sync|call|meeting|recap|summary|kick-?off|check-?in|weekly|intro)\b/gi, ' ').replace(new RegExp(`(?<![${B}])` + esc(us) + `(?![${B}])`, 'giu'), ' ').replace(/[:/|·•—–]+|\s-\s/g, ' ').replace(/\bwith\b/gi, ' ').replace(new RegExp(`\\b${WEEKDAY}\\b`, 'gi'), ' ').replace(/[+&]|\band\b/gi, ' ');
        pnames.forEach((k) => { rest = rest.replace(new RegExp(`(?<![${B}])` + esc(k) + `(?![${B}])`, 'giu'), ' '); });
        rest = clean(rest); if (rest && rest.split(' ').length <= 4) email.client = titleCase(rest);
      }
      c.maps.push('Email: to'); c.kind = 'context';
      return;
    }
    // a second call header: keep it, and suggest splitting the paste into two calls
    if (idx > 0 && headerRe.test(t) && /\bwith\b/i.test(t) && findPeople(t).some((k) => k[0] !== '#')) {
      c.maps.push('Second call'); c.kind = 'context';
      q(c, 'These notes look like more than one call (“' + c.text + '” starts another). Split them into separate calls so each gets its own email?', 'unplaced');
      return;
    }
    // headings such as "Action items:" carry no work of their own
    if (c.heading || /^(action items?|next steps|to-?dos?|notes|agenda|follow[- ]?ups?|takeaways|summary|recap|attendees|decisions?|risks?|blockers?|concerns|open questions?)$/i.test(t)) {
      section = /decision|agreed|takeaway/i.test(t) ? 'decisions' : /action|next step|to-?do|follow/i.test(t) ? 'actions' : /risk|blocker|concern/i.test(t) ? 'risks' : '';
      c.maps.push('Heading'); c.kind = 'context'; return;
    }
    // "TBD: pricing" and friends are open decisions
    const tbd = t.match(/^(?:tbd|open question|undecided|to decide|open|decide)\s*[:—–-]?\s+(.+)$/i);
    if (tbd) { const what = clean(tbd[1]); lastDecision = add(c, { title: cap(what) + ': to decide', type: 'Decision', owner: lead, due: 'Before next check-in', status: 'Needs decision', what }); c.kind = 'decision'; hit = true; }
    // topic
    const tm = t.match(/^(?:we\s+)?(?:went over|discussed|covered|reviewed|walked (?:them )?through|talked (?:about|through)|demo(?:ed)?)\s+(?:the\s+)?(.+)$/i);
    if (tm) { email.topic = email.topic || clean(tm[1]); c.maps.push('Email: topic'); c.kind = 'context'; hit = true; }
    // sentiment
    // "happy to take a stab at the deck" is an offer, not a mood: let it fall through to the commitment rules or Review
    const offer = /\b(?:happy|glad|keen|excited|pleased)\s+to\s+(?!hear|see|be\b|meet|help\b|chat|connect|join|have\b)\p{L}/iu.test(t);
    const sm = !offer && t.match(/\b(happy|liked|loved|impressed|excited|pleased|keen|concerned|worried|frustrated|unhappy|annoyed|disappointed|clunky|confusing|buggy|slow|underwhelmed|confused)\b(?:\s+(?:with|about|by|w)\b)?\s*(?:the\s+|our\s+)?(\p{L}+)?/iu);
    if (sm) {
      const flipped = /\b(not|isn'?t|wasn'?t|aren'?t|weren'?t|no longer|never)\s+(?:\w+\s+)?$/i.test(t.slice(0, sm.index));
      const pos = /happy|liked|loved|impressed|excited|pleased|keen/i.test(sm[1]) && !flipped;
      const speakerK = c.speaker ? norm(c.speaker.split(/\s+/)[0]).toLowerCase() : null;
      const feeler = subj && subj[0] !== '#' ? nm(subj) : speakerK && people[speakerK] ? nm(speakerK) : 'They';
      const obj = sm[2] && !/^(it|that|this|them|but|and|so|w|with|about|to|we|us)$/i.test(sm[2]) ? sm[2].toLowerCase() : '';
      if (pos) { if (!email.opener) email.opener = 'Glad the ' + (obj || 'session') + ' landed well.'; c.maps.push('Email: opener'); }
      else if (/clunky|confusing|buggy|slow|broken|confused|underwhelmed/i.test(sm[1])) q(c, feeler + ' flagged this: “' + c.text + '”. Do you want to address it before or on the next call?', 'risk');
      else q(c, feeler + ' sounded ' + (flipped ? 'not ' : '') + sm[1].toLowerCase() + ' (“' + c.text + '”). Do you want to address that before or on the next call?', 'risk');
      c.kind = c.kind || 'context'; hit = true;
    }
    // people facts
    if (/\b(assistant|ea|pa)\s+is\b/i.test(t)) { c.maps.push('People'); hit = true; c.kind = c.kind || 'context'; }
    // cc rule
    if (/\bcc\b|\bcopy (her|him|them) (in|on)\b|\bloop (her|him|them|\w+) in\b|\bloop in\s+[a-z]+|\bkeep [a-z]+ in the loop\b|\binclude (her|him|them|\w+) on\b/i.test(t)) {
      const order = ps.filter((k) => k[0] !== '#'); const who = order[order.length - 1];
      if (who && !email.cc.includes(who)) email.cc.push(who);
      const scope = t.match(/\bon\s+(?:the\s+|all\s+)?(?!every|all\b|everything|emails?\b|it\b|them\b)([a-z][\w-]*(?:\s+[a-z][\w-]*){0,2}?)(?:\s+(?:going forward|from now on|too|as well))?$/i);
      add(c, { title: 'Cc ' + nm(who || 'them') + (scope && !/^(it|them|this|that)$/i.test(scope[1]) ? ' on ' + scope[1].toLowerCase() + ' emails' : ' on every email'), type: 'Comms rule', owner: 'Everyone', due: 'Ongoing', status: 'Ongoing' });
      c.maps.push('Email: cc'); c.kind = 'rule'; hit = true;
    }
    // negation: "no longer wants", "no need for compliance review", "we don't owe anything"
    const negated = !hit && NEG.test(t) && !NEG_OK.test(t);
    if (negated) {
      const G = '(compliance|legal|security|infosec|privacy|audit|procurement|sign[- ]?off|approval)';
      const gate = t.match(new RegExp(`\\b(?:no need for|no|not|without|skip(?:ping)?|n\\/a for|don'?t need|doesn'?t need)\\s+(?:a\\s+|the\\s+|any\\s+)?${G}\\b|\\b${G}\\s+(?:review\\s+)?(?:is\\s+|isn'?t\\s+)?(?:not needed|n\\/a|not required|isn'?t needed|not necessary)`, 'i'));
      if (gate) gate[1] = gate[1] || gate[2];
      const hold = t.match(/\bwe\s+(?:won'?t|will not|can'?t|cannot|shouldn'?t)\s+(.+?)\s+(?:until|till|before|unless)\s+(.+)$/i);
      const want = t.match(/\b(?:want|wants|wanted|need|needs|asking for|ask for)\s+(?:the\s+)?(.+?)(?:\s+(?:anymore|any more|after all|now))?$/i);
      if (hold) {
        const what = stripDate(clean(hold[1]));
        add(c, { title: cap(what), type: 'We owe', owner: us, due: 'After ' + clean(hold[2]), status: 'Blocked', what: what.replace(/^(send|share)\s+/i, '').replace(/^(a|an|the)\s+/i, ''), note: 'held until ' + clean(hold[2]) });
        const gw = hold[2].match(new RegExp(G, 'i'));
        if (gw) add(c, { title: cap(gw[1].toLowerCase()) + ' review', type: 'Gate', owner: cap(gw[1].toLowerCase()) + ' team', due: 'Before we ' + what, status: 'Open', dept: gw[1].toLowerCase(), before: 'we ' + what });
      } else if (gate) {
        add(c, { title: cap(gate[1].toLowerCase()) + ' review: notes say not needed', type: 'Noted', owner: lead, due: 'Before go-live', status: 'Needs decision' });
        q(c, 'The notes say ' + gate[1].toLowerCase() + ' review isn’t needed (“' + c.text + '”). Can you confirm that before we skip it?', 'confirm');
      } else if (want && !/\bwe\b/i.test(t.slice(0, want.index))) {
        const what = clean(want[1]);
        const prev = items.find((i) => i.type === 'Decision' && i.what && what.toLowerCase().includes(i.what.toLowerCase().split(' ')[0]));
        if (prev) { prev.status = 'Done'; prev.note = 'later dropped (' + c.id + ')'; }
        add(c, { title: 'No longer wanted: ' + what, type: 'Noted', owner: subj && subj[0] !== '#' ? nm(subj) : email.client || 'Client', due: 'Ongoing', status: 'Noted', what, dropped: true });
        q(c, (subj && subj[0] !== '#' ? nm(subj) : 'They') + ' no longer want' + (subj && subj[0] !== '#' ? 's' : '') + ' ' + what + '. Should the follow-up confirm it’s out of scope?', 'scope');
      } else add(c, { title: cap(t), type: 'Noted', owner: subj ? nm(subj) : us, due: 'Ongoing', status: 'Noted' });
      c.kind = 'context'; hit = true;
    }
    // lead defers ("N said he'd think about it"): attaches to the last decision unless it names a new subject
    if (!negated && leadHit(t) && /\b(think|consider|look into|get back|circle back|decide|check|review|come back|mull)\b/i.test(t)) {
      const about = t.match(/\b(?:about|on|regarding|re)\s+(?:the\s+)?(.+)$/i);
      const obj = about ? stripDate(clean(about[1].split(/\s+(?:and|then|before|so)\s+|,/)[0])) : '';
      const same = !obj || /^(it|that|this|them|those|these)(?:\s+(?:one|part|bit|piece))?$/i.test(obj) || (lastDecision && lastDecision.what && obj.toLowerCase().split(' ').some((w) => w.length > 3 && lastDecision.what.toLowerCase().includes(w)));
      if (lastDecision && same) { lastDecision.owner = lead; lastDecision.src.push(c.id); lastDecision.note = lead + ' to think it over'; c.maps.push(lastDecision.id); }
      else { const what = obj && !/^(it|that|this)$/i.test(obj) ? obj : clean(leadSwap(t)); lastDecision = add(c, { title: cap(what) + ': ' + lead + ' to decide', type: 'Decision', owner: lead, due: 'Before next check-in', status: 'Needs decision', what }); }
      c.kind = 'decision'; hit = true;
    }
    // request / scope / pricing
    const meetish = /\b(check[- ]?in|meeting|sync|catch[- ]?up|follow[- ]?up call|next call)\b/i.test(t) && (ds.length || /\bnext\b/i.test(t));
    const rq = !negated && !tbd && !meetish && t.match(/\b(?:wants?|would (?:also |really )?like|asked (?:if|whether) (?:we|you) (?:can|could)(?: (?:do|add|build|support|handle|take on))?|asked (?:for|about)|requested|interested in|can we|could we)\s+(?:it to\s+|us to\s+)?(?:handle|support|do|add|include|build|cover|have)?\s*(.+?)(?:\s+(?:too|also|as well|next))?(?:\?+|\s+\+|,|$)/i);
    if (rq && !/\bwe (owe|need to|will)\b/i.test(tl)) {
      const what = clean(rq[1]).replace(/^(the|a|an)\s+/i, '').replace(/^(?:quote|price|pricing|estimate|costing|cost)\s+(?:for|on)\s+(?:adding\s+|doing\s+)?(?:the\s+|a\s+)?/i, '');
      const scope = /\bscope\b|\btoo\b|\balso\b|\badditional\b|\bextra\b|\bnew\b|\bnext\b|\banother\b|\bphase\b/i.test(t) || (clauses[idx + 1] && /\bscope\b/i.test(clauses[idx + 1].text));
      const price = /\bcost|\bprice|\bpricing|\bquote|\bbudget|\bfee/i.test(t);
      const next = /\bnext\b(?!\s+(?:week|wk|month|monday|tuesday|wednesday|thursday|friday|time|call|check-?in|meeting|year|quarter|sync))|\bphase\b/i.test(t);
      const asker = subj && subj[0] !== '#' ? subj : null;
      const it = add(c, { title: cap(what) + (next ? ' (next phase)' : scope ? ' (new ask)' : '') + (price ? ': approach and cost' : scope ? ': scope and impact' : ''), type: 'Decision', owner: lead, due: 'Before next check-in', status: 'Needs decision', what, asker, scope, price, next });
      lastDecision = it; c.kind = 'decision'; hit = true;
    }
    // scope remark on its own ("wasnt in original scope")
    if (!rq && !negated && /\bscope\b/i.test(t) && lastDecision) { lastDecision.src.push(c.id); lastDecision.scope = true; lastDecision.scopeUnsure = UNSURE.test(t); c.maps.push(lastDecision.id); c.kind = 'decision'; hit = true; }
    // we owe
    const wo = !negated && t.match(/\b(?:we|we'll|we will|we need to|we have to|we should|we must|we owe|we to|i'll|i will|i owe)\b\s*(?:owe\s+|need to\s+|will\s+|have to\s+|should\s+|must\s+|to\s+)?(?:(them|you|him|her|\w+)\s+)?(.+)$/i);
    if (wo && !/\b(if|whether)\s+we\b/i.test(t) && /\b(we|i)('ll| will| owe| need to| have to| should| must| to)\b/i.test(t)) {
      const owe = /\bowe\b/i.test(t);
      let what = clean(owe ? wo[2] : (wo[1] && !/^(them|you|him|her)$/i.test(wo[1]) ? wo[1] + ' ' : '') + wo[2]);
      what = stripDate(what.replace(/^'(ll|d|re)\s+/i, ''));
      const obj = what.replace(/^(send|share|deliver|prepare|draft|write|get|put together|build|create|revise|update)\s+(them\s+|you\s+)?/i, '').replace(/^(a|an|the)\s+/i, '');
      add(c, { title: cap((owe ? 'Send ' : '') + what), type: 'We owe', owner: us, due: ds.length ? dueStr(ds) : 'Before next check-in', dates: ds, status: 'Open', what: obj });
      c.kind = 'owe'; hit = true;
    }
    // meeting
    const isMeet = /\b(check[- ]?in|meeting|sync|catch[- ]?up|follow[- ]?up call|next call)\b/i.test(t) && (ds.length || /\bnext\b/i.test(t));
    if (isMeet) {
      const conf = t.match(new RegExp(`(?<![${B}])(\\p{L}+)\\s+to\\s+confirm\\b`, 'iu'));
      const who = conf && people[conf[1].toLowerCase()] ? conf[1].toLowerCase() : null;
      add(c, { title: 'Next check-in' + (ds.length ? ': ' + dueStr(ds) : ''), type: 'Meeting', owner: who ? nm(who) : us, due: who ? 'Confirm ASAP' : ds.length ? dueStr(ds) : 'Set date', dates: ds, status: who ? 'Waiting' : ds.length && !UNSURE.test(t) ? 'Scheduled' : 'Open', confirmer: who, meeting: true });
      c.kind = 'meet'; hit = true;
      if (mismatch) { q(c, mismatch + ' Which date is right?', 'date'); dateAsked = true; }
    }
    // client owes ("raj needs to send", "he'll send logs", "Raj — share credentials", "someone needs to send")
    const co = !isMeet && !negated && t.match(new RegExp(`(?<![${B}])(\\p{L}+)(?:\\s+(?:needs? to|will|is going to|promised to|said (?:s?he|they)['’]?d|to)|['’]ll|\\s*[—–:])\\s+${ACT}(?![${B}])\\s*(.*)$`, 'iu'));
    if (co && !/^(we|i|us)$/i.test(co[1])) {
      const w = co[1].toLowerCase();
      let who = people[w] && (!people[w].common || nameAt(w, t) === co.index) ? w : PRONOUN.test(w) || /^(he|she)$/i.test(w) ? pronounOwner() : NOBODY.test(w) ? '#nobody' : null;
      if (who) {
        const rest = stripDate(clean(co[3].split(/,\s*(?:said|by|maybe|probably)|\s+said\s+/i)[0]));
        const title = cap(co[2].toLowerCase() + (rest ? ' ' + rest : ''));
        if (who === '#nobody') {
          add(c, { title, type: 'Action', owner: 'Unknown', due: ds.length ? dueStr(ds) : 'Not given', dates: ds, status: 'Needs owner', what: rest });
          q(c, 'Who owns “' + title.toLowerCase() + '”, us or ' + (email.client || 'them') + '? The notes don’t say.', 'owner');
          c.kind = 'owe-them';
        } else {
          add(c, { title, type: 'They owe', owner: nm(who), ownerKey: who, due: ds.length ? dueStr(ds) : 'Not given', dates: ds, status: 'Waiting', what: rest });
          c.kind = 'owe-them';
          if (who === '#unclear') q(c, 'Who is “' + co[1] + '” in “' + c.text + '”? More than one person was named, so I didn’t guess.', 'owner');
          if (mismatch) { q(c, mismatch + ' Which date did they mean?', 'date'); dateAsked = true; }
        }
        hit = true;
      }
    }
    // passive voice: "docs will be sent by raj on fri"
    const pv = !hit && !negated && t.match(new RegExp(`^(?:the\\s+)?(.+?)\\s+(?:will|should|must|needs? to|is going to|are going to|is to|are to)\\s+be\\s+(sent|shared|provided|confirmed|signed|booked|scheduled|forwarded|reviewed|drafted|prepared|updated)\\s+by\\s+(\\p{L}+)(?![${B}])`, 'iu'));
    if (pv) {
      const by = pv[3].toLowerCase();
      const verb = { sent: 'send', shared: 'share', provided: 'provide', confirmed: 'confirm', signed: 'sign', booked: 'book', scheduled: 'schedule', forwarded: 'forward', reviewed: 'review', drafted: 'draft', prepared: 'prepare', updated: 'update' }[pv[2].toLowerCase()];
      const ownUs = /^(us|we|me)$/i.test(by) || leadHit(pv[3]);
      if (!ownUs && !people[by] && !STOP.has(cap(by))) { addP(by); pnames.push(by); }
      const title = cap(verb + ' ' + clean(pv[1]));
      if (ownUs) add(c, { title, type: 'We owe', owner: us, due: ds.length ? dueStr(ds) : 'Before next check-in', dates: ds, status: 'Open', what: clean(pv[1]) });
      else if (people[by]) add(c, { title, type: 'They owe', owner: nm(by), ownerKey: by, due: ds.length ? dueStr(ds) : 'Not given', dates: ds, status: 'Waiting', what: clean(pv[1]) });
      if (ownUs || people[by]) { c.kind = ownUs ? 'owe' : 'owe-them'; hit = true; }
    }
    // gate / compliance
    const gm = t.match(/\b(compliance|legal|security|infosec|privacy|audit|risk|procurement)\b/i) || (/\bsign[- ]?off|\bapprov|\breal (\w+ )?data\b|\bproduction\b|\bpii\b/i.test(t) && ['approval']);
    if (gm && !c.kind && !(section === 'actions' && !/\b(review|sign[- ]?off|approv)/i.test(t))) {
      const dept = gm[1] ? gm[1].toLowerCase() : 'approval';
      const bf = t.match(/\bbefore\s+(.+?)(?:,|$)/i);
      const unknown = /didn'?t say who|did not say who|not sure who|no name|unknown|tbd/i.test(t);
      const named = ps.filter((k) => k[0] !== '#');
      const act = t.match(/\b(?:needs? to|has to|must|wants to|to)\s+(.+?)(?:\s+before\b|,|$)/i);
      add(c, { title: bf || !act ? cap(dept) + ' review' + (bf ? ' before ' + clean(bf[1]) : '') : cap(dept) + ': ' + clean(act[1]), type: 'Gate', owner: unknown ? 'Unknown' + (named[0] ? ', ask ' + nm(named[0]) : '') : named.length > 1 ? nm(named[1]) : cap(dept) + ' team', due: bf ? 'Before ' + clean(bf[1]) : 'Before go-live', status: 'Open', dept, before: bf ? clean(bf[1]) : '', unknown, raiser: named[0] || null });
      c.kind = 'gate'; hit = true;
    }
    // a bare date about someone's last item ("raj said eow") updates that item
    if (!hit && ds.length && subj && subj[0] !== '#' && lastOf(subj)) {
      const it = lastOf(subj); it.due = dueStr(ds); it.dates = ds; it.src.push(c.id); it.note = 'date from ' + c.id; c.maps.push(it.id); c.kind = 'owe-them'; hit = true;
    }
    // key facts: budgets, volumes, counts
    if (!hit && /\$\s?\d|[€£₹]\s?\d|\b\d[\d,.]*\s?(k|m|bn|x|%|percent|users?|seats?|members?|accounts?|people|employees|branches|locations|clinics|sites|stores|offices|hospitals|schools|teams|countries|markets|warehouses|lanes|trucks|patients|members|customers|orders|shipments|transactions)\b|\bbudget\b|\bvolume\b|\bheadcount\b|\brevenue\b|\barr\b/i.test(t)) {
      add(c, { title: cap(t), type: 'Noted', owner: subj && subj[0] !== '#' ? nm(subj) : email.client || 'Client', due: 'Ongoing', status: 'Noted', fact: true });
      c.kind = 'context'; hit = true;
    }
    // "pricing (rough) is fine", "go with the 3-month pilot", anything under a "Decisions:" heading
    const agreedRe = /\b(agreed|decided|approved|signed off|go(?:ing)? with|went with|locked(?: in)?|settled on|chose|chosen|is fine|are fine|was fine|works for (?:them|us|everyone|both)|green[- ]?lit|ok['’]?d|okayed|sounds? good to (?:them|us|everyone)|is a go|confirmed)\b/i;
    if (!hit && !negated && !UNSURE.test(t) && (agreedRe.test(t) || section === 'decisions')) {
      const body = t.replace(/^(?:we\s+|both sides\s+|everyone\s+)?(?:agreed|decided)\s+(?:to|on|that)\s+/i, '');
      add(c, { title: 'Agreed: ' + body.charAt(0).toLowerCase() + body.slice(1), type: 'Agreed', owner: 'Both sides', due: 'Done', status: 'Done', what: body });
      c.kind = 'agreed'; hit = true;
    }
    // "<person> will/to <verb> …" with a verb outside the usual list ("Tom to investigate SSO")
    if (!hit && !negated) {
      const gm2 = t.match(new RegExp(`^(?:@)?(\\p{L}+)(?:\\s+(?:will|is going to|needs? to|has to|agreed to|offered to|promised to|to)|['’]ll)\\s+(?!be\\b|have\\b|need\\b|want\\b|like\\b|love\\b|think\\b|probably\\b|also\\b|not\\b|maybe\\b|ever\\b|still\\b|never\\b)(\\p{L}+)\\s*(.*)$`, 'iu'));
      if (gm2) {
        const w = gm2[1].toLowerCase();
        const ownUs = isUsName(w);
        const who = ownUs ? null : people[w] ? w : null;
        if (ownUs || who) {
          const title = cap(stripDate(clean(gm2[2] + ' ' + gm2[3])) || clean(gm2[2] + ' ' + gm2[3]));
          if (ownUs) { add(c, { title, type: 'We owe', owner: us, due: ds.length ? dueStr(ds) : 'Before next check-in', dates: ds, status: 'Open', what: title.toLowerCase() }); c.kind = 'owe'; }
          else { add(c, { title, type: 'They owe', owner: nm(who), ownerKey: who, due: ds.length ? dueStr(ds) : 'Not given', dates: ds, status: 'Waiting', what: stripDate(clean(gm2[3])) || title.toLowerCase() }); c.kind = 'owe-them'; }
          hit = true;
        }
      }
    }
    // under "Action items:" a line with no owner is still an action, so it gets an owner question, not a "what is this"
    if (!hit && section === 'actions' && /^\p{L}+/u.test(t)) {
      const title = cap(stripDate(t) || t);
      add(c, { title, type: 'Action', owner: 'Unknown', due: ds.length ? dueStr(ds) : 'Not given', dates: ds, status: 'Needs owner', what: title.toLowerCase() });
      q(c, 'Who owns “' + title.toLowerCase() + '”, us or ' + (email.client || 'them') + '? The notes don’t say.', 'owner');
      c.kind = 'owe-them'; hit = true;
    }
    if (!hit && section === 'risks') {
      add(c, { title: cap(t), type: 'Noted', owner: lead, due: 'Before go-live', status: 'Open', risk: true });
      q(c, 'The notes list “' + c.text + '” as a risk. Who owns it, and does it change anything we promise?', 'risk');
      c.kind = 'gate'; hit = true;
    }
    if (mismatch && !dateAsked) q(c, mismatch + ' Which date is right?', 'date');
    if (!hit) {
      const it = add(c, { title: cap(clean(t)), type: 'Review', owner: us, due: 'Not given', status: 'Open' });
      if (it.src.length === 1) q(c, 'I couldn’t place this line: “' + c.text + '”. What should happen with it?', 'unplaced');
      c.kind = 'unplaced';
    }
  });

  // 5. cross-item judgment
  const meet = items.find((i) => i.meeting);
  const decisions = items.filter((i) => i.type === 'Decision' && i.status !== 'Done');
  const theyOwe = items.filter((i) => i.type === 'They owe');
  const weOwe = items.filter((i) => i.type === 'We owe');
  const cn = email.client || 'the client';
  if (meet) decisions.forEach((d) => (d.due = 'Before ' + (meet.dates && meet.dates[0] ? meet.dates[0].label : 'next check-in')));
  if (meet) weOwe.forEach((w) => { if (w.due === 'Before next check-in' && meet.dates && meet.dates[0]) w.due = 'Before ' + meet.dates[0].label; });

  decisions.forEach((d) => {
    const c = clauses.find((x) => x.id === d.src[0]);
    const who = d.asker ? nm(d.asker) : cn;
    if (d.price) q(c, 'Do we want to take on ' + d.what + (d.next ? ' as the next phase' : '') + ', and is there a price range I can share with ' + who + '?', 'scope');
    else if (d.scope) q(c, 'Is ' + d.what + ' covered by the current ' + (email.topic || 'scope') + ' and price, or is it a paid change?' + (d.scopeUnsure || d.unsure ? ' The notes aren’t sure it was in the original scope.' : ''), 'scope');
    else if (d.asker || d.title.endsWith(': to decide')) q(c, d.asker ? 'How do you want to answer ' + who + '’s ask about ' + d.what + '?' : 'What’s the call on ' + d.what + '?', 'scope');
    else q(c, 'What do you want to tell ' + cn + ' about ' + d.what + '?', 'scope');
  });
  items.filter((i) => i.type === 'Gate').forEach((g) => {
    const c = clauses.find((x) => x.id === g.src[0]);
    if (g.unknown) q(c, 'Do we know who runs ' + cn + '’s ' + g.dept + ' review, and what they need from us?', 'owner');
  });
  const depRe = /timeline|migration plan|rollout plan|implementation plan|integration plan|estimate|proposal|quote|schedule|roadmap|sow/i, needRe = /docs|documentation|access|credentials|api|data|specs?|sandbox|requirements|logins?|numbers|figures|volumes?|metrics/i;
  weOwe.forEach((w) => {
    const dep = (w.depOn && theyOwe.find((x) => x.id === w.depOn)) || theyOwe.find((x) => needRe.test(x.title));
    if (w.depOn && dep && w.status !== 'Done') {
      w.status = 'Blocked'; w.blockedBy = dep.id; w.dueNote = 'after ' + dep.id;
      if (w.due === 'Before next check-in' || /^Before /.test(w.due)) w.due = 'After ' + dep.owner + '’s ' + (dep.what || dep.title).replace(/^(?:send|share|get)\s+/i, '').replace(/^(?:over|across)\s+/i, '').replace(/^(?:the|their|us|our)\s+/i, '');
      return;
    }
    if (depRe.test(w.title) && dep && !(/sow|proposal|quote/i.test(w.title) && !/docs|documentation|specs?|requirements|data/i.test(dep.title))) {
      w.status = 'Blocked'; w.blockedBy = dep.id; w.dueNote = 'after ' + dep.id;
      const c = clauses.find((x) => x.id === w.src[0]);
      q(c, 'Can the ' + w.what.toLowerCase() + ' go out before ' + dep.owner + '’s ' + (dep.what || 'input').replace(/^(?:the|their)\s+/i, '') + ' arrive, with that dependency stated?', 'dep');
    }
  });
  if (meet && meet.dates && meet.dates.length && meet.dates[0].d) {
    const first = meet.dates.reduce((a, b) => (a.d && b.d && b.d < a.d ? b : a));
    theyOwe.forEach((x) => {
      const last = (x.dates || []).filter((d) => d.d).map((d) => d.end || d.d).sort((a, b) => b - a)[0];
      if (last && first.d && last >= first.d) {
        const c = clauses.find((y) => y.id === x.src[0]);
        q(c, x.owner + '’s ' + (x.what || x.title).replace(/^(?:the|their|us|our)\s+/i, '') + ' may arrive after the check-in on ' + first.label + '. Push the check-in, or hold it without them?', 'date');
      }
    });
  }
  // what the structure of the paste told us: who the email goes to, who is cc'd, the thread's subject
  const keyOf = (name) => { const k = norm(/^speaker\s*\d+$/i.test(name) ? 'Speaker ' + name.replace(/\D/g, '') : name.split(/\s+/)[0]).toLowerCase(); return people[k] ? k : null; };
  pre.meta.cc.forEach((n) => { const k = keyOf(n); if (k && !email.cc.includes(k)) email.cc.push(k); });
  if (!email.to.length) pre.meta.people.filter((p) => !p.us && (p.addressed || pre.meta.speakers.includes(p.name))).forEach((p) => { const k = keyOf(p.name); if (k && !email.to.includes(k) && !email.cc.includes(k)) email.to.push(k); });
  if (!email.client && items.length && pre.meta.formats.some((f) => f !== 'email')) q(null, 'Which company is this call with? The ' + pre.meta.formats[0] + ' doesn’t name it, so the email subject is generic until you add it under Call details.', 'client');
  if (pre.meta.noUsSpeaker) q(null, 'None of the speakers matched ' + lead + (me ? ' or ' + me : '') + ', so I treated everyone as ' + (email.client || 'the client') + '’s side. Who on the call was from ' + us + '?', 'owner');
  const body = clauses.filter((c) => c.kind !== 'talk').map((c) => c.text).join(' ');
  const bodyLetters = (body.match(/\p{L}/gu) || []).length;
  const latin = (body.match(/\p{Script=Latin}/gu) || []).length;
  const words = body.toLowerCase().match(/\p{L}+/gu) || [];
  const english = words.filter((w) => ENGLISH.test(w)).length;
  if (bodyLetters > 0 && (latin / bodyLetters < 0.5 || (words.length >= 6 && english / words.length < 0.08)))
    q(null, 'Most of these notes don’t look like English, and the rules only read English. Every line is kept on the tracker for review; an English version would let me sort them properly.', 'language');
  if (items.length) qs.push({ id: 'Q' + (qs.length + 1), text: 'Should this follow-up go out from me or from you?', src: [], kind: 'sender' });

  const ctx = { people, toKeys: email.to, ccKeys: email.cc, day: email.day, opener: email.opener, topic: email.topic, client: email.client, me, us, lead, subject: pre.meta.subject };
  const r = {
    clauses, items, qs, people, ctx,
    client: email.client, topic: email.topic,
    dropped: clauses.filter((c) => !c.maps.length),
    skipped: pre.skipped, formats: pre.meta.formats,
  };
  r.email = buildEmail(r);
  return r;
}

const capF = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

// 6. email: commits only to what we owe; decisions are "we'll come back to you".
// Exported so the app can rebuild it after tracker rows are edited.
// Five tones over the same facts. Tones change wording and how much context goes with each item,
// never which items appear: every live item lands in every tone (tested).
export const TONES = [
  ['concise', 'Concise', 'Short and to the point'],
  ['standard', 'Standard', 'Plain and warm'],
  ['detailed', 'Detailed', 'Owner, date and status on every item'],
  ['formal', 'Formal', 'No contractions, formal sign-off'],
  ['friendly', 'Friendly', 'Relaxed and upbeat'],
];
const TONE = {
  standard: { hi: 'Hi', agreed: 'What we agreed:', us: 'From us:', them: 'From your side:', later: 'We’ll come back to you on:', dropped: 'Noted:', next: 'Next check-in', bye: 'Best,' },
  concise: { hi: 'Hi', agreed: 'Agreed:', us: 'Us:', them: 'You:', later: 'Open on our side:', dropped: 'Dropped:', next: 'Next', bye: 'Thanks,' },
  detailed: { hi: 'Hi', agreed: 'What we agreed:', us: 'From us:', them: 'From your side:', later: 'We’ll come back to you on:', dropped: 'Noted:', next: 'Next check-in', bye: 'Best,' },
  formal: { hi: 'Dear', agreed: 'Agreed points:', us: 'Our actions:', them: 'Actions on your side:', later: 'Items we will revert on:', dropped: 'Noted:', next: 'Next meeting', bye: 'Kind regards,' },
  friendly: { hi: 'Hi', agreed: 'What we landed on:', us: 'On our end:', them: 'On your end:', later: 'Still working out:', dropped: 'Off the list:', next: 'Next catch-up', bye: 'Cheers,' },
};
// Formal tone: every contraction is written out, whichever apostrophe the notes used.
const NOT = { don: 'do not', doesn: 'does not', didn: 'did not', can: 'cannot', won: 'will not', isn: 'is not', aren: 'are not', wasn: 'was not', weren: 'were not', haven: 'have not', hasn: 'has not', couldn: 'could not', shouldn: 'should not', wouldn: 'would not' };
const WILL = { ll: 'will', re: 'are', ve: 'have', m: 'am', d: 'would' };
const keepCase = (from, to) => (from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to);
const FORMAL = [
  [/\b(don|doesn|didn|can|won|isn|aren|wasn|weren|haven|hasn|couldn|shouldn|wouldn)[’']t\b/gi, (m, w) => keepCase(w, NOT[w.toLowerCase()])],
  [/\b(I|we|you|they|he|she|it|that|there|who|what)[’'](ll|re|ve|m|d)\b/gi, (m, w, c) => `${w === 'i' ? 'I' : w} ${WILL[c.toLowerCase()]}`],
  [/\blet[’']s\b/gi, (m) => keepCase(m, 'let us')],
  [/\b(it|that|there|here|who|what|he|she)[’']s\b/gi, (m, w) => `${w} is`],
  [/Getting these early lets us lock the\b/g, 'Receiving these early will allow us to finalise the'],
  [/\bCould you confirm\b/g, 'Could you please confirm'], [/\bcould you confirm\b/g, 'could you please confirm'],
];
const formalize = (line) => FORMAL.reduce((t, [a, b]) => t.replace(a, b), line).replace(/\bGlad the (.+?) landed well\./, 'We were pleased that the $1 was well received.');

export function buildEmail(r, items = r.items, opts = {}) {
  const { people, toKeys, ccKeys, day, opener, topic: tp, client, me, us, lead, subject: subj } = r.ctx;
  const tone = TONE[opts.tone] ? opts.tone : 'standard';
  const T = TONE[tone];
  const short = tone === 'concise', detail = tone === 'detailed';
  const cap = capF;
  const nm = (k) => (k === '#lead' ? lead : k === '#us' ? us : k === '#unclear' ? 'Unclear' : people[k] ? people[k].name : k);
  const live = items.filter((i) => i.status !== 'Done' || i.type === 'Agreed');
  const meet = live.find((i) => i.type === 'Meeting');
  const decisions = live.filter((i) => i.type === 'Decision');
  const theyOwe = live.filter((i) => i.type === 'They owe');
  const weOwe = live.filter((i) => i.type === 'We owe');
  const gates = live.filter((i) => i.type === 'Gate');
  const agreed = live.filter((i) => i.type === 'Agreed');
  const dropped = live.filter((i) => i.dropped);
  const toN = toKeys.filter((k) => !ccKeys.includes(k) && people[k]);
  const nameRole = (k) => (people[k].full || people[k].name) + (people[k].role ? ' (' + people[k].role + ')' : '') + (people[k].email ? ' <' + people[k].email + '>' : '');
  const addr = (k) => ({ name: people[k].full || people[k].name, email: people[k].email || '' });
  const greet = toN.map((k) => people[k].name);
  const out = [];
  const topic = tp || 'project';
  const lower = (s) => String(s || '').charAt(0).toLowerCase() + String(s || '').slice(1);
  const whatOf = (i) => i.what || lower(i.title).replace(/^(send|share|deliver|prepare|draft|write|get|put together|build|create|revise|update)\s+/i, '');
  const meta = (i) => (detail ? ['Owner: ' + (i.owner || 'not named'), 'Due: ' + (i.due || 'not given'), 'Status: ' + (i.status || 'Open')].join(' · ') : '');
  const push = (line, i) => { out.push(line); if (detail && i) out.push('  ' + meta(i)); };
  const names = greet.length > 1 ? greet.slice(0, -1).join(', ') + ' and ' + greet[greet.length - 1] : greet[0] || (tone === 'formal' ? 'all' : 'there');
  out.push(T.hi + ' ' + names + ',', '');
  if (short) out.push('Quick recap of the ' + topic + (day ? ' from ' + day : '') + '.', '');
  else if (tone === 'formal') out.push('Thank you for your time' + (day ? ' on ' + day : '') + '. ' + (opener ? opener + ' ' : '') + 'Please find below a summary of the ' + topic + ' and the agreed responsibilities.', '');
  else if (tone === 'friendly') out.push('Great talking with you' + (day ? ' on ' + day : '') + '! ' + (opener ? opener + ' ' : '') + 'Here’s a quick rundown of the ' + topic + ' and who’s on what.', '');
  else out.push('Thanks for the time' + (day ? ' on ' + day : '') + '. ' + (opener ? opener + ' ' : '') + 'Here’s a recap of the ' + topic + ' and who owns what, so nothing slips.', '');
  if (detail) {
    const who = Object.keys(people).filter((k) => people[k] && !people[k].us && (toKeys.includes(k) || ccKeys.includes(k))).map((k) => nameRole(k).replace(/\s*<[^>]*>/, ''));
    out.push('Call: ' + (day || 'date not given') + ' · ' + [...who, (lead || 'our founder') + ' (' + (us || 'our team') + ')'].join(', '), '');
  }
  if (agreed.length) { out.push(T.agreed); agreed.forEach((a) => out.push('- ' + cap(a.what || a.title.replace(/^Agreed:\s*/, '')) + '.')); out.push(''); }
  if (weOwe.length) { out.push(T.us); weOwe.forEach((w) => { const dep = w.blockedBy && items.find((i) => i.id === w.blockedBy && i.status !== 'Done'); const when = w.edited && w.due && !/^before next|^not given/i.test(w.due) ? ' by ' + w.due : ''; const wt = whatOf(w); push('- ' + cap(wt) + ': we’ll send ' + (/[^s]s$|\b(?:docs|notes|numbers|details|materials)$/i.test(wt) ? 'them' : 'it') + when + (dep ? ' once we have ' + (dep.what || 'your input').replace(/\btheir\b/i, 'the') : '') + '.', w); }); out.push(''); }
  if (theyOwe.length || gates.length) {
    out.push(T.them);
    theyOwe.forEach((x) => {
      const dep = weOwe.find((w) => w.blockedBy === x.id);
      const dated = (x.dates && x.dates.length) || (x.edited && x.due && !/^not given$/i.test(x.due));
      push('- ' + (x.owner === 'Unclear' ? 'Could you confirm who will' : x.owner + ':') + ' ' + lower(x.title).replace(/\btheir\b/i, 'your') + (dated ? ', ' + x.due + (x.unsure ? ' (could you confirm?)' : '') : '') + (x.owner === 'Unclear' ? '?' : dated ? '.' : '. Could you confirm a date?') + (dep && !short ? ' Getting these early lets us lock the ' + whatOf(dep).toLowerCase() + '.' : ''), x);
    });
    gates.forEach((g) => push('- ' + cap(g.dept || 'review') + ': we’ll make sure ' + (g.dept || 'it') + ' has reviewed things before ' + (g.before || 'go-live') + '.' + (g.unknown ? ' ' + (g.raiser ? nm(g.raiser) + ', who' : 'Who') + ' should we work with on that review?' : ''), g));
    out.push('');
  }
  if (decisions.length) { out.push(T.later); decisions.forEach((d) => push('- ' + cap(whatOf(d)) + ': ' + (short ? (d.price ? 'approach and cost to follow.' : d.scope ? 'new request, checking fit.' : 'to follow.') : d.price ? 'we’re looking at approach and cost and will follow up separately.' : d.scope ? 'noted as a new request; we’ll confirm whether it fits the current ' + (tp ? 'pilot' : 'scope') + ' and what it changes.' : 'we’ll follow up.'), d)); out.push(''); }
  if (dropped.length) { out.push(T.dropped); dropped.forEach((d) => out.push('- ' + cap(d.what) + (short ? '.' : ' is no longer needed, so we’ll leave it out.'))); out.push(''); }
  if (meet) {
    const n = meet.dates ? meet.dates.length : 0;
    const when = meet.edited ? meet.due : n ? meet.dates.map((d) => d.label).join(' or ') : 'to be set';
    const said = (r.clauses || []).filter((c) => meet.src.includes(c.id)).map((c) => c.text).join(' ');
    const tm = !meet.edited && said.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
    out.push(T.next + ': ' + when + (tm && !/\d\s*(am|pm)/i.test(when) ? ' at ' + tm[1].replace(/\s+/g, '').toLowerCase() : '') + '.' + (meet.confirmer ? ' ' + nm(meet.confirmer) + ', could you confirm ' + (n > 1 ? 'which works' : n ? 'that works' : 'a time') + '?' : '')); out.push('');
  }
  if (detail) {
    const dated = live.filter((i) => i.dates && i.dates.length && i.type !== 'Meeting');
    if (dated.length) { out.push('Dates at a glance:'); dated.forEach((i) => out.push('- ' + i.dates.map((d) => d.label).join(' or ') + ': ' + i.title + ' (' + (i.owner || 'not named') + ')')); out.push(''); }
    out.push('If anything here doesn’t match your notes, reply and we’ll correct it.', '');
  }
  if (tone === 'friendly') out.push('Shout if I missed anything.', '');
  out.push(T.bye, me || '[your name]');
  if (tone === 'formal' && us) out.push(us);
  const subject = subj ? 'Re: ' + subj : (client ? client + ' ' : '') + (tp ? tp + ': ' : '') + (tone === 'formal' ? 'summary and next steps' : 'recap and next steps');
  let lines = out;
  if (tone === 'formal') lines = out.map(formalize);
  return { to: toN.map(nameRole), cc: ccKeys.filter((k) => people[k]).map(nameRole), toAddr: toN.map(addr), ccAddr: ccKeys.filter((k) => people[k]).map(addr), subject: cap(subject), body: lines.join('\n'), tone };
}

// Apply hand edits from the tracker (title, owner, due, type, status) without re-reading the notes.
export function applyEdits(items, edits = {}, statuses = {}) {
  const us = /^(we|us|our team)$/i;
  return items.map((i) => {
    const key = `${i.type}|${i.title}`;
    const e = edits[key];
    const st = statuses[key];
    if (!e && !st) return { ...i, key };
    const n = { ...i, ...(e || {}), edited: !!e, key };
    if (st) n.status = st;
    if (e && e.title && e.title !== i.title) n.what = (e.title.charAt(0).toLowerCase() + e.title.slice(1)).replace(/^(send|share|deliver|prepare|draft|write|get|put together|build|create|revise|update)\s+/i, '').replace(/^(the|a|an)\s+/i, '');
    if (e && e.due && e.due !== i.due) n.dates = [];
    if (e && e.type === 'We owe' && us.test(n.owner)) n.owner = i.owner;
    return n;
  });
}
export default parseNotes;
