import React from 'react';
import { RotateCcw, Mail, Send, AtSign } from 'lucide-react';
import { Panel, Section, Button, CopyButton, Segmented, toast } from './ui.jsx';
import { emailText, copyText } from '../lib/exporters.js';
import { TONES } from '../lib/parseNotes.js';
import { composePlan, parseAddressList } from '../lib/handoff.js';

const APPS = [
  ['gmail', 'Gmail', Mail],
  ['outlook', 'Outlook', Send],
  ['mailto', 'Mail app', AtSign],
];
const field = 'h-9 w-full min-w-0 rounded-md bg-transparent px-2 -mx-2 text-base text-ink placeholder:text-faint outline-none ring-1 ring-transparent hover:ring-line focus:bg-bg focus:ring-line-strong sm:text-[13px]';

// Opens the user's own mail app with the draft filled in. Nothing is sent from this page.
export function openDraft(app, msg) {
  const plan = composePlan(app, msg);
  const go = () => { if (app === 'mailto') window.location.href = plan.url; else window.open(plan.url, '_blank', 'noopener'); };
  if (plan.copyBody) {
    copyText(msg.body).then((ok) => {
      go();
      toast(ok ? 'The email is long, so its text is on your clipboard. Paste it into the draft.' : 'The email is too long to pass along. Copy it from here and paste it into the draft.');
    });
  } else { go(); toast(`Draft opened in ${app === 'mailto' ? 'your mail app' : app === 'gmail' ? 'Gmail' : 'Outlook'}. Check it and press Send there.`); }
}

export default function EmailDraft({ result, body, edited, onEdit, onReset, empty, tone, onTone, to, cc, missing, onRecipients }) {
  const e = result.email;
  const bad = [...parseAddressList(to), ...parseAddressList(cc)].filter((a) => !a.valid).map((a) => a.email);
  const msg = { to, cc, subject: e.subject, body };
  const full = { ...result, email: { ...e, to: to ? [to] : e.to, cc: cc ? [cc] : e.cc } };
  return (
    <Section
      id="email"
      title="Follow-up email"
      meta="Commits only to what we owe. Open asks go under “we’ll come back to you”."
      actions={<>
        {edited && <Button icon={RotateCcw} variant="ghost" onClick={onReset}>Regenerate</Button>}
        <CopyButton getText={() => emailText(full, body)} label="Copy" variant="ghost" disabled={empty} />
      </>}
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Segmented label="Tone" options={TONES} value={tone} onChange={onTone} />
        <span className="text-xs text-muted">{(TONES.find((t) => t[0] === tone) || TONES[1])[2]}</span>
      </div>
      {empty ? (
        <Panel className="grid min-h-40 place-items-center p-6 text-center text-[13px] text-muted">
          Paste notes above and the follow-up email is drafted here, ready to copy or open in your mail app.
        </Panel>
      ) : (
      <Panel className="overflow-hidden">
        <div className="border-b border-line">
          {[['To', to, 'to', e.to.join(', ') || 'name@company.com'], ['Cc', cc, 'cc', e.cc.join(', ') || 'Optional']].map(([k, v, key, ph]) => (
            <label key={k} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center border-b border-line px-4 py-1 text-[13px] last:border-b-0">
              <span className="text-muted">{k}</span>
              <input id={`email-${key}`} type="text" inputMode="email" autoComplete="off" spellCheck={false} value={v} placeholder={ph} onChange={(ev) => onRecipients(key, ev.target.value)} className={field} />
            </label>
          ))}
          <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] px-4 py-2.5 text-[13px]">
            <span className="text-muted">Subject</span><span className="text-ink">{e.subject}</span>
          </div>
        </div>
        {(missing.length > 0 || bad.length > 0) && (
          <p className="border-b border-line px-4 py-2 text-xs text-muted">
            {bad.length ? `Check ${bad.join(', ')}: that doesn’t look like an email address.` : `No address for ${missing.join(', ')} in the notes. Add it above, or paste the email thread and it’s filled in.`}
          </p>
        )}
        <label htmlFor="email-body" className="sr-only">Email body</label>
        <textarea id="email-body" value={body} onChange={(ev) => onEdit(ev.target.value)} className="block min-h-[30rem] w-full resize-y bg-transparent p-4 text-base leading-[1.6] text-ink outline-none sm:text-[14px]" />
        {edited && <p className="border-t border-line px-4 py-2 text-xs text-muted">Edited by you. Regenerate to pick up tracker and tone changes.</p>}
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5">
          <span className="mr-1 text-xs text-muted">Open as a draft in</span>
          {APPS.map(([id, label, Icon]) => (
            <Button key={id} icon={Icon} variant="secondary" disabled={bad.length > 0} onClick={() => openDraft(id, msg)}>{label}</Button>
          ))}
        </div>
      </Panel>
      )}
    </Section>
  );
}
