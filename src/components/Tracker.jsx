import React, { useEffect, useRef, useState } from 'react';
import { Download, ChevronDown, RotateCcw, CalendarPlus, FileSpreadsheet, ListChecks, Table2, Copy, Check, ArrowUpRight } from 'lucide-react';
import { Panel, Section, Button, CopyButton, Ref } from './ui.jsx';
import { statusOf, trackerMarkdown, trackerCsv, notionCsv, notionTodos, linearCsv, checkinIcs, download, copyText, slug } from '../lib/exporters.js';
import { STATUS_TONE } from '../lib/tones.js';
import { linearIssueUrl, githubIssueUrl } from '../lib/handoff.js';

const Out = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className="inline-flex h-6 items-center gap-0.5 rounded px-1.5 text-xs text-muted hover:bg-active hover:text-ink">{children}<ArrowUpRight size={11} aria-hidden="true" /></a>
);

export const STATUSES = ['Open', 'Waiting', 'Needs decision', 'Needs owner', 'Blocked', 'Scheduled', 'Ongoing', 'Noted', 'Agreed', 'Done'];
export const TYPES = ['We owe', 'They owe', 'Decision', 'Gate', 'Meeting', 'Comms rule', 'Agreed', 'Noted', 'Action', 'Review'];
const FILTERS = ['All', 'Open', 'Waiting', 'Needs decision', 'Blocked', 'Done'];

// Cells that read as plain text until you point at them: the table stays calm, and any cell can be fixed in place.
// The textarea grows with its text (a hidden copy sizes the grid cell), so long titles wrap instead of being cut off.
const cell = 'w-full min-w-0 rounded-md px-1.5 py-1 -mx-1.5 [overflow-wrap:anywhere]';
function Field({ value, onChange, label, className = '' }) {
  return (
    <span className={`grid w-full min-w-0 ${className}`}>
      <span aria-hidden="true" className={`${cell} invisible col-start-1 row-start-1 whitespace-pre-wrap`}>{value + ' '}</span>
      <textarea
        rows={1}
        value={value}
        aria-label={label}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
        className={`${cell} col-start-1 row-start-1 resize-none overflow-hidden bg-transparent text-inherit outline-none ring-1 ring-transparent hover:ring-line focus:bg-bg focus:ring-line-strong`}
      />
    </span>
  );
}

