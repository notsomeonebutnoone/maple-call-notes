import React from 'react';
import { RotateCcw, Eraser } from 'lucide-react';
import { Panel, Section, Button } from './ui.jsx';

const fields = [
  ['lead', 'Founder on the call'],
  ['alias', 'Their initial in notes'],
  ['org', 'Our team'],
  ['me', 'Email signed by'],
  ['callDate', 'Call date', 'date'],
  ['client', 'Client', 'text', 'Read from notes'],
];
const input = 'h-10 w-full rounded-lg bg-bg px-3 text-base text-ink placeholder:text-faint outline-none ring-1 ring-line focus:ring-line-strong sm:text-sm';

export default function NotesPanel({ call, onNotes, onSetting, onExample, onClear }) {
  const lines = call.notes.split('\n').length;
  return (
    <Section
      id="notes"
      title="Raw notes"
      meta="Paste them as they were taken. Shorthand, typos and ?? are fine."
      actions={<>
        <Button icon={RotateCcw} variant="ghost" onClick={onExample}>Load example</Button>
        <Button icon={Eraser} variant="ghost" onClick={onClear} disabled={!call.notes}>Clear</Button>
      </>}
    >
      <Panel className="p-1">
        <label htmlFor="notes-input" className="sr-only">Raw call notes</label>
        <textarea
          id="notes-input"
          value={call.notes}
          onChange={(e) => onNotes(e.target.value)}
          spellCheck={false}
          placeholder="call w/ Dana (COO) + Raj (IT), lakeshore cu, tues. raj needs to send API docs fri…"
          className="min-h-72 w-full resize-y rounded-lg bg-transparent p-4 font-mono text-[13px] leading-[1.7] text-ink placeholder:text-faint outline-none"
        />
        <div className="num flex justify-between border-t border-line px-4 py-2 text-xs text-faint">
          <span>{call.notes.length.toLocaleString()} characters · {lines} {lines === 1 ? 'line' : 'lines'}</span>
          <span>Saved in this browser</span>
        </div>
      </Panel>
      <details className="group mt-3" open>
        <summary className="flex h-8 cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-soft hover:text-ink">
          <span className="inline-block transition-transform group-open:rotate-90" aria-hidden="true">›</span> Call details
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-3">
          {fields.map(([key, label, type, ph]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-xs text-muted">{label}</span>
              <input id={`set-${key}`} type={type || 'text'} value={call.settings[key] || ''} placeholder={ph} onChange={(e) => onSetting(key, e.target.value)} className={input} />
            </label>
          ))}
        </div>
      </details>
    </Section>
  );
}
