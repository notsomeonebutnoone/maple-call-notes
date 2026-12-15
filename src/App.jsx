import React, { useEffect, useMemo, useState } from 'react';
import { ScanLine, ListChecks, Scale, MessageCircleQuestion, Download, Cpu } from 'lucide-react';
import TopBar from './components/TopBar.jsx';
import CallSwitcher from './components/CallSwitcher.jsx';
import NotesPanel from './components/NotesPanel.jsx';
import CoverageMap from './components/CoverageMap.jsx';
import Tracker from './components/Tracker.jsx';
import EmailDraft from './components/EmailDraft.jsx';
import Questions from './components/Questions.jsx';
import { StatCard, Button, CopyButton, Card } from './components/ui.jsx';
import { parseNotes } from './lib/parseNotes.js';
import { loadState, saveState, newCall } from './lib/storage.js';
import { exampleCall } from './lib/example.js';
import { recapMarkdown, download, slug } from './lib/exporters.js';

const run = (call) => parseNotes(call.notes, { ...call.settings });

export default function App() {
  const [state, setState] = useState(loadState);
  const [hovered, setHovered] = useState([]);
  useEffect(() => saveState(state), [state]);

  const call = state.calls.find((c) => c.id === state.activeId) || state.calls[0];
  const result = useMemo(() => run(call), [call]);
  const titles = useMemo(() => Object.fromEntries(state.calls.map((c) => {
    const r = c.id === call.id ? result : run(c);
    return [c.id, `${r.client || 'Untitled call'}${c.settings.callDate ? ` · ${c.settings.callDate.slice(5)}` : ''}`];
  })), [state.calls, call.id, result]);

  const update = (patch) => setState((s) => ({ ...s, calls: s.calls.map((c) => (c.id === s.activeId ? { ...c, ...patch, updatedAt: Date.now() } : c)) }));
  const setNotes = (notes) => update({ notes, emailOverride: null });
  const setSetting = (k, v) => update({ settings: { ...call.settings, [k]: v }, emailOverride: null });
  const setStatus = (item, value) => update({ statuses: { ...call.statuses, [`${item.type}|${item.title}`]: value } });
  const loadExample = () => update({ ...exampleCall(), id: call.id });
  const addCall = () => setState((s) => { const c = newCall(call.settings); return { calls: [...s.calls, c], activeId: c.id }; });
  const removeCall = (id) => setState((s) => { const calls = s.calls.filter((c) => c.id !== id); return { calls, activeId: calls[0].id }; });
  const pick = (id) => { setHovered([id]); document.getElementById('tracker')?.scrollIntoView({ block: 'start' }); };

  const body = call.emailOverride ?? result.email.body;
  const n = result.clauses.length;
  const captured = n - result.dropped.length;
  const count = (t) => result.items.filter((i) => i.type === t).length;
  const lead = call.settings.lead;

  return (
    <div className="min-h-screen bg-[#050505] text-white" id="top">
      <TopBar />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-black uppercase tracking-[0.3em] sm:text-4xl">Call notes</h1>
          <div className="mx-auto my-5 h-px w-24 bg-[#FFB800]" />
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-white/50">
            Paste raw notes from a client call. Every line becomes a tracked item, a line in the follow-up or a question for the founder, and the coverage check proves nothing was dropped.
          </p>
        </header>

        <CallSwitcher calls={state.calls} activeId={call.id} titles={titles} onSelect={(id) => setState((s) => ({ ...s, activeId: id }))} onNew={addCall} onDelete={removeCall} />

        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={ScanLine} label="Lines captured" value={`${captured} / ${n}`} detail={result.dropped.length ? `${result.dropped.length} line(s) not captured` : n ? 'Nothing dropped' : 'Waiting for notes'} progress={n ? (captured / n) * 100 : 0} />
          <StatCard icon={ListChecks} label="Tracked items" value={result.items.length} detail={`${count('We owe')} we owe · ${count('They owe')} they owe`} />
          <StatCard icon={Scale} label={`Decisions for ${lead || 'founder'}`} value={count('Decision')} detail="Scope changes, new asks and pricing" />
          <StatCard icon={MessageCircleQuestion} label="Questions to ask" value={result.qs.length} detail="Before anything goes out" />
        </section>

        <section className="mb-12 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <NotesPanel call={call} onNotes={setNotes} onSetting={setSetting} onExample={loadExample} onClear={() => setNotes('')} />
          <CoverageMap result={result} hovered={hovered} onHover={setHovered} onPick={pick} />
        </section>

        <Tracker result={result} statuses={call.statuses} onStatus={setStatus} hovered={hovered} onHover={setHovered} />

        <section className="mb-12 mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <EmailDraft result={result} body={body} edited={call.emailOverride != null} onEdit={(v) => update({ emailOverride: v })} onReset={() => update({ emailOverride: null })} />
          <Questions result={result} lead={lead} onHover={setHovered} />
        </section>

        <Card className="p-6 sm:p-8">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div>
              <span className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-teal-400"><Cpu size={14} /> How it decides</span>
              <p className="text-sm leading-relaxed text-white/60">
                Notes are split into lines at full stops, new lines and “but”. Each line is matched against rules: who owns it, what we owe, what they owe, new asks and pricing, gates such as compliance, meetings, cc rules and the mood of the call. Dates are worked out from the call date, so “fri” after a Tuesday call becomes that Friday. Cross-checks then look for our deliverables that depend on theirs, their deliverables that may land after the next meeting, owners nobody named and hedged lines (“i think”, “maybe”, “??”). A line that matches no rule is never dropped: it becomes a Review row and a question.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-white/60">No AI and no server: it runs in the browser, gives the same result every time, and client notes never leave the page.</p>
            </div>
            <div className="flex flex-col justify-end gap-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Take it with you</span>
              <div className="flex flex-wrap gap-2">
                <CopyButton getText={() => recapMarkdown(result, call.statuses, body, lead)} label="Copy full recap" />
                <Button icon={Download} primary onClick={() => download(`maple-${slug(result.client)}-recap.md`, recapMarkdown(result, call.statuses, body, lead), 'text/markdown')}>Download recap</Button>
              </div>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
