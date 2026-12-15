import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../lib/exporters.js';

export const Card = ({ className = '', children, ...rest }) => (
  <section className={`rounded-2xl border border-white/10 bg-[#121212] ${className}`} {...rest}>{children}</section>
);

export const Eyebrow = ({ icon: Icon, children, tone = 'text-[#FFB800]' }) => (
  <span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
    {Icon && <Icon size={14} className={tone} />} {children}
  </span>
);

export const Button = ({ icon: Icon, children, primary = false, className = '', ...rest }) => (
  <button
    type="button"
    className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-xs font-bold uppercase tracking-[0.12em] ${
      primary ? 'border-[#FFB800] bg-[#FFB800] text-black' : 'border-white/10 bg-white/[0.03] text-white/70 hover:border-amber-400/40 hover:text-white'
    } ${className}`}
    {...rest}
  >
    {Icon && <Icon size={15} />} {children}
  </button>
);

export function CopyButton({ getText, label = 'Copy' }) {
  const [state, setState] = useState('idle');
  const run = async () => {
    const ok = await copyText(getText());
    setState(ok ? 'done' : 'fail');
    setTimeout(() => setState('idle'), 1800);
  };
  return (
    <Button icon={state === 'done' ? Check : Copy} onClick={run} aria-live="polite">
      {state === 'done' ? 'Copied' : state === 'fail' ? 'Select and copy' : label}
    </Button>
  );
}

export const StatCard = ({ icon: Icon, label, value, detail, progress }) => (
  <article className="group rounded-2xl border border-white/10 bg-[#121212] p-5 transition-all hover:-translate-y-0.5 hover:border-amber-400/30">
    <div className="mb-4"><Eyebrow icon={Icon}>{label}</Eyebrow></div>
    <div className="text-2xl font-black tracking-tight text-white md:text-3xl">{value}</div>
    <p className="mt-2 min-h-4 text-xs text-white/45">{detail}</p>
    {Number.isFinite(progress) && (
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full rounded-full bg-[#FFB800] transition-[width] duration-500" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
      </div>
    )}
  </article>
);

export const SectionTitle = ({ id, title, kicker, right }) => (
  <div id={id} className="mb-5 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-white/85">{title}</h2>
      {kicker && <p className="mt-2 text-xs text-white/40">{kicker}</p>}
    </div>
    {right && <div className="flex flex-wrap gap-2">{right}</div>}
  </div>
);
