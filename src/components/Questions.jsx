import React from 'react';
import { Panel, Section, CopyButton, Ref } from './ui.jsx';
import { questionsText } from '../lib/exporters.js';
import { QUESTION_KIND } from '../lib/tones.js';

export default function Questions({ result, lead, onHover }) {
  return (
    <Section
      id="questions"
      title={`Ask ${lead || 'the founder'}`}
      meta="Settle these before anything goes out."
      actions={<CopyButton getText={() => questionsText(result)} label="Copy" variant="ghost" disabled={!result.qs.length} />}
    >
      <Panel className="overflow-hidden">
        {result.qs.length === 0 ? <p className="p-6 text-center text-[13px] text-muted">{result.clauses.length ? 'No open questions. Everything in the notes was clear.' : 'Questions for the founder show up here.'}</p> : (
          <ol>
            {result.qs.map((q, i) => (
              <li key={q.id} onMouseEnter={() => onHover(q.src)} onMouseLeave={() => onHover([])} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2 border-b border-line px-4 py-3 last:border-b-0 hover:bg-raised">
                <span className="num pt-px text-[13px] text-faint">{i + 1}</span>
                <div className="min-w-0">
                  <p className="text-[14px] leading-[1.5] text-ink">{q.text}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <span>{QUESTION_KIND[q.kind] || 'Question'}</span>
                    {q.src.map((s) => <Ref key={s} id={s} />)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </Section>
  );
}
