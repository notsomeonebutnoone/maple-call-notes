import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../lib/exporters.js';

// Buttons: 36px tall, 8px radius. "primary" is the one accent action on the page; everything else is greyscale.
const VARIANT = {
  primary: 'bg-accent text-white hover:bg-accent-hover',
  secondary: 'bg-active text-ink hover:bg-line-strong',
  ghost: 'text-soft hover:bg-active hover:text-ink',
};
export const Button = ({ icon: Icon, children, variant = 'secondary', className = '', ...rest }) => (
  <button type="button" className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-[13px] font-medium disabled:pointer-events-none disabled:opacity-40 ${VARIANT[variant]} ${className}`} {...rest}>
    {Icon && <Icon size={15} strokeWidth={1.75} aria-hidden="true" />}
    {children}
  </button>
);

export function CopyButton({ getText, label = 'Copy', variant = 'secondary', className = '', disabled = false, title }) {
  const [state, setState] = useState('idle');
  const run = async () => {
    const ok = await copyText(await getText());
    setState(ok ? 'done' : 'fail');
    setTimeout(() => setState('idle'), 1600);
  };
  return (
    <Button icon={state === 'done' ? Check : Copy} variant={variant} onClick={run} className={className} disabled={disabled} title={title} aria-live="polite">
      {state === 'done' ? 'Copied' : state === 'fail' ? 'Select and copy' : label}
    </Button>
  );
}

export const Chip = ({ tone = 't-grey', children, className = '' }) => (
  <span className={`tone ${tone} inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-medium ${className}`}>{children}</span>
);

export const Ref = ({ id }) => (
  <span className="num rounded bg-active px-1.5 py-0.5 font-mono text-[11px] text-soft">{id}</span>
);

export const Panel = ({ className = '', children, ...rest }) => (
  <div className={`rounded-xl bg-panel ${className}`} {...rest}>{children}</div>
);

export const Section = ({ id, title, meta, actions, children, className = '' }) => (
  <section id={id} className={`scroll-mt-20 ${className}`}>
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {meta && <p className="mt-0.5 text-[13px] text-muted">{meta}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
    {children}
  </section>
);

// Segmented meter: one segment per note line, coloured by where the line went.
export const Meter = ({ parts, className = '' }) => (
  <div className={`flex h-1.5 gap-[2px] ${className}`} role="img" aria-label={`${parts.length} lines`}>
    {parts.length ? parts.map((p) => <span key={p.id} title={`${p.id}: ${p.label}`} className={`dot ${p.tone} min-w-[3px] flex-1 rounded-[2px]`} />) : <span className="flex-1 rounded-[2px] bg-active" />}
  </div>
);

// ---------- toasts: one short line at the bottom, with an optional action ----------
export const toast = (text, opts = {}) => window.dispatchEvent(new CustomEvent('maple-toast', { detail: { text, ...opts, id: Math.random() } }));

export function Toaster() {
  const [list, setList] = useState([]);
  React.useEffect(() => {
    const on = (e) => {
      const t = e.detail;
      setList((l) => [...l.slice(-2), t]);
      setTimeout(() => setList((l) => l.filter((x) => x.id !== t.id)), t.action ? 6000 : 3200);
    };
    window.addEventListener('maple-toast', on);
    return () => window.removeEventListener('maple-toast', on);
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className="toast pointer-events-auto flex max-w-[460px] items-center gap-3 rounded-xl bg-raised px-4 py-2.5 text-[13px] text-ink shadow-[0_12px_32px_rgba(0,0,0,0.5)] ring-1 ring-line-strong">
          <span className="min-w-0 flex-1">{t.text}</span>
          {t.action && (
            <button type="button" onClick={() => { t.action.run(); setList((l) => l.filter((x) => x.id !== t.id)); }} className="h-7 shrink-0 rounded-md px-2 text-[13px] font-medium text-ink underline-offset-2 hover:bg-active">{t.action.label}</button>
          )}
        </div>
      ))}
    </div>
  );
}

export const Segmented = ({ options, value, onChange, label, className = '' }) => (
  <div role="radiogroup" aria-label={label} className={`inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-panel p-1 [scrollbar-width:none] ${className}`}>
    {options.map(([id, text, hint]) => (
      <button
        key={id}
        type="button"
        role="radio"
        aria-checked={value === id}
        title={hint}
        onClick={() => onChange(id)}
        className={`h-7 shrink-0 rounded-full px-2.5 text-xs font-medium sm:px-3 ${value === id ? 'bg-active text-ink' : 'text-muted hover:text-ink'}`}
      >{text}</button>
    ))}
  </div>
);
