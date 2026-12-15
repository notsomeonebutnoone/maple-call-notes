import React from 'react';
import { Mail, RotateCcw } from 'lucide-react';
import { Card, Eyebrow, Button, CopyButton } from './ui.jsx';
import { emailText } from '../lib/exporters.js';

export default function EmailDraft({ result, body, edited, onEdit, onReset }) {
  const e = result.email;
  return (
    <Card className="p-5 sm:p-6" id="email">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Eyebrow icon={Mail}>Follow-up email</Eyebrow>
        <div className="flex flex-wrap gap-2">
          {edited && <Button icon={RotateCcw} onClick={onReset}>Regenerate</Button>}
          <CopyButton getText={() => emailText(result, body)} label="Copy email" />
        </div>
      </div>
      <dl className="mb-4 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-y-1.5 text-sm">
        <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">To</dt><dd className="text-white/80">{e.to.join(', ') || 'Add recipients'}</dd>
        <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">Cc</dt><dd className="text-white/80">{e.cc.join(', ') || 'None'}</dd>
        <dt className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">Subject</dt><dd className="text-white/80">{e.subject}</dd>
      </dl>
      <label htmlFor="email-body" className="mb-1 block text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">Draft. Edit freely; it never commits the founder to undecided items.</label>
      <textarea id="email-body" value={body} onChange={(ev) => onEdit(ev.target.value)} className="min-h-[28rem] w-full resize-y rounded-xl border border-white/10 bg-black/30 p-4 text-[15px] leading-relaxed text-white/90 outline-none focus:border-amber-400/50" />
    </Card>
  );
}
