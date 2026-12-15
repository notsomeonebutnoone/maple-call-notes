import React from 'react';
import { FileText, RotateCcw, Eraser } from 'lucide-react';
import { Card, Eyebrow, Button } from './ui.jsx';

const fields = [
  ['lead', 'Founder on the call'],
  ['alias', 'Their initial in notes'],
  ['org', 'Our team'],
  ['me', 'Email signed by'],
  ['callDate', 'Call date', 'date'],
  ['client', 'Client (auto if blank)'],
];

const inputCls = 'w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-base text-white outline-none focus:border-amber-400/50';

export default function NotesPanel({ call, onNotes, onSetting, onExample, onClear }) {
  return (
    <Card className="p-5 sm:p-6" id="notes">
      <div className="mb-4 flex items-center justify-between"><Eyebrow icon={FileText}>Raw call notes</Eyebrow></div>
      <label htmlFor="notes-input" className="sr-only">Raw call notes</label>
      <textarea
        id="notes-input"
        value={call.notes}
        onChange={(e) => onNotes(e.target.value)}
        spellCheck={false}
        placeholder="Paste the notes exactly as they were taken. Shorthand, typos and question marks are fine."
        className={`${inputCls} min-h-64 resize-y leading-relaxed`}
      />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {fields.map(([key, label, type]) => (
          <label key={key} className="block">
            <span className="mb-1 block text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">{label}</span>
            <input id={`set-${key}`} type={type || 'text'} value={call.settings[key] || ''} onChange={(e) => onSetting(key, e.target.value)} className={inputCls} />
          </label>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button icon={RotateCcw} primary onClick={onExample}>Load Lakeshore example</Button>
        <Button icon={Eraser} onClick={onClear}>Clear notes</Button>
      </div>
    </Card>
  );
}
