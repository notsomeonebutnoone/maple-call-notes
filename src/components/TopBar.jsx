import React from 'react';
import { ClipboardCheck } from 'lucide-react';

const links = [['notes', 'Notes'], ['tracker', 'Tracker'], ['email', 'Email'], ['questions', 'Questions']];

export default function TopBar() {
  return (
    <nav className="sticky top-0 z-30 border-b border-white/10 bg-[#050505]/85 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a href="#top" className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl border border-amber-400/30 bg-amber-400/10"><ClipboardCheck size={18} className="text-[#FFB800]" /></span>
          <span className="leading-tight">
            <b className="block text-sm font-black uppercase tracking-[0.25em]">Maple</b>
            <span className="block text-[9px] uppercase tracking-[0.3em] text-white/40">Call notes</span>
          </span>
        </a>
        <div className="flex gap-1 overflow-x-auto">
          {links.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/50 hover:bg-white/5 hover:text-white">{label}</a>
          ))}
        </div>
      </div>
    </nav>
  );
}
