import React, { useState } from 'react';
import { Download, ChevronDown } from 'lucide-react';
import { Panel, Section, Button, CopyButton, Ref } from './ui.jsx';
import { statusOf, trackerMarkdown, trackerCsv, download, slug } from '../lib/exporters.js';
import { STATUS_TONE } from '../lib/tones.js';

export const STATUSES = ['Open', 'Waiting', 'Needs decision', 'Needs owner', 'Blocked', 'Scheduled', 'Ongoing', 'Noted', 'Done'];
const FILTERS = ['All', 'Open', 'Waiting', 'Needs decision', 'Blocked', 'Done'];

export default function Tracker({ result, statuses, onStatus, hovered, onHover }) {
  const [filter, setFilter] = useState('All');
  const rows = result.items.filter((i) => filter === 'All' || statusOf(i, statuses) === filter);
  const count = (f) => (f === 'All' ? result.items.length : result.items.filter((i) => statusOf(i, statuses) === f).length);
  return (
    <Section
      id="tracker"
      title="Tracker"
      meta="Each item keeps the note lines it came from. Hover a row to see them."
      actions={<>
        <CopyButton getText={() => trackerMarkdown(result, statuses)} label="Copy table" variant="ghost" />
        <Button icon={Download} variant="ghost" onClick={() => download(`maple-${slug(result.client)}-tracker.csv`, trackerCsv(result, statuses), 'text/csv')}>CSV</Button>
      </>}
    >
      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`inline-flex h-8 items-center overflow-hidden rounded-full text-xs ring-1 ${filter === f ? 'bg-active text-ink ring-line-strong' : 'text-muted ring-line hover:text-ink'}`}
          >
            <span className="px-3">{f}</span>
            <span className="num h-full border-l border-line px-2.5 leading-8 text-faint">{count(f)}</span>
          </button>
        ))}
      </div>
      <Panel className="overflow-hidden">
        <div className="hidden grid-cols-[3rem_minmax(0,1fr)_9rem_10.5rem_9.5rem] gap-4 border-b border-line px-4 py-2.5 text-xs text-muted md:grid">
          <span>#</span><span>Item</span><span>Owner</span><span>Due</span><span>Status</span>
        </div>
        {rows.length === 0 ? (
          <p className="p-6 text-center text-[13px] text-muted">{result.items.length ? 'Nothing with this status.' : 'Paste notes to build the tracker.'}</p>
        ) : (
          <ul>
            {rows.map((i) => {
              const st = statusOf(i, statuses);
              const lit = i.src.some((s) => hovered.includes(s));
              const extra = [i.note, i.blockedBy && `waits on ${i.blockedBy}`, i.unsure && 'notes are unsure'].filter(Boolean);
              return (
                <li
                  key={i.id}
                  onMouseEnter={() => onHover(i.src)}
                  onMouseLeave={() => onHover([])}
                  className={`grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 gap-y-2 border-b border-line px-4 py-2.5 last:border-b-0 md:min-h-11 md:grid-cols-[3rem_minmax(0,1fr)_9rem_10.5rem_9.5rem] md:items-center md:gap-4 ${lit ? 'bg-raised' : 'hover:bg-raised'}`}
                >
                  <span className="num font-mono text-[11px] text-faint">{i.id}</span>
                  <div className="min-w-0">
                    <p className="text-[14px] text-ink">{i.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <span>{[i.type, ...extra].join(' · ')}</span>
                      <span className="flex gap-1">{i.src.map((s) => <Ref key={s} id={s} />)}</span>
                    </p>
                  </div>
                  <span className="col-start-2 text-[13px] text-soft md:col-start-auto"><span className="mr-1.5 text-muted md:hidden">Owner</span>{i.owner}</span>
                  <span className="num col-start-2 text-[13px] text-soft md:col-start-auto"><span className="mr-1.5 text-muted md:hidden">Due</span>{i.due}</span>
                  <label className="relative col-start-2 block md:col-start-auto">
                    <span className="sr-only">Status of {i.id}</span>
                    <select
                      value={st}
                      onChange={(e) => onStatus(i, e.target.value)}
                      className={`tone ${STATUS_TONE[st] || 't-grey'} h-7 w-full cursor-pointer appearance-none rounded-full pl-3 pr-7 text-xs font-medium outline-none`}
                    >
                      {STATUSES.map((s) => <option key={s} className="bg-panel text-ink">{s}</option>)}
                    </select>
                    <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 opacity-70" aria-hidden="true" />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <div className="num flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-muted">
          <span>{result.items.length} items</span>
          {['Needs decision', 'Waiting', 'Blocked'].map((s) => <span key={s}>{count(s)} {s.toLowerCase()}</span>)}
        </div>
      </Panel>
    </Section>
  );
}
