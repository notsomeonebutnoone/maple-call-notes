import React from 'react';
import { Panel, Section, Meter } from './ui.jsx';
import { KINDS, KIND } from '../lib/tones.js';

export default function CoverageMap({ result, hovered, onHover, onPick }) {
  const n = result.clauses.length;
  const captured = n - result.dropped.length;
  const parts = result.clauses.map((c) => ({ id: c.id, ...(KIND[c.kind] || KIND.unplaced) }));
  const flagged = result.clauses.filter((c) => c.kind === 'unplaced').length;
  return (
    <Section
      id="coverage"
      title="Coverage"
      meta="Every line you pasted, and where it went."
    >
      <Panel className="overflow-hidden">
        <div className="px-4 pb-3 pt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="num text-[28px] font-semibold leading-none tracking-[-0.02em]">
              {captured}<span className="text-faint">/{n}</span>
              <span className="ml-2 text-[13px] font-normal tracking-normal text-muted">lines captured</span>
            </p>
            <span className={`text-xs ${flagged ? 'text-t-red' : 'text-muted'}`}>{n === 0 ? 'Waiting for notes' : flagged ? `${flagged} flagged for review` : 'Nothing dropped'}</span>
          </div>
          <Meter parts={parts} className="mt-3" />
        </div>
        {n === 0 ? (
          <p className="m-4 mt-0 rounded-lg border border-dashed border-line-strong p-6 text-center text-[13px] text-muted">Paste notes and each line shows up here with where it went.</p>
        ) : (
          <ol className="max-h-[26rem] overflow-y-auto border-t border-line">
            {result.clauses.map((c) => {
              const k = KIND[c.kind] || KIND.unplaced;
              const lit = hovered.includes(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onMouseEnter={() => onHover([c.id])}
                    onMouseLeave={() => onHover([])}
                    onFocus={() => onHover([c.id])}
                    onBlur={() => onHover([])}
                    onClick={() => onPick(c.id)}
                    className={`grid w-full grid-cols-[10px_2.25rem_minmax(0,1fr)] items-start gap-x-2.5 border-b border-line px-4 py-2.5 text-left last:border-b-0 hover:bg-raised ${lit ? 'bg-raised' : ''}`}
                  >
                    <span className={`dot ${k.tone} mt-[7px] h-2 w-2 rounded-full`} aria-hidden="true" />
                    <span className="num pt-px font-mono text-[11px] text-faint">{c.id}</span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-[13px] text-ink">{c.text}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted">{k.label}{c.maps.filter((m) => m !== k.label).length ? ' · ' + c.maps.filter((m) => m !== k.label).join(', ') : ''}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
        {result.skipped && result.skipped.length > 0 && (
          <details className="group border-t border-line">
            <summary className="flex h-10 cursor-pointer list-none items-center gap-2 px-4 text-xs text-muted hover:text-ink">
              <span className="inline-block transition-transform duration-150 group-open:rotate-90" aria-hidden="true">›</span>
              Left out on purpose: {result.skipped.length} {result.skipped.length === 1 ? 'line' : 'lines'} ({[...new Set(result.skipped.map((x) => x.why))].slice(0, 3).join(', ')})
            </summary>
            <ul className="max-h-48 overflow-y-auto px-4 pb-3">
              {result.skipped.map((x, i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-1 text-xs">
                  <span className="truncate font-mono text-soft">{x.text}</span><span className="text-faint">{x.why}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-xs text-muted">
          {KINDS.filter(([k]) => n === 0 || result.clauses.some((c) => c.kind === k)).map(([k, l, tone]) => <span key={k} className="flex items-center gap-1.5"><i className={`dot ${tone} inline-block h-2 w-2 rounded-full`} />{l}</span>)}
        </div>
      </Panel>
    </Section>
  );
}
