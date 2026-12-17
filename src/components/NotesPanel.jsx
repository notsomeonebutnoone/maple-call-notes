import React, { useRef, useState } from 'react';
import { Eraser, FileText, AudioLines, Mail, FileUp, ClipboardPaste } from 'lucide-react';
import { Panel, Section, Button, toast } from './ui.jsx';
import { ACCEPT, readAsText, importFile } from '../lib/intake.js';

const fields = [
  ['lead', 'Founder on the call'],
  ['alias', 'Their initial in notes'],
  ['org', 'Our team'],
  ['me', 'Email signed by'],
  ['callDate', 'Call date', 'date'],
  ['client', 'Client', 'text', 'Read from notes'],
];
const input = 'h-10 w-full rounded-lg bg-bg px-3 text-base text-ink placeholder:text-faint outline-none ring-1 ring-line focus:ring-line-strong sm:text-sm';

const ICON = { lakeshore: FileText, brightwater: AudioLines, kestrel: Mail };

export default function NotesPanel({ call, examples, onNotes, onSetting, onExample, onClear }) {
  const lines = call.notes.split('\n').length;
  const fileRef = useRef(null);
  const [over, setOver] = useState(false);
  // A file or a paste replaces the notes; the previous text is one Undo away.
  const take = (res, from) => {
    if (res.error) { toast(res.error); return; }
    const prev = call.notes;
    onNotes(res.text);
    toast(`Read ${from}${res.format && res.format !== 'text' ? ` as ${res.format}` : ''}.`, prev.trim() ? { action: { label: 'Undo', run: () => onNotes(prev) } } : {});
  };
  const openFiles = async (files) => {
    const list = [...(files || [])];
    if (!list.length) return;
    const read = await Promise.all(list.map(readAsText));
    const bad = read.find((r) => r.error);
    if (bad && read.every((r) => r.error)) { toast(bad.error); return; }
    take({ text: read.filter((r) => !r.error).map((r) => r.text).join('\n\n'), format: list.length > 1 ? `${list.length} files` : read[0].format }, list.length > 1 ? `${list.length} files` : list[0].name);
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) { toast('Your clipboard is empty.'); return; }
      take(importFile('', t), 'your clipboard');
    } catch { document.getElementById('notes-input')?.focus(); toast('Your browser keeps the clipboard private. Press Ctrl+V (or ⌘V) in the notes box.'); }
  };
  return (
    <Section
      id="notes"
      title="Raw notes"
      meta="Notes, a transcript, minutes, a chat export or an email thread. Paste it as it is."
      actions={<>
        <input ref={fileRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={(e) => { openFiles(e.target.files); e.target.value = ''; }} />
        <Button icon={FileUp} variant="ghost" onClick={() => fileRef.current?.click()}>Open file</Button>
        <Button icon={ClipboardPaste} variant="ghost" onClick={paste}>Paste</Button>
        <Button icon={Eraser} variant="ghost" onClick={onClear} disabled={!call.notes}>Clear</Button>
      </>}
    >
      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Try an example">
        <span className="mr-1 text-xs text-muted">Try</span>
        {examples.map((ex) => {
          const Icon = ICON[ex.id] || FileText;
          const on = call.notes === ex.notes;
          return (
            <button key={ex.id} type="button" aria-pressed={on} onClick={() => onExample(ex.id)} className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs ring-1 ${on ? 'bg-active text-ink ring-line-strong' : 'text-muted ring-line hover:text-ink'}`}>
              <Icon size={13} strokeWidth={1.75} aria-hidden="true" />{ex.label}
            </button>
          );
        })}
      </div>
      <Panel
        className={`relative p-1 ${over ? 'drop-on' : ''}`}
        onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setOver(true); } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false); }}
        onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setOver(false); openFiles(e.dataTransfer.files); } }}
      >
        {over && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-xl bg-panel/90 text-[13px] text-ink">Drop to read the file</div>}
        <label htmlFor="notes-input" className="sr-only">Raw call notes</label>
        <textarea
          id="notes-input"
          value={call.notes}
          onChange={(e) => onNotes(e.target.value)}
          spellCheck={false}
          placeholder={"call w/ Dana (COO) + Raj (IT), lakeshore cu, tues. raj needs to send API docs fri…\n\nor a transcript, minutes, a Slack export or an email thread"}
          className="min-h-72 w-full resize-y rounded-lg bg-transparent p-4 font-mono text-[13px] leading-[1.7] text-ink placeholder:text-faint outline-none"
        />
        <div className="num flex justify-between border-t border-line px-4 py-2 text-xs text-faint">
          <span>{call.notes.length.toLocaleString()} characters · {lines} {lines === 1 ? 'line' : 'lines'}</span>
          <span className="hidden sm:inline">Drop a .txt, .md, .vtt, .srt or .eml file · Saved in this browser</span><span className="sm:hidden">Saved in this browser</span>
        </div>
      </Panel>
      <details className="group mt-3" open>
        <summary className="flex h-8 cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-soft hover:text-ink">
          <span className="inline-block transition-transform group-open:rotate-90" aria-hidden="true">›</span> Call details
        </summary>
        <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-3">
          {fields.map(([key, label, type, ph]) => (
            <label key={key} className="block">
              <span className="mb-1 block text-xs text-muted">{label}</span>
              <input id={`set-${key}`} type={type || 'text'} value={call.settings[key] || ''} placeholder={ph} onChange={(e) => onSetting(key, e.target.value)} className={input} />
            </label>
          ))}
        </div>
      </details>
    </Section>
  );
}
