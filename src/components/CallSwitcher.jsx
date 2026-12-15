import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

export default function CallSwitcher({ calls, activeId, titles, onSelect, onNew, onDelete }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mb-8 flex flex-wrap items-center gap-2">
      <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">Calls</span>
      {calls.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => { setConfirming(false); onSelect(c.id); }}
          className={`min-h-10 rounded-xl border px-3 text-xs font-bold ${c.id === activeId ? 'border-amber-400/50 bg-amber-400/10 text-amber-300' : 'border-white/10 bg-white/[0.02] text-white/50 hover:text-white'}`}
        >
          {titles[c.id]}
        </button>
      ))}
      <button type="button" onClick={onNew} className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-dashed border-white/20 px-3 text-xs font-bold text-white/60 hover:border-teal-400/60 hover:text-teal-300">
        <Plus size={14} /> New call
      </button>
      {calls.length > 1 && (confirming ? (
        <span className="flex items-center gap-2 text-xs text-white/60">
          Delete this call?
          <button type="button" onClick={() => { setConfirming(false); onDelete(activeId); }} className="min-h-10 rounded-xl border border-red-500/50 px-3 font-bold text-red-300">Delete</button>
          <button type="button" onClick={() => setConfirming(false)} className="min-h-10 rounded-xl border border-white/10 px-3 font-bold">Keep</button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} aria-label="Delete this call" className="grid min-h-10 w-10 place-items-center rounded-xl border border-white/10 text-white/40 hover:border-red-500/50 hover:text-red-300"><Trash2 size={14} /></button>
      ))}
    </div>
  );
}
