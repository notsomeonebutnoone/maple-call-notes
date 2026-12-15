import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { Card, Button, CopyButton, SectionTitle } from './ui.jsx';
import { statusOf, trackerMarkdown, trackerCsv, download, slug } from '../lib/exporters.js';

export const STATUSES = ['Open', 'Waiting', 'Needs decision', 'Needs owner', 'Blocked', 'Scheduled', 'Ongoing', 'Noted', 'Done'];
const tone = {
  Open: 'border-white/15 text-white/80',
  Waiting: 'border-teal-400/40 text-teal-300',
  'Needs decision': 'border-amber-400/50 text-amber-300',
  Blocked: 'border-red-500/50 text-red-300',
  Scheduled: 'border-sky-400/40 text-sky-300',
  Ongoing: 'border-violet-400/40 text-violet-300',
  Done: 'border-white/10 text-white/35 line-through',
};
const FILTERS = ['All', 'Open', 'Waiting', 'Needs decision', 'Blocked'];

export default function Tracker({ result, statuses, onStatus, hovered, onHover }) {
  const [filter, setFilter] = useState('All');
  const rows = result.items.filter((i) => filter === 'All' || statusOf(i, statuses) === filter);
  return (
    <div className="mb-6">
      <SectionTitle
        id="tracker"
        title="Tracker"
        kicker={`${result.client ? `${result.client}${result.topic ? `, ${result.topic}` : ''}. ` : ''}Every item keeps the note lines it came from. Hover a row to light them up.`}
        right={<>
          <CopyButton getText={() => trackerMarkdown(result, statuses)} label="Copy table" />
          <Button icon={Download} onClick={() => download(`maple-${slug(result.client)}-tracker.csv`, trackerCsv(result, statuses), 'text/csv')}>CSV</Button>
        </>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const count = f === 'All' ? result.items.length : result.items.filter((i) => statusOf(i, statuses) === f).length;
          return (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`min-h-10 rounded-xl border px-3 text-[10px] font-bold uppercase tracking-[0.15em] ${filter === f ? 'border-amber-400/50 bg-amber-400/10 text-amber-300' : 'border-white/10 text-white/45 hover:text-white'}`}>
              {f} <span className="ml-1 opacity-60">{count}</span>
            </button>
          );
        })}
      </div>
      <Card className="overflow-hidden">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-white/45">{result.items.length ? 'Nothing with this status.' : 'Paste notes to build the tracker.'}</p>
        ) : (
          <ul className="divide-y divide-white/10">
            {rows.map((i) => {
              const st = statusOf(i, statuses);
              const lit = i.src.some((s) => hovered.includes(s));
              const extra = [i.note, i.blockedBy && `waits on ${i.blockedBy}`, i.unsure && 'notes are unsure'].filter(Boolean);
              return (
                <li
                  key={i.id}
                  onMouseEnter={() => onHover(i.src)}
                  onMouseLeave={() => onHover([])}
                  className={`grid gap-3 p-4 sm:grid-cols-[3rem_minmax(0,1fr)_9rem_11rem_10rem] sm:items-center sm:px-5 ${lit ? 'bg-amber-400/[0.06]' : ''}`}
                >
                  <span className="text-xs font-black text-white/35">{i.id}</span>
                  <div>
                    <b className="block text-sm font-bold text-white">{i.title}</b>
                    <span className="mt-1 block text-[11px] text-white/40">
                      {i.type}{extra.length ? ` · ${extra.join(' · ')}` : ''} · from {i.src.map((s) => <span key={s} className="ml-1 rounded border border-white/10 px-1 text-[10px] font-bold text-teal-300">{s}</span>)}
                    </span>
                  </div>
                  <span className="text-sm text-white/75"><span className="mr-2 text-[9px] uppercase tracking-[0.18em] text-white/30 sm:hidden">Owner</span>{i.owner}</span>
                  <span className="text-sm text-white/75"><span className="mr-2 text-[9px] uppercase tracking-[0.18em] text-white/30 sm:hidden">Due</span>{i.due}</span>
                  <select
                    aria-label={`Status of ${i.id}`}
                    value={st}
                    onChange={(e) => onStatus(i, e.target.value)}
                    className={`min-h-10 w-full rounded-xl border bg-black/40 px-2 text-xs font-bold outline-none ${tone[st] || tone.Open}`}
                  >
                    {STATUSES.map((s) => <option key={s} className="bg-[#121212] text-white no-underline">{s}</option>)}
                  </select>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