function ExportMenu({ result, items, statuses, client }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const name = `maple-${slug(result.client)}`;
  const ics = checkinIcs(result, items, { client });
  const shown = { ...result, items };
  const opts = [
    { icon: Table2, label: 'Tracker CSV', hint: 'Sheets, Excel', run: () => download(`${name}-tracker.csv`, trackerCsv(shown, statuses), 'text/csv') },
    { icon: FileSpreadsheet, label: 'Notion database CSV', hint: 'Import as a database', run: () => download(`${name}-notion.csv`, notionCsv(shown, items), 'text/csv') },
    { icon: ListChecks, label: copied ? 'Copied' : 'Notion to-dos', hint: 'Paste into any page', copy: true, run: async () => { if (await copyText(notionTodos(shown, items))) { setCopied(true); setTimeout(() => setCopied(false), 1600); } } },
    { icon: FileSpreadsheet, label: 'Linear CSV', hint: 'Settings, Import, CSV', run: () => download(`${name}-linear.csv`, linearCsv(shown, items), 'text/csv') },
    { icon: CalendarPlus, label: 'Next check-in (.ics)', hint: ics ? 'Google, Outlook, Apple' : 'No dated check-in yet', disabled: !ics, run: () => download(`${name}-check-in.ics`, ics, 'text/calendar') },
  ];
  return (
    <div className="relative" ref={ref}>
      <Button icon={Download} variant="ghost" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} disabled={!items.length}>
        Export <ChevronDown size={13} aria-hidden="true" className={`-ml-1 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </Button>
      {open && (
        <div role="menu" className="menu absolute right-0 top-10 z-20 w-64 overflow-hidden rounded-xl bg-raised p-1 shadow-[0_12px_32px_rgba(0,0,0,0.45)] ring-1 ring-line-strong">
          {opts.map((o) => { const Icon = o.copy && copied ? Check : o.icon; return (
            <button
              key={o.hint}
              type="button"
              role="menuitem"
              disabled={o.disabled}
              onClick={() => { o.run(); if (!o.copy) setOpen(false); }}
              className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-active disabled:pointer-events-none disabled:opacity-40"
            >
              <Icon size={15} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[13px] text-ink">{o.label}</span>
                <span className="block truncate text-xs text-muted">{o.hint}</span>
              </span>
              {o.copy && !copied && <Copy size={13} className="ml-auto shrink-0 text-faint" aria-hidden="true" />}
            </button>
          ); })}
        </div>
      )}
    </div>
  );
}

export default function Tracker({ result, items, statuses, onStatus, onEdit, onReset, hovered, onHover, client, repo }) {
  const [filter, setFilter] = useState('All');
  const rows = items.filter((i) => filter === 'All' || statusOf(i, statuses) === filter);
  const count = (f) => (f === 'All' ? items.length : items.filter((i) => statusOf(i, statuses) === f).length);
  const edits = items.filter((i) => i.edited).length;
  return (
    <Section
      id="tracker"
      title="Tracker"
      meta={edits ? `${edits} ${edits === 1 ? 'row' : 'rows'} edited by you. The email follows your edits.` : 'Click any title, owner or date to fix it. The email updates as you type.'}
      actions={<>
        <CopyButton getText={() => trackerMarkdown({ ...result, items }, statuses)} label="Copy table" variant="ghost" />
        <ExportMenu result={result} items={items} statuses={statuses} client={client} />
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
          <p className="p-6 text-center text-[13px] text-muted">{items.length ? 'Nothing with this status.' : 'Paste notes, a transcript or an email thread to build the tracker.'}</p>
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
                  className={`grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 gap-y-2 border-b border-line px-4 py-2 last:border-b-0 md:min-h-11 md:grid-cols-[3rem_minmax(0,1fr)_9rem_10.5rem_9.5rem] md:items-center md:gap-4 ${lit ? 'bg-raised' : 'hover:bg-raised'}`}
                >
                  <span className="num pt-1.5 font-mono text-[11px] text-faint md:pt-0">{i.id}</span>
                  <div className="min-w-0">
                    <Field value={i.title} onChange={(v) => onEdit(i, 'title', v)} label={`Title of ${i.id}`} className="text-base text-ink sm:text-[14px]" />
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <label className="relative inline-flex items-center">
                        <span className="sr-only">Type of {i.id}</span>
                        <select value={i.type} onChange={(e) => onEdit(i, 'type', e.target.value)} className="-ml-0.5 cursor-pointer appearance-none rounded bg-transparent py-0.5 pl-0.5 pr-4 text-xs text-muted outline-none hover:text-ink focus:text-ink">
                          {[...new Set([i.type, ...TYPES])].map((t) => <option key={t} className="bg-panel text-ink">{t}</option>)}
                        </select>
                        <ChevronDown size={11} className="pointer-events-none absolute right-0.5 opacity-60" aria-hidden="true" />
                      </label>
                      {extra.length > 0 && <span>· {extra.join(' · ')}</span>}
                      <span className="flex gap-1">{i.src.map((s) => <Ref key={s} id={s} />)}</span>
                      {!/Agreed|Noted/.test(i.type) && (
                        <span className="flex">
                          <Out href={linearIssueUrl(result, i, statuses)}>Linear</Out>
                          {githubIssueUrl(repo, result, i, statuses) && <Out href={githubIssueUrl(repo, result, i, statuses)}>GitHub</Out>}
                        </span>
                      )}
                      {i.edited && (
                        <button type="button" onClick={() => onReset(i)} className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-xs text-muted hover:bg-active hover:text-ink">
                          <RotateCcw size={11} aria-hidden="true" /> Undo edits
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="col-start-2 flex items-start text-[13px] text-soft md:col-start-auto md:items-center">
                    <span className="mr-1.5 w-10 shrink-0 pt-1 text-muted md:hidden">Owner</span>
                    <Field value={i.owner} onChange={(v) => onEdit(i, 'owner', v)} label={`Owner of ${i.id}`} className="text-base text-soft sm:text-[13px]" />
                  </div>
                  <div className="col-start-2 flex items-start text-[13px] text-soft md:col-start-auto md:items-center">
                    <span className="mr-1.5 w-10 shrink-0 pt-1 text-muted md:hidden">Due</span>
                    <Field value={i.due} onChange={(v) => onEdit(i, 'due', v)} label={`Due date of ${i.id}`} className="num text-base text-soft sm:text-[13px]" />
                  </div>
                  <label className="relative col-start-2 block md:col-start-auto">
                    <span className="sr-only">Status of {i.id}</span>
                    <select
                      value={st}
                      onChange={(e) => onStatus(i, e.target.value)}
                      className={`tone ${STATUS_TONE[st] || 't-grey'} h-7 w-full cursor-pointer appearance-none rounded-full pl-3 pr-7 text-xs font-medium outline-none`}
                    >
                      {[...new Set([st, ...STATUSES])].map((s) => <option key={s} className="bg-panel text-ink">{s}</option>)}
                    </select>
                    <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 opacity-70" aria-hidden="true" />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        <div className="num flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-muted">
          <span>{items.length} items</span>
          {['Needs decision', 'Waiting', 'Blocked'].map((s) => <span key={s}>{count(s)} {s.toLowerCase()}</span>)}
        </div>
      </Panel>
    </Section>
  );
}
