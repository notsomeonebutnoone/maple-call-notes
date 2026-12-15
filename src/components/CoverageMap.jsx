import React from 'react';
import { ScanLine } from 'lucide-react';
import { Card, Eyebrow } from './ui.jsx';

export const KINDS = [
  ['context', 'Context for the email'],
  ['owe', 'We owe'],
  ['owe-them', 'They owe'],
  ['decision', 'Founder decision'],
  ['gate', 'Gate or risk'],
  ['meet', 'Meeting'],
  ['rule', 'Standing rule'],
  ['unplaced', 'Couldn’t place, flagged'],
];
const label = Object.fromEntries(KINDS);

export default function CoverageMap({ result, hovered, onHover, onPick }) {
  const n = result.clauses.length;
  const captured = n - result.dropped.length;
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Eyebrow icon={ScanLine} tone="text-teal-400">Coverage check</Eyebrow>
        <span className="text-[9px] uppercase tracking-[0.2em] text-white/35">every line → an output</span>
      </div>
      <div className="flex items-baseline gap-3">
        <strong className="text-5xl font-black tracking-tight">{captured}<span className="text-white/30">/{n}</span></strong>
        <span className="text-xs uppercase tracking-[0.2em] text-white/45">lines captured</span>
      </div>
      {n === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-white/15 p-6 text-sm text-white/45">Paste notes on the left and each line shows up here with where it went.</p>
      ) : (
        <div className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
          {result.clauses.map((c, i) => (
            <button
              type="button"
              key={c.id}
              title={c.text}
              onMouseEnter={() => onHover([c.id])}
              onMouseLeave={() => onHover([])}
              onFocus={() => onHover([c.id])}
              onBlur={() => onHover([])}
              onClick={() => onPick(c.id)}
              className={`fade-up k-${c.kind || 'unplaced'} rounded-xl border-2 p-3 text-left text-xs leading-snug ${hovered.includes(c.id) ? 'border-white -translate-y-0.5' : 'border-transparent'}`}
              style={{ animationDelay: `${i * 35}ms` }}
            >
              <b className="mb-1 block text-[9px] uppercase tracking-[0.18em] opacity-75">{c.id} · {label[c.kind || 'unplaced']}</b>
              <span className="line-clamp-3 block">{c.text}</span>
              <span className="mt-2 block text-[10px] font-bold opacity-80">→ {c.maps.join(', ') || 'nothing'}</span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-5 flex h-2 overflow-hidden rounded-full">{KINDS.map(([k]) => <span key={k} className={`k-${k} flex-1`} />)}</div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-white/45">
        {KINDS.map(([k, l]) => <span key={k} className="flex items-center gap-1.5"><i className={`k-${k} inline-block h-2.5 w-2.5 rounded-sm`} />{l}</span>)}
      </div>
    </Card>
  );
}
