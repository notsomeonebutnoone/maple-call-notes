import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Mail, Plus, Cpu, Trash2, X, Github, ShieldCheck, Keyboard } from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import NotesPanel from './components/NotesPanel.jsx';
import CoverageMap from './components/CoverageMap.jsx';
import Tracker from './components/Tracker.jsx';
import EmailDraft from './components/EmailDraft.jsx';
import Questions from './components/Questions.jsx';
import Connect, { shareLink } from './components/Connect.jsx';
import { Button, CopyButton, Toaster, toast } from './components/ui.jsx';
import { parseNotes, applyEdits, buildEmail, TONES } from './lib/parseNotes.js';
import { defaultRecipients, readIntake, decodeShare } from './lib/handoff.js';
import { loadState, saveState, newCall } from './lib/storage.js';
import { exampleCall, EXAMPLES } from './lib/example.js';
import { recapMarkdown, emailText, download, slug, copyText } from './lib/exporters.js';
import { KIND } from './lib/tones.js';

const INTRO_KEY = 'maple-call-notes:intro';
const PREFS_KEY = 'maple-call-notes:prefs';
const loadPrefs = () => { try { return { webhook: '', repo: '', ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return { webhook: '', repo: '' }; } };
const SHORTCUTS = [['/', 'Go to the notes'], ['e', 'Go to the email'], ['t', 'Next email tone'], ['c', 'Copy the email'], ['s', 'Copy a share link'], ['n', 'New call'], ['?', 'Show these shortcuts']];
const typing = (el) => el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
const REPO = 'https://github.com/notsomeonebutnoone/maple-call-notes';
const run = (call) => parseNotes(call.notes, { ...call.settings });
const prettyDate = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function App() {
  const [state, setState] = useState(loadState);
  const [hovered, setHovered] = useState([]);
  const [intro, setIntro] = useState(() => { try { return localStorage.getItem(INTRO_KEY) !== 'seen'; } catch { return true; } });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [prefs, setPrefs] = useState(loadPrefs);
  const [help, setHelp] = useState(false);
  useEffect(() => saveState(state), [state]);
  useEffect(() => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* memory only */ } }, [prefs]);
  // Notes or a shared call arriving by link: the bookmarklet, the phone share sheet or a teammate's share link.
  const intake = useCallback(async () => {
    const got = readIntake(window.location.href);
    if (!got) return;
    window.history.replaceState(null, '', window.location.pathname);
    let data;
    try { data = got.kind === 'share' ? await decodeShare(got.token) : { notes: got.notes }; } catch (e) { toast(e.message); return; }
    setState((s) => {
      // the same call opened twice is selected, not copied; a teammate's edits to it arrive as their own call
      const same = s.calls.find((c) => Object.keys(data).every((k) => JSON.stringify(c[k] ?? null) === JSON.stringify(data[k] ?? null)));
      if (same) return { ...s, activeId: same.id };
      const base = newCall((s.calls.find((c) => c.id === s.activeId) || s.calls[0]).settings);
      const c = { ...base, ...data, id: base.id, settings: { ...base.settings, ...(data.settings || {}) } };
      return { calls: [...s.calls, c], activeId: c.id };
    });
    setIntro(false);
    toast(got.kind === 'share' ? 'Opened a shared call. It’s saved in this browser as its own call.' : 'Notes received. They’re in a new call.');
  }, []);
  const took = useRef(false);
  useEffect(() => {
    if (!took.current) { took.current = true; intake(); }
    window.addEventListener('hashchange', intake);
    return () => window.removeEventListener('hashchange', intake);
  }, [intake]);
  const closeIntro = () => { setIntro(false); try { localStorage.setItem(INTRO_KEY, 'seen'); } catch { /* memory only */ } };

  const call = state.calls.find((c) => c.id === state.activeId) || state.calls[0];
  const result = useMemo(() => run(call), [call]);
  const titles = useMemo(() => Object.fromEntries(state.calls.map((c) => {
    const r = c.id === call.id ? result : run(c);
    return [c.id, `${r.client || 'Untitled call'}${c.settings.callDate ? ` · ${prettyDate(c.settings.callDate)}` : ''}`];
  })), [state.calls, call.id, result]);

  const update = (patch) => setState((s) => ({ ...s, calls: s.calls.map((c) => (c.id === s.activeId ? { ...c, ...patch, updatedAt: Date.now() } : c)) }));
  const setNotes = (notes) => update({ notes, emailOverride: null });
  const setSetting = (k, v) => update({ settings: { ...call.settings, [k]: v }, emailOverride: null });
  const keyOf = (item) => item.key || `${item.type}|${item.title}`;
  const setStatus = (item, value) => update({ statuses: { ...call.statuses, [keyOf(item)]: value } });
  const setEdit = (item, field, value) => {
    const k = keyOf(item), base = result.items.find((x) => `${x.type}|${x.title}` === k);
    const next = { ...((call.edits || {})[k] || {}), [field]: value };
    if (base) Object.keys(next).forEach((f) => { if (next[f] === base[f]) delete next[f]; });
    const edits = { ...(call.edits || {}) };
    if (Object.keys(next).length) edits[k] = next; else delete edits[k];
    update({ edits, emailOverride: null });
  };
  const resetEdit = (item) => { const edits = { ...(call.edits || {}) }; delete edits[keyOf(item)]; update({ edits, emailOverride: null }); };
  const loadExample = (which) => update({ ...exampleCall(which), id: call.id, tone: call.tone, recipients: null });
  const select = (id) => { setConfirmDelete(false); setState((s) => ({ ...s, activeId: id })); };
  const addCall = () => setState((s) => { const c = newCall(call.settings); return { calls: [...s.calls, c], activeId: c.id }; });
  const removeCall = (id) => { setConfirmDelete(false); setState((s) => { const calls = s.calls.filter((c) => c.id !== id); return { calls, activeId: s.activeId === id ? calls[0].id : s.activeId }; }); };
  const pick = (id) => { setHovered([id]); document.getElementById('tracker')?.scrollIntoView({ block: 'start' }); };

  // the tracker as you've corrected it; the email is rebuilt from it on every edit
  const items = useMemo(() => applyEdits(result.items, call.edits || {}, call.statuses || {}), [result, call.edits, call.statuses]);
  const tone = call.tone || 'standard';
  const shown = useMemo(() => ({ ...result, items, email: buildEmail(result, items, { tone }) }), [result, items, tone]);
  const body = call.emailOverride ?? shown.email.body;
  // To and Cc: the addresses found in the notes, until you type your own.
  const found = useMemo(() => defaultRecipients(shown.email), [shown.email]);
  const rec = call.recipients || {};
  const to = rec.to ?? found.to, cc = rec.cc ?? found.cc;
  const missing = found.missing.filter((name) => !`${to} ${cc}`.toLowerCase().includes(name.split(' ')[0].toLowerCase()));
  const setRecipients = (key, v) => update({ recipients: { ...rec, [key]: v === found[key] ? undefined : v } });
  const mail = { ...shown.email, to: to ? [to] : shown.email.to, cc: cc ? [cc] : shown.email.cc };
  const withMail = { ...shown, email: mail };
  const setTone = (t) => {
    if (t === tone) return;
    const prev = { tone, emailOverride: call.emailOverride };
    update({ tone: t, emailOverride: null });
    if (prev.emailOverride != null) toast('Tone changed, so your hand edits to the email were replaced.', { action: { label: 'Undo', run: () => update(prev) } });
  };
  const n = result.clauses.length;
  const captured = n - result.dropped.length;
  const count = (t) => items.filter((i) => i.type === t).length;
  const lead = call.settings.lead;
  const meter = result.clauses.map((c) => ({ id: c.id, ...(KIND[c.kind] || KIND.unplaced) }));
  const recap = () => recapMarkdown(withMail, call.statuses, body, lead);
  const empty = !call.notes.trim();
  const stats = [
    ['Lines captured', `${captured}/${n}`, result.dropped.length ? `${result.dropped.length} missed` : n ? 'Nothing dropped' : 'No notes yet'],
    ['Tracked items', items.length, `${count('We owe')} we owe · ${count('They owe')} they owe`],
    [`Decisions for ${lead || 'founder'}`, count('Decision'), 'New asks, scope and price'],
    ['Questions', result.qs.length, 'Before anything goes out'],
  ];

  // Single-key shortcuts, ignored while typing. The ref keeps the handler reading this render's values.
  const keys = useRef(null);
  keys.current = (e) => {
    if (e.key === 'Escape' && help) { setHelp(false); return; }
    if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || e.repeat) return;
    const go = (id) => document.getElementById(id)?.scrollIntoView({ block: 'start' });
    const k = e.key;
    if (k === '?') setHelp((h) => !h);
    else if (help) return;
    else if (k === '/') { e.preventDefault(); go('notes'); document.getElementById('notes-input')?.focus({ preventScroll: true }); }
    else if (k === 'e') go('email');
    else if (k === 't') { const i = TONES.findIndex((t) => t[0] === tone); const next = TONES[(i + 1) % TONES.length]; setTone(next[0]); toast(`Tone: ${next[1]}`); }
    else if (k === 'c') { if (empty) toast('Paste notes first.'); else copyText(emailText(withMail, body)).then((ok) => toast(ok ? 'Email copied.' : 'Couldn’t reach the clipboard. Use the Copy button.')); }
    else if (k === 's') { if (empty) toast('Paste notes first.'); else shareLink(call).then(copyText).then((ok) => toast(ok ? 'Share link copied.' : 'Couldn’t reach the clipboard. Use the button under Send and connect.')); }
    else if (k === 'n') { addCall(); toast('New call. Paste notes to start.'); }
  };
  useEffect(() => { const on = (e) => keys.current(e); window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on); }, []);

  return (
    <div className="flex min-h-screen bg-bg text-ink">
      <Sidebar
        calls={state.calls} activeId={call.id} titles={titles} onSelect={select} onNew={addCall} onDelete={removeCall}
        sections={[['notes', 'Notes'], ['coverage', 'Coverage', `${captured}/${n}`], ['tracker', 'Tracker', items.length], ['email', 'Follow-up email'], ['questions', 'Questions', result.qs.length], ['connect', 'Send and connect']]}
        meter={meter} captured={captured} total={n}
      />

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-line bg-bg px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-[13px]">
            <span className="hidden text-muted sm:inline lg:inline">Calls</span>
            <span className="hidden text-faint sm:inline">/</span>
            {confirmDelete ? (
              <span className="flex min-w-0 items-center gap-1 lg:hidden">
                <span className="truncate text-soft">Delete this call?</span>
                <button type="button" onClick={() => removeCall(call.id)} className="h-9 shrink-0 rounded-lg px-2 text-[13px] font-medium text-t-red hover:bg-active">Delete</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="h-9 shrink-0 rounded-lg px-2 text-[13px] text-soft hover:bg-active">Keep</button>
              </span>
            ) : (<>
            <label className="min-w-0 lg:hidden">
              <span className="sr-only">Choose a call</span>
              <select value={call.id} onChange={(e) => select(e.target.value)} className="h-9 max-w-full truncate rounded-lg bg-active px-2 text-base text-ink outline-none sm:text-[13px]">
                {state.calls.map((c) => <option key={c.id} value={c.id}>{titles[c.id]}</option>)}
              </select>
            </label>
            <button type="button" onClick={addCall} aria-label="New call" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-active hover:text-ink lg:hidden"><Plus size={16} aria-hidden="true" /></button>
            {state.calls.length > 1 && <button type="button" onClick={() => setConfirmDelete(true)} aria-label="Delete this call" className="-ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-active hover:text-t-red lg:hidden"><Trash2 size={15} aria-hidden="true" /></button>}
            </>)}
            <span className="hidden truncate text-ink lg:inline">{titles[call.id]}</span>
          </div>
          <div className={`items-center gap-2 ${confirmDelete ? 'hidden lg:flex' : 'flex'}`}>
            <span className="hidden sm:block"><Button icon={Download} variant="ghost" disabled={empty} onClick={() => download(`maple-${slug(result.client)}-recap.md`, recap(), 'text/markdown')}>Recap</Button></span>
            <CopyButton getText={() => emailText(withMail, body)} label="Copy email" variant="primary" disabled={empty} title={empty ? 'Paste notes first' : undefined} />
          </div>
        </header>

        <main className="mx-auto max-w-[1224px] px-4 pb-16 pt-8 sm:px-6">
          {intro && (
            <div className="mb-8 flex items-start gap-3 rounded-xl bg-panel p-4 sm:items-center sm:px-5" role="note">
              <div className="min-w-0 flex-1 text-[14px] leading-[1.55]">
                <p className="font-medium text-ink">Paste messy call notes. Get a tracker, a follow-up email and the questions to settle first.</p>
                <p className="mt-0.5 text-muted">Below is an example call. Edit it, try another example, or start a new call and paste your own. No AI and no server: everything stays in this browser.</p>
              </div>
              <button type="button" onClick={closeIntro} aria-label="Dismiss" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-active hover:text-ink"><X size={16} aria-hidden="true" /></button>
            </div>
          )}
          <div className="mb-8">
            <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.025em] sm:text-[32px]">
              {result.client || 'Untitled call'}
              <span className="text-muted">{result.topic ? `, ${result.topic}` : ''}</span>
            </h1>
            <p className="mt-2 max-w-[560px] text-[14px] text-muted">
              {prettyDate(call.settings.callDate) || 'No call date'}{shown.email.to.length ? ` · with ${shown.email.to.join(', ')}` : ''}{result.formats && result.formats.length ? ` · read as ${result.formats.join(' + ')}` : ''}
            </p>
          </div>

          <dl className="mb-10 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
            {stats.map(([label, value, detail]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="num mt-1 text-[24px] font-semibold leading-tight tracking-[-0.02em]">{value}</dd>
                <dd className="mt-0.5 truncate text-xs text-faint">{detail}</dd>
              </div>
            ))}
          </dl>

          <div className="mb-12 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <NotesPanel call={call} examples={EXAMPLES} onNotes={setNotes} onSetting={setSetting} onExample={loadExample} onClear={() => setNotes('')} />
            <CoverageMap result={result} hovered={hovered} onHover={setHovered} onPick={pick} />
          </div>

          <div className="mb-12">
            <Tracker result={result} items={items} statuses={call.statuses} onStatus={setStatus} onEdit={setEdit} onReset={resetEdit} hovered={hovered} onHover={setHovered} client={call.settings.client} repo={prefs.repo} />
          </div>

          <div className="mb-12 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <EmailDraft result={shown} body={body} empty={empty && call.emailOverride == null} edited={call.emailOverride != null} onEdit={(v) => update({ emailOverride: v })} onReset={() => update({ emailOverride: null })}
              tone={tone} onTone={setTone} to={to} cc={cc} missing={missing} onRecipients={setRecipients} />
            <Questions result={result} lead={lead} onHover={setHovered} />
          </div>

          <div className="mb-12">
            <Connect call={call} result={result} items={items} email={{ ...shown.email, to, cc }} body={body} prefs={prefs} onPrefs={(p) => setPrefs((x) => ({ ...x, ...p }))} empty={empty} />
          </div>

          <section className="grid gap-6 border-t border-line pt-8 md:grid-cols-[14rem_minmax(0,1fr)]">
            <h2 className="flex items-center gap-2 self-start text-[15px] font-semibold"><Cpu size={15} className="text-muted" aria-hidden="true" /> How it decides</h2>
            <div className="max-w-[680px] space-y-3 text-[14px] leading-[1.6] text-soft">
              <p>Paste anything from a call: shorthand notes, a Zoom, Otter, Teams or Google Meet transcript (VTT included), a Slack or WhatsApp export, meeting minutes with action tables, or a whole email thread. The structure is read first, so speaker names, “I’ll” and “can you” land with the right person, and timestamps, headers, signatures and quoted replies are set aside and listed, never silently lost.</p>
              <p>The words are then split into lines at full stops, new lines and “but”, and long unpunctuated lines are split where a new action starts. Each line runs through plain rules: who owns it, what we owe, what they owe, new asks and pricing, gates such as compliance, meetings, cc rules, things taken off the table and the mood of the call. Dates are worked out from the call date, so “fri” after a Tuesday call becomes that Friday.</p>
              <p>Cross-checks then look for our work that depends on theirs, their work that may land after the next meeting, owners nobody named, pronouns it won’t guess, and hedged lines (“i think”, “maybe”, “??”). A line no rule understands is never dropped: it becomes a Review row and a question.</p>
              <p>The email comes in five tones from the same facts: Concise, Standard, Detailed, Formal and Friendly. Changing the tone never adds a promise or drops an item. Send opens the draft in your own Gmail, Outlook or mail app with To, Cc, subject and body filled in, and you press Send there.</p>
              <p className="text-muted">No AI and no server. It runs in your browser, gives the same answer every time, and is tested against 194 cases of messy and hostile input. Text in a language other than English is kept line by line and flagged, not guessed at.</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <CopyButton getText={recap} label="Copy full recap" />
                <Button icon={Mail} variant="ghost" onClick={() => document.getElementById('email')?.scrollIntoView({ block: 'start' })}>Go to email</Button>
              </div>
            </div>
          </section>

          <footer className="mt-14 flex flex-col gap-3 border-t border-line pt-6 text-xs text-faint sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2"><ShieldCheck size={14} aria-hidden="true" className="lg:hidden" />Built by Chirag Venkatesh for the Maple Ventures Founder’s Apprentice challenge.</p>
            <span className="flex items-center gap-4">
              <button type="button" onClick={() => setHelp(true)} className="hidden items-center gap-1.5 text-muted hover:text-ink sm:inline-flex"><Keyboard size={14} aria-hidden="true" /> Shortcuts</button>
              <a href={REPO} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-muted hover:text-ink"><Github size={14} aria-hidden="true" /> Source on GitHub</a>
            </span>
          </footer>
        </main>
      </div>
      {help && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setHelp(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="keys-title" className="w-full max-w-[340px] rounded-xl bg-raised p-5 shadow-[0_24px_64px_rgba(0,0,0,0.6)] ring-1 ring-line-strong">
            <div className="mb-3 flex items-center justify-between">
              <h2 id="keys-title" className="text-[15px] font-semibold">Keyboard shortcuts</h2>
              <button type="button" autoFocus onClick={() => setHelp(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-active hover:text-ink"><X size={16} aria-hidden="true" /></button>
            </div>
            <dl className="space-y-1.5 text-[13px]">
              {SHORTCUTS.map(([k, what]) => (
                <div key={k} className="flex items-center justify-between gap-4">
                  <dt className="text-soft">{what}</dt>
                  <dd><kbd className="inline-grid h-6 min-w-6 place-items-center rounded-md bg-active px-1.5 font-mono text-xs text-ink ring-1 ring-line-strong">{k}</kbd></dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted">They work when you aren’t typing in a box.</p>
          </div>
        </div>
      )}
      <Toaster />
    </div>
  );
}
