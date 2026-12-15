export function parseNotes(text, opt = {}) {
  const WD = {sun:0,sunday:0,mon:1,monday:1,tue:2,tues:2,tuesday:2,wed:3,weds:3,wednesday:3,thu:4,thur:4,thurs:4,thursday:4,fri:5,friday:5,sat:6,saturday:6};
  const WDN = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const WDL = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const MN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const STOP = new Set('The This That Then They Their There And But Also Next Call Meeting Went Over Said Need Needs Will Maybe Mentioned Asked Owe We Our Sync Notes Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December Mon Tue Tues Wed Thu Thurs Fri Sat Sun'.split(' '));
  const UNSURE = /\?|\bi think\b|\bmaybe\b|\bprobably\b|\bnot sure\b|\bunclear\b|\btbd\b|\bpossibly\b|\bi guess\b|didn'?t say|did not say/i;
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const clean = s => s.replace(/\s+/g, ' ').replace(/^[\s,;:+-]+|[\s,;:+?!.-]+$/g, '').trim();
  const fix = s => s.replace(/\babt\b/gi, 'about').replace(/\bw\/\s?/gi, 'with ').replace(/\bwk\b/gi, 'week').replace(/\bpls\b/gi, 'please');
  const words = re => new RegExp('\\b' + re.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');

  const lead = (opt.lead || 'Nelson').trim();
  const alias = (opt.alias || '').trim();
  const us = (opt.org || 'Us').trim();
  const me = (opt.me || '').trim();
  const leadRe = alias ? new RegExp('\\b(' + lead + ')\\b|\\b' + alias + '\\b', alias.length < 3 ? '' : 'i') : words(lead);
  const leadHit = t => (alias && alias.length < 3 ? new RegExp('\\b' + alias + '\\b').test(t) : false) || new RegExp('\\b' + lead + '\\b', 'i').test(t) || (alias.length >= 3 && words(alias).test(t));

  let cd = null;
  if (opt.callDate && /^\d{4}-\d{2}-\d{2}$/.test(opt.callDate)) { const [y, m, d] = opt.callDate.split('-').map(Number); cd = new Date(y, m - 1, d); }
  const fmt = d => WDN[d.getDay()] + ' ' + d.getDate() + ' ' + MN[d.getMonth()];
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

  // 1. clauses
  const clauses = [];
  const lines = text.replace(/\r/g, '').split(/\n+/);
  lines.forEach(line => {
    line = line.replace(/^\s*([-*•]|\d+[.)])\s+/, '');
    line.split(/(?<=[a-z0-9)\]?!"'])[.!;]+(?=\s|$)|\.\s+/i).forEach(s => {
      s = clean(s); if (!s) return;
      const parts = s.split(/\s+but\s+/i);
      parts.forEach((p, i) => { p = clean(p); if (p) clauses.push({ id: 'L' + (clauses.length + 1), text: p, inherit: i > 0, maps: [] }); });
    });
  });

  // 2. people
  const people = {};
  const addP = (n, role) => {
    if (!n || n.length < 2 || STOP.has(cap(n.toLowerCase())) || leadHit(n)) return;
    const k = n.toLowerCase(); if (!people[k]) people[k] = { name: cap(k), role: '', side: 'client' };
    if (role && !people[k].role) people[k].role = role;
  };
  const all = clauses.map(c => c.text).join('. ');
  for (const m of all.matchAll(/\b([A-Za-z][a-z]+)\s*\(([^)]{1,30})\)/g)) addP(m[1], m[2]);
  for (const m of all.matchAll(/\b([A-Za-z][a-z]+)'?s\s+(assistant|ea|pa|manager|boss|cto|ceo|coo|cfo)\s+is\s+([A-Za-z][a-z]+)/gi)) { addP(m[1]); addP(m[3], (m[2].length < 4 ? m[2].toUpperCase() : m[2].toLowerCase()) + ' to ' + cap(m[1].toLowerCase())); }
  const ORG = /^\s+(corp|inc|ltd|llc|co|cu|bank|labs|group|capital|ventures|partners|health|credit|financial|technologies|tech|systems|ai)\b/i;
  for (const m of all.matchAll(/(?:^|[^.]\s)([A-Z][a-z]{2,})\b/g)) { const after = all.slice(m.index + m[0].length), before = all.slice(Math.max(0, m.index - 4), m.index + m[0].length - m[1].length); if (!ORG.test(after) && !/\b(at|from|for)\s*$/i.test(before)) addP(m[1]); }
  const pnames = Object.keys(people);
  const findPeople = t => {
    const hits = [];
    pnames.forEach(k => { const m = new RegExp('\\b' + k + "\\b(?!'s assistant)", 'i').exec(t); if (m) hits.push({ k, i: m.index }); });
    if (leadHit(t)) { const m = (alias && alias.length < 3 ? new RegExp('\\b' + alias + '\\b') : new RegExp('\\b' + lead + '\\b', 'i')).exec(t) || new RegExp('\\b' + lead + '\\b', 'i').exec(t); if (m) hits.push({ k: '#lead', i: m.index }); }
    const w = /(^|[^a-z])(we|we'll|we're|us|our)\b/i.exec(t); if (w && !/\b(if|whether)\s+we\b/i.test(t.slice(Math.max(0, w.index - 9), w.index + 4))) hits.push({ k: '#us', i: w.index });
    return hits.sort((a, b) => a.i - b.i).map(h => h.k);
  };
  const nm = k => k === '#lead' ? lead : k === '#us' ? us : people[k] ? people[k].name : k;

  // 3. dates
  const parseDates = t => {
    const out = []; let mismatch = null;
    if (!cd) { const m = t.match(/\b(mon|monday|tues?|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b|\b\d{1,2}(st|nd|rd|th)\b|\bnext (wk|week)\b|\beod\b|\basap\b|\btomorrow\b/gi); if (m) m.forEach(x => out.push({ label: cap(x.toLowerCase()) })); return { out, mismatch }; }
    const re = /\b(?:(mon|monday|tues?|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b(?:\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b)?|(?:the\s+)?(\d{1,2})(st|nd|rd|th)\b|next\s+(wk|week)\b|(eod|eow|asap|tomorrow|today)\b|end of (?:the )?week\b)/gi;
    for (const m of t.matchAll(re)) {
      if (m[1]) {
        const wd = WD[m[1].toLowerCase()];
        if (m[2]) {
          const n = +m[2]; let d = new Date(cd.getFullYear(), cd.getMonth(), n); if (d < cd) d = new Date(cd.getFullYear(), cd.getMonth() + 1, n);
          if (d.getDay() !== wd) mismatch = 'Notes say ' + WDN[wd] + ' the ' + n + ', but the ' + n + ' is a ' + WDL[d.getDay()] + '.';
          out.push({ label: fmt(d), d });
        } else { let n = (wd - cd.getDay() + 7) % 7 || 7; const d = addDays(cd, n); out.push({ label: fmt(d), d }); }
      } else if (m[3]) { const n = +m[3]; let d = new Date(cd.getFullYear(), cd.getMonth(), n); if (d < cd) d = new Date(cd.getFullYear(), cd.getMonth() + 1, n); out.push({ label: fmt(d), d }); }
      else if (m[5]) { const mon = addDays(cd, ((8 - cd.getDay()) % 7) || 7); out.push({ label: 'week of ' + fmt(mon), d: mon, end: addDays(mon, 4) }); }
      else { const k = (m[6] || 'eow').toLowerCase(); const d = k === 'tomorrow' ? addDays(cd, 1) : k === 'eow' || /end/.test(m[0]) ? addDays(cd, (5 - cd.getDay() + 7) % 7) : cd; out.push({ label: k === 'asap' ? 'ASAP' : fmt(d), d }); }
    }
    return { out, mismatch };
  };
  const stripDate = s => clean(s.replace(/\s*\b(by|on|before|until)?\s*\b(tomorrow|today|eod|eow|asap|next (wk|week)|end of (the )?week|this week|(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun)(day|sday|nesday|rsday|urday)?\b.*)$/i, ''));
  const dueStr = ds => ds.map(x => x.label).join(' or ');

  // 4. walk clauses
  const items = [], qs = [], email = { opener: '', topic: '', to: [], cc: [], day: '', client: opt.client || '' };
  let lastSubj = null, lastDecision = null, header = null;
  const add = (c, it) => { it.id = 'T' + (items.length + 1); it.src = [c.id]; it.unsure = UNSURE.test(c.text); items.push(it); c.maps.push(it.id); return it; };
  const q = (c, text, kind) => { const id = 'Q' + (qs.length + 1); qs.push({ id, text, src: c ? [c.id] : [], kind }); if (c) c.maps.push(id); return id; };

  clauses.forEach((c, idx) => {
    const t = fix(c.text), tl = t.toLowerCase();
    let ps = findPeople(t);
    if (!ps.length && c.inherit && lastSubj) ps = [lastSubj];
    if (!ps.length && /^(she|he|they)\b/i.test(t) && lastSubj) ps = [lastSubj];
    const subj = ps[0] || null; if (subj && subj !== '#us') lastSubj = subj;
    const { out: ds, mismatch } = parseDates(t);
    let hit = false;

    // header line
    if (idx === 0 && /^(call|meeting|sync|catch[- ]?up|chat|intro|demo)\b|\bwith\b/i.test(t) && pnames.some(k => new RegExp('\\b' + k + '\\b', 'i').test(t))) {
      header = c; hit = true;
      pnames.forEach(k => { if (new RegExp('\\b' + k + '\\b', 'i').test(t)) email.to.push(k); });
      const dm = t.match(/\b(mon|monday|tues?|tuesday|wed|weds|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)\b/i); if (dm) email.day = WDL[WD[dm[1].toLowerCase()]];
      const am = t.match(/\b(?:at|from)\s+([A-Za-z][\w&.]*(?:\s+[A-Z][\w&.]*)*)/);
      if (!email.client && am) email.client = am[1].split(' ').map(w => w === w.toLowerCase() ? cap(w) : w).join(' ');
      if (!email.client) t.split(/,\s*/).slice(1).forEach(f => { f = clean(f); if (f && !findPeople(f).length && !parseDates(f).out.length && !/\b(mon|tue|tues|wed|thu|thurs|fri|sat|sun)\w*\b/i.test(f)) email.client = email.client || f.split(' ').map(w => w === w.toLowerCase() ? cap(w) : w).join(' '); });
      c.maps.push('Email: to'); c.kind = 'context';
      return;
    }
    // topic
    const tm = t.match(/^(?:we\s+)?(?:went over|discussed|covered|reviewed|walked (?:them )?through|talked (?:about|through)|demo(?:ed)?)\s+(?:the\s+)?(.+)$/i);
    if (tm) { email.topic = email.topic || clean(tm[1]); c.maps.push('Email: topic'); c.kind = 'context'; hit = true; }
    // sentiment
    const sm = t.match(/\b(happy|liked|loved|impressed|excited|pleased|keen|concerned|worried|frustrated|unhappy|annoyed|disappointed)\b(?:\s+(?:with|about|by|w)\b\s*(?:the\s+)?([a-z]+))?/i);
    if (sm) {
      const pos = /happy|liked|loved|impressed|excited|pleased|keen/i.test(sm[1]);
      if (pos) { if (!email.opener) email.opener = 'Glad the ' + (sm[2] || 'session') + ' landed well.'; c.maps.push('Email: opener'); }
      else q(c, nm(subj || '') + ' sounded ' + sm[1].toLowerCase() + ' (“' + c.text + '”). Do you want to address that before or on the next call?', 'risk');
      c.kind = c.kind || 'context'; hit = true;
    }
    // people facts
    if (/\b(assistant|ea|pa)\s+is\b/i.test(t)) { c.maps.push('People'); hit = true; c.kind = c.kind || 'context'; }
    // cc rule
    if (/\bcc\b|\bcopy (her|him|them) (in|on)\b|\bloop (her|him|them|\w+) in\b|\binclude (her|him|them|\w+) on\b/i.test(t)) {
      const order = ps.filter(k => k[0] !== '#'); const who = order[order.length - 1];
      if (who && !email.cc.includes(who)) email.cc.push(who);
      add(c, { title: 'Cc ' + nm(who || 'them') + ' on every email', type: 'Comms rule', owner: 'Everyone', due: 'Ongoing', status: 'Ongoing' });
      c.maps.push('Email: cc'); c.kind = 'rule'; hit = true;
    }
    // lead defers
    if (leadHit(t) && /\b(think|consider|look into|get back|circle back|decide|check|review|come back|mull)\b/i.test(t)) {
      if (lastDecision) { lastDecision.owner = lead; lastDecision.src.push(c.id); lastDecision.note = lead + ' said he’d think about it'; c.maps.push(lastDecision.id); }
      else add(c, { title: cap(clean(t.replace(leadRe, lead))), type: 'Decision', owner: lead, due: 'Before next check-in', status: 'Needs decision' });
      c.kind = 'decision'; hit = true;
    }
    // request / scope / pricing
    const rq = t.match(/\b(?:wants?|would like|asked (?:if|whether) (?:we|you) (?:can|could) (?:do|add|build|support|handle|take on)|asked (?:for|about)|requested|interested in|can we|could we)\s+(?:it to\s+|us to\s+)?(?:handle|support|do|add|include|build|cover|have)?\s*(.+?)(?:\s+(?:too|also|as well|next))?(?:\?+|\s+\+|,|$)/i);
    if (rq && !/\bwe (owe|need to|will)\b/i.test(tl)) {
      const what = clean(rq[1]).replace(/^(the|a|an)\s+/i, '');
      const scope = /\bscope\b|\btoo\b|\balso\b|\badditional\b|\bextra\b|\bnew\b|\bnext\b|\banother\b|\bphase\b/i.test(t) || (clauses[idx + 1] && /\bscope\b/i.test(clauses[idx + 1].text));
      const price = /\bcost|\bprice|\bpricing|\bquote|\bbudget|\bfee/i.test(t);
      const next = /\bnext\b|\bphase\b/i.test(t);
      const it = add(c, { title: cap(what) + (next ? ' (next phase)' : scope ? ' (new ask)' : '') + (price ? ': approach and cost' : scope ? ': scope and impact' : ''), type: 'Decision', owner: lead, due: 'Before next check-in', status: 'Needs decision', what, asker: subj && subj[0] !== '#' ? subj : null, scope, price, next });
      lastDecision = it; c.kind = 'decision'; hit = true;
    }
    // scope remark on its own ("wasnt in original scope")
    if (!rq && /\bscope\b/i.test(t) && lastDecision) { lastDecision.src.push(c.id); lastDecision.scope = true; lastDecision.scopeUnsure = UNSURE.test(t); c.maps.push(lastDecision.id); c.kind = 'decision'; hit = true; }
    // we owe
    const wo = t.match(/\b(?:we|we'll|we will|we need to|we have to|we should|we must|we owe|i'll|i will|i owe)\b\s*(?:owe\s+|need to\s+|will\s+|have to\s+|should\s+|must\s+)?(?:(them|you|him|her|\w+)\s+)?(.+)$/i);
    if (wo && !/\b(if|whether)\s+we\b/i.test(t) && /\b(we|i)('ll| will| owe| need to| have to| should| must)\b/i.test(t)) {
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
      const conf = t.match(/\b([a-z]+)\s+to\s+confirm\b/i);
      const who = conf && people[conf[1].toLowerCase()] ? conf[1].toLowerCase() : null;
      add(c, { title: 'Next check-in' + (ds.length ? ': ' + dueStr(ds) : ''), type: 'Meeting', owner: who ? nm(who) : us, due: who ? 'Confirm ASAP' : ds.length ? dueStr(ds) : 'Set date', dates: ds, status: who ? 'Waiting' : ds.length && !UNSURE.test(t) ? 'Scheduled' : 'Open', confirmer: who, meeting: true });
      c.kind = 'meet'; hit = true;
      if (mismatch) q(c, mismatch + ' Which date is right?', 'date');
    }
    // client owes
    const co = !isMeet && t.match(/\b([a-z]+)\s+(?:needs? to|will|is going to|promised to|said (?:s?he|they)'?d|to|'ll)\s+(send|share|confirm|provide|get|give|intro(?:duce)?|loop|set up|book|schedule|sign|forward|check|follow up)\b\s*(.*)$/i);
    if (co && people[co[1].toLowerCase()]) {
      const who = co[1].toLowerCase();
      let rest = stripDate(clean(co[3].split(/,\s*(?:said|by|maybe|probably)|\s+said\s+/i)[0]));
      add(c, { title: cap(co[2].toLowerCase() + (rest ? ' ' + rest : '')), type: 'They owe', owner: nm(who), ownerKey: who, due: ds.length ? dueStr(ds) : 'Not given', dates: ds, status: 'Waiting', what: rest });
      c.kind = 'owe-them'; hit = true;
      if (mismatch) q(c, mismatch + ' Which date did they mean?', 'date');
    }
    // gate / compliance
    const gm = t.match(/\b(compliance|legal|security|infosec|privacy|audit|risk|procurement)\b/i) || (/\bsign[- ]?off|\bapprov|\breal (\w+ )?data\b|\bproduction\b|\bpii\b/i.test(t) && ['approval']);
    if (gm && !c.kind) {
      const dept = gm[1] ? gm[1].toLowerCase() : 'approval';
      const bf = t.match(/\bbefore\s+(.+?)(?:,|$)/i);
      const unknown = /didn'?t say who|did not say who|not sure who|no name|unknown|tbd/i.test(t);
      const named = ps.filter(k => k[0] !== '#');
      const act = t.match(/\b(?:needs? to|has to|must|wants to|to)\s+(.+?)(?:\s+before\b|,|$)/i);
      add(c, { title: bf || !act ? cap(dept) + ' review' + (bf ? ' before ' + clean(bf[1]) : '') : cap(dept) + ': ' + clean(act[1]), type: 'Gate', owner: unknown ? 'Unknown' + (named[0] ? ', ask ' + nm(named[0]) : '') : named.length > 1 ? nm(named[1]) : cap(dept) + ' team', due: bf ? 'Before ' + clean(bf[1]) : 'Before go-live', status: 'Open', dept, before: bf ? clean(bf[1]) : '', unknown, raiser: named[0] || null });
      c.kind = 'gate'; hit = true;
    }
    if (!hit) { const it = add(c, { title: cap(clean(t)), type: 'Review', owner: us, due: 'Not given', status: 'Open' }); q(c, 'I couldn’t place this line: “' + c.text + '”. What should happen with it?', 'unplaced'); c.kind = 'unplaced'; }
  });

  // 5. cross-item judgment
  const meet = items.find(i => i.meeting);
  const decisions = items.filter(i => i.type === 'Decision');
  const theyOwe = items.filter(i => i.type === 'They owe');
  const weOwe = items.filter(i => i.type === 'We owe');
  const cn = email.client || 'the client';
  if (meet) decisions.forEach(d => d.due = 'Before ' + (meet.dates && meet.dates[0] ? meet.dates[0].label : 'next check-in'));
  if (meet) weOwe.forEach(w => { if (w.due === 'Before next check-in' && meet.dates && meet.dates[0]) w.due = 'Before ' + meet.dates[0].label; });

  decisions.forEach(d => {
    const c = clauses.find(x => x.id === d.src[0]);
    const who = d.asker ? nm(d.asker) : cn;
    if (d.price) q(c, 'Do we want to take on ' + d.what + (d.next ? ' as the next phase' : '') + ', and is there a price range I can share with ' + who + '?', 'scope');
    else if (d.scope) q(c, 'Is ' + d.what + ' covered by the current ' + (email.topic || 'scope') + ' and price, or is it a paid change?' + (d.scopeUnsure || d.unsure ? ' The notes aren’t sure it was in the original scope.' : ''), 'scope');
    else q(c, 'How do you want to answer ' + who + '’s ask about ' + d.what + '?', 'scope');
  });
  items.filter(i => i.type === 'Gate').forEach(g => {
    const c = clauses.find(x => x.id === g.src[0]);
    if (g.unknown) q(c, 'Do we know who runs ' + cn + '’s ' + g.dept + ' review, and what they need from us?', 'owner');
  });
  const depRe = /timeline|plan|estimate|proposal|quote|schedule|roadmap|sow/i, needRe = /docs|documentation|access|credentials|api|data|specs?|sandbox|requirements|logins?/i;
  weOwe.forEach(w => {
    const dep = theyOwe.find(x => needRe.test(x.title));
    if (depRe.test(w.title) && dep) {
      w.status = 'Blocked'; w.blockedBy = dep.id; w.dueNote = 'after ' + dep.id;
      const c = clauses.find(x => x.id === w.src[0]);
      q(c, 'Can the ' + w.what.toLowerCase() + ' go out before ' + dep.owner + '’s ' + (dep.what || 'input').replace(/\btheir\b/i, 'the') + ' arrive, with that dependency stated?', 'dep');
    }
  });
  if (meet && meet.dates && meet.dates.length) {
    const first = meet.dates.reduce((a, b) => a.d && b.d && b.d < a.d ? b : a);
    theyOwe.forEach(x => {
      const last = (x.dates || []).filter(d => d.d).map(d => d.end || d.d).sort((a, b) => b - a)[0];
      if (last && first.d && last >= first.d) {
        const c = clauses.find(y => y.id === x.src[0]);
        q(c, x.owner + '’s ' + (x.what || x.title).replace(/\btheir\b/i, 'the') + ' may arrive after the check-in on ' + first.label + '. Push the check-in, or hold it without them?', 'date');
      }
    });
  }
  if (leadHit(all) || opt.lead) qs.push({ id: 'Q' + (qs.length + 1), text: 'Should this follow-up go out from me or from you?', src: [], kind: 'sender' });

  // 6. email
  const toN = email.to.filter(k => !email.cc.includes(k));
  const nameRole = k => people[k].name + (people[k].role ? ' (' + people[k].role + ')' : '');
  const greet = toN.map(k => people[k].name);
  const lines2 = [];
  const topic = email.topic || 'project';
  lines2.push('Hi ' + (greet.length > 1 ? greet.slice(0, -1).join(', ') + ' and ' + greet[greet.length - 1] : greet[0] || 'there') + ',', '');
  lines2.push('Thanks for the time' + (email.day ? ' on ' + email.day : '') + '. ' + (email.opener ? email.opener + ' ' : '') + 'Here’s a recap of the ' + topic + ' and who owns what, so nothing slips.', '');
  if (weOwe.length) { lines2.push('From us:'); weOwe.forEach(w => { const dep = w.blockedBy && items.find(i => i.id === w.blockedBy); lines2.push('- ' + cap(w.what) + ': we’ll send it' + (dep ? ' once we have ' + (dep.what || 'your input').replace(/\btheir\b/i, 'the') : '') + '.'); }); lines2.push(''); }
  const yours = theyOwe.concat(items.filter(i => i.type === 'Gate'));
  if (yours.length) {
    lines2.push('From your side:');
    theyOwe.forEach(x => { const dep = weOwe.find(w => w.blockedBy === x.id); lines2.push('- ' + x.owner + ': ' + x.title.charAt(0).toLowerCase() + x.title.slice(1).replace(/\btheir\b/i, 'your') + (x.dates && x.dates.length ? ', ' + x.due + (x.unsure ? ' (could you confirm?)' : '') : '') + '.' + (dep ? ' Getting these early lets us lock the ' + dep.what.toLowerCase() + '.' : '')); });
    items.filter(i => i.type === 'Gate').forEach(g => lines2.push('- ' + cap(g.dept) + ': we’ll make sure ' + g.dept + ' has reviewed things before ' + (g.before || 'go-live') + '.' + (g.unknown ? ' ' + (g.raiser ? nm(g.raiser) + ', who' : 'Who') + ' should we work with on that review?' : '')));
    lines2.push('');
  }
  if (decisions.length) { lines2.push('We’ll come back to you on:'); decisions.forEach(d => lines2.push('- ' + cap(d.what) + ': ' + (d.price ? 'we’re looking at approach and cost and will follow up separately.' : d.scope ? 'noted as a new request; we’ll confirm whether it fits the current ' + (email.topic ? 'pilot' : 'scope') + ' and what it changes.' : 'we’ll follow up.'))); lines2.push(''); }
  if (meet) { lines2.push('Next check-in: ' + (meet.dates && meet.dates.length ? meet.dates.map(d => d.label).join(' or ') : 'to be set') + '.' + (meet.confirmer ? ' ' + nm(meet.confirmer) + ', could you confirm which works?' : '')); lines2.push(''); }
  lines2.push('Best,', me || '[your name]');
  const subject = (email.client ? email.client + ' ' : '') + (email.topic ? email.topic + ': ' : '') + 'recap and next steps';

  return {
    clauses, items, qs, people,
    email: { to: toN.map(nameRole), cc: email.cc.map(nameRole), subject: cap(subject), body: lines2.join('\n') },
    client: email.client, topic: email.topic,
    dropped: clauses.filter(c => !c.maps.length)
  };
}
export default parseNotes;
