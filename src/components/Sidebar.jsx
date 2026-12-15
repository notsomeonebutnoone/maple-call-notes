import React, { useState } from 'react';
import { ClipboardCheck, Plus, Trash2, ShieldCheck } from 'lucide-react';
import { Meter } from './ui.jsx';

const Label = ({ children, count }) => (
  <p className="mb-1 flex items-center justify-between px-2 text-[11px] font-medium uppercase tracking-[0.06em] text-faint">
    {children}
    {count != null && <span className="num rounded-full bg-active px-1.5 text-[10px] tracking-normal text-muted">{count}</span>}
  </p>
);

export default function Sidebar({ calls, activeId, titles, onSelect, onNew, onDelete, sections, meter, captured, total }) {
  const [confirming, setConfirming] = useState(null);
  return (
    <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-line bg-sidebar lg:flex">
      <div className="flex h-14 items-center gap-2.5 px-4">
        <span className="grid h-7 w-7 place-items-center rounded-md bg-ink text-bg"><ClipboardCheck size={16} strokeWidth={2} aria-hidden="true" /></span>
        <span className="text-[14px] font-semibold tracking-[-0.01em]">Maple <span className="font-normal text-muted">call notes</span></span>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="Calls and sections">
        <div className="mt-2">
          <Label count={calls.length}>Calls</Label>
          <ul className="space-y-px">
            {calls.map((c) => (
              <li key={c.id} className="group relative">
                {confirming === c.id ? (
                  <div className="flex h-8 items-center gap-1 rounded-md bg-active px-2 text-[13px]">
                    <span className="flex-1 text-soft">Delete?</span>
                    <button type="button" onClick={() => { setConfirming(null); onDelete(c.id); }} className="h-6 rounded px-2 text-xs font-medium text-t-red hover:bg-line-strong">Delete</button>
                    <button type="button" onClick={() => setConfirming(null)} className="h-6 rounded px-2 text-xs text-soft hover:bg-line-strong">Keep</button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelect(c.id)}
                      aria-current={c.id === activeId ? 'page' : undefined}
                      className={`flex h-8 w-full items-center truncate rounded-md px-2 pr-8 text-left text-[13px] ${c.id === activeId ? 'bg-active text-ink' : 'text-soft hover:bg-raised hover:text-ink'}`}
                    >
                      <span className="truncate">{titles[c.id]}</span>
                    </button>
                    {calls.length > 1 && (
                      <button type="button" onClick={() => setConfirming(c.id)} aria-label={`Delete ${titles[c.id]}`} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded text-faint opacity-0 hover:text-t-red focus:opacity-100 group-hover:opacity-100">
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
          <button type="button" onClick={onNew} className="mt-1 flex h-8 w-full items-center gap-2 rounded-md px-2 text-[13px] text-muted hover:bg-raised hover:text-ink">
            <Plus size={14} aria-hidden="true" /> New call
          </button>
        </div>

        <div className="mt-6">
          <Label>This call</Label>
          <ul className="space-y-px">
            {sections.map(([id, label, n]) => (
              <li key={id}>
                <a href={`#${id}`} className="flex h-8 items-center justify-between rounded-md px-2 text-[13px] text-soft hover:bg-raised hover:text-ink">
                  {label}
                  {n != null && <span className="num text-xs text-faint">{n}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="border-t border-line p-4">
        <div className="num mb-2 flex justify-between text-xs text-muted"><span>Lines captured</span><span className="text-ink">{captured}/{total}</span></div>
        <Meter parts={meter} />
        <p className="mt-3 flex items-start gap-2 text-xs leading-[1.45] text-faint">
          <ShieldCheck size={14} className="mt-px shrink-0" aria-hidden="true" />
          Runs in your browser. No AI, no server, notes never leave the page.
        </p>
      </div>
    </aside>
  );
}
