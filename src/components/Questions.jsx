import React from 'react';
import { MessageCircleQuestion } from 'lucide-react';
import { Card, Eyebrow, CopyButton } from './ui.jsx';
import { questionsText } from '../lib/exporters.js';

const kindLabel = { scope: 'Scope & price', owner: 'Owner', dep: 'Dependency', date: 'Date', risk: 'Risk', unplaced: 'Unclear line', sender: 'Process', confirm: 'Confirm' };

export default function Questions({ result, lead, onHover }) {
  return (
    <Card className="p-5 sm:p-6" id="questions">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Eyebrow icon={MessageCircleQuestion} tone="text-teal-400">Ask {lead || 'the founder'} before acting</Eyebrow>
        <CopyButton getText={() => questionsText(result)} label="Copy questions" />
      </div>
      {result.qs.length === 0 ? <p className="text-sm text-white/45">No open questions yet.</p> : (
        <ol className="space-y-3">
          {result.qs.map((q, i) => (
            <li key={q.id} onMouseEnter={() => onHover(q.src)} onMouseLeave={() => onHover([])} className="rounded-xl border border-white/10 bg-black/20 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-300/80">{i + 1} · {kindLabel[q.kind] || 'Question'}</span>
                <span className="flex gap-1">{q.src.map((s) => <span key={s} className="rounded border border-white/10 px-1 text-[10px] font-bold text-teal-300">{s}</span>)}</span>
              </div>
              <p className="text-sm leading-relaxed text-white/85">{q.text}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
