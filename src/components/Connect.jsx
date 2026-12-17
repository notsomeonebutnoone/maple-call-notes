import React, { useState } from 'react';
import { Link2, CalendarPlus, Hash, Webhook, Bookmark, Smartphone, Github, Send, Download } from 'lucide-react';
import { Panel, Section, Button, CopyButton, toast } from './ui.jsx';
import { calendarUrl, slackRecap, webhookPayload, sendWebhook, checkWebhookUrl, encodeShare, bookmarklet, REPO } from '../lib/handoff.js';
import { checkinIcs, download, slug } from '../lib/exporters.js';

const input = 'h-9 w-full min-w-0 rounded-lg bg-bg px-3 text-base text-ink placeholder:text-faint outline-none ring-1 ring-line focus:ring-line-strong sm:text-[13px]';

const Card = ({ icon: Icon, title, children, className = '' }) => (
  <Panel className={`flex flex-col gap-3 p-4 ${className}`}>
    <h3 className="flex items-center gap-2 text-[14px] font-medium text-ink"><Icon size={15} strokeWidth={1.75} className="text-muted" aria-hidden="true" />{title}</h3>
    {children}
  </Panel>
);
const Text = ({ children }) => <p className="text-[13px] leading-[1.5] text-muted">{children}</p>;

export const shareLink = async (call) => `${window.location.origin}${window.location.pathname}#share=${await encodeShare(call)}`;

export default function Connect({ call, result, items, email, body, prefs, onPrefs, empty }) {
  const [sending, setSending] = useState(false);
  const guests = [email.to, email.cc].filter(Boolean).join(', ');
  const cal = (app) => calendarUrl(app, result, items, { client: call.settings.client, guests, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  const ics = checkinIcs(result, items, { client: call.settings.client });
  const slack = () => slackRecap(result, items, call.statuses, { lead: call.settings.lead, callDate: call.settings.callDate });
  const hook = checkWebhookUrl(prefs.webhook);
  const repoOk = !prefs.repo || REPO.test(prefs.repo.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$|\/$/g, ''));
  const mark = bookmarklet(window.location.origin + window.location.pathname);

  const send = async () => {
    setSending(true);
    const res = await sendWebhook(prefs.webhook, webhookPayload({ r: result, items, statuses: call.statuses, email: { ...email, body }, settings: call.settings }), { slackText: slack() });
    setSending(false);
    toast(!res.ok ? res.error : res.confirmed ? 'Sent. The hook answered.' : 'Sent. The hook doesn’t let browsers read its answer, so check that it arrived.');
  };

  return (
    <Section id="connect" title="Send and connect" meta="Hand this call to the tools you already use. Every link opens in your own account; nothing goes through a server of ours.">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card icon={Link2} title="Share with a teammate">
          <Text>A link that opens this call, with your edits and statuses, in their browser. The notes travel inside the link, so send it only to people who should read them.</Text>
          <div className="mt-auto"><CopyButton getText={async () => shareLink(call)} label="Copy share link" disabled={empty} /></div>
        </Card>

        <Card icon={CalendarPlus} title="Put the check-in on a calendar">
          <Text>{ics ? `Opens a new event for the next check-in${guests ? ', with the people in To and Cc as guests' : ''}. You save it there.` : 'The notes don’t give a date for the next check-in yet.'}</Text>
          <div className="mt-auto flex flex-wrap gap-2">
            <Button disabled={!ics} onClick={() => window.open(cal('google'), '_blank', 'noopener')}>Google</Button>
            <Button disabled={!ics} onClick={() => window.open(cal('outlook'), '_blank', 'noopener')}>Outlook</Button>
            <Button icon={Download} variant="ghost" disabled={!ics} onClick={() => download(`maple-${slug(result.client)}-check-in.ics`, ics, 'text/calendar')}>.ics</Button>
          </div>
        </Card>

        <Card icon={Hash} title="Post to Slack">
          <Text>The tracker and the questions, formatted for Slack. Paste it into a channel or a thread.</Text>
          <div className="mt-auto"><CopyButton getText={slack} label="Copy for Slack" disabled={empty} /></div>
        </Card>

        <Card icon={Webhook} title="Send to Zapier, Make, n8n or a Slack webhook" className="md:col-span-2 xl:col-span-2">
          <Text>Paste a webhook address and every Send posts this call as JSON: items, owners, dates, statuses, questions and the email. A Slack incoming webhook gets the Slack message instead. The address is saved in this browser only.</Text>
          <div className="mt-auto flex flex-col gap-2 sm:flex-row">
            <label className="min-w-0 flex-1">
              <span className="sr-only">Webhook address</span>
              <input type="url" inputMode="url" spellCheck={false} autoComplete="off" value={prefs.webhook} placeholder="https://hooks.zapier.com/hooks/catch/…" onChange={(e) => onPrefs({ webhook: e.target.value })} className={input} />
            </label>
            <Button icon={Send} disabled={empty || !hook.ok || sending} onClick={send}>{sending ? 'Sending…' : 'Send'}</Button>
          </div>
          {prefs.webhook && !hook.ok && <p className="text-xs text-t-amber">{hook.reason}</p>}
        </Card>

        <Card icon={Github} title="Open issues">
          <Text>Each tracker row gets a Linear link. Add a GitHub repo and rows get a GitHub issue link too, filled in with the owner, the date and the note lines.</Text>
          <label className="mt-auto block">
            <span className="sr-only">GitHub repository</span>
            <input type="text" spellCheck={false} autoComplete="off" value={prefs.repo} placeholder="owner/repo" onChange={(e) => onPrefs({ repo: e.target.value })} className={input} />
          </label>
          {!repoOk && <p className="text-xs text-t-amber">Use the form owner/repo.</p>}
        </Card>

        <Card icon={Bookmark} title="Send notes here from any page">
          <Text>Drag this button to your bookmarks bar. In Notion, Google Docs, Granola or any web page, select the notes and click the bookmark: they open here as a new call.</Text>
          <div className="mt-auto">
            {/* React blocks javascript: links in href, so the bookmarklet is set on the element directly. */}
            <a ref={(el) => { if (el) el.setAttribute('href', mark); }} onClick={(e) => { e.preventDefault(); toast('Drag it to your bookmarks bar, then click it on a page with notes.'); }} className="inline-flex h-9 cursor-grab items-center gap-2 rounded-lg bg-active px-3 text-[13px] font-medium text-ink hover:bg-line-strong" draggable="true">
              <Bookmark size={15} strokeWidth={1.75} aria-hidden="true" /> Send to Maple
            </a>
          </div>
        </Card>

        <Card icon={Smartphone} title="Share from your phone" className="xl:col-span-2">
          <Text>On Android, open this site in Chrome and choose Add to Home screen. Then Share any text, from Notes, Slack or a transcript app, and pick Maple. On iPhone, copy the text and use Paste above.</Text>
        </Card>
      </div>
    </Section>
  );
}
