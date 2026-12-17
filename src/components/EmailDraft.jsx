import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Panel, Section, Button, CopyButton } from './ui.jsx';
import { emailText } from '../lib/exporters.js';

export default function EmailDraft({ result, body, edited, onEdit, onReset, empty }) {
  const e = result.email;
  const rows = [['To', e.to.join(', ') || 'Add recipients'], ['Cc', e.cc.join(', ') || 'None'], ['Subject', e.subject]];
  return (
    <Section
      id="email"
      title="Follow-up email"
      meta="Commits only to what we owe. Open asks go under “we’ll come back to you”."
      actions={<>
        {edited && <Button icon={RotateCcw} variant="ghost" onClick={onReset}>Regenerate</Button>}
        <CopyButton getText={() => emailText(result, body)} label="Copy" variant="ghost" disabled={empty} />
      </>}
    >
      {empty ? (
        <Panel className="grid min-h-40 place-items-center p-6 text-center text-[13px] text-muted">
          Paste notes above and the follow-up email is drafted here, ready to copy.
        </Panel>
      ) : (
      <Panel className="overflow-hidden">
        <dl>
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[4.5rem_minmax(0,1fr)] border-b border-line px-4 py-2.5 text-[13px]">
              <dt className="text-muted">{k}</dt><dd className="text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        <label htmlFor="email-body" className="sr-only">Email body</label>
        <textarea id="email-body" value={body} onChange={(ev) => onEdit(ev.target.value)} className="block min-h-[30rem] w-full resize-y bg-transparent p-4 text-base leading-[1.6] text-ink outline-none sm:text-[14px]" />
        {edited && <p className="border-t border-line px-4 py-2 text-xs text-muted">Edited by you. Regenerate to pick up tracker changes.</p>}
      </Panel>
      )}
    </Section>
  );
}
