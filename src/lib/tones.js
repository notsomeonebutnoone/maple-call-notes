// One place that maps statuses, item types and line kinds to a tone class (see index.css).
export const STATUS_TONE = {
  Open: 't-grey', Waiting: 't-sky', 'Needs decision': 't-amber', 'Needs owner': 't-orange', Blocked: 't-red',
  Scheduled: 't-teal', Ongoing: 't-slate', Noted: 't-grey', Done: 't-green', Agreed: 't-green',
};
export const KINDS = [
  ['context', 'Context for the email', 't-grey'],
  ['agreed', 'Agreed', 't-green'],
  ['owe', 'We owe', 't-green'],
  ['owe-them', 'They owe', 't-sky'],
  ['decision', 'Founder decision', 't-amber'],
  ['gate', 'Gate or risk', 't-red'],
  ['meet', 'Meeting', 't-teal'],
  ['rule', 'Standing rule', 't-slate'],
  ['talk', 'Small talk', 't-grey'],
  ['unplaced', 'Couldn’t place, flagged', 'flag'],
];
export const KIND = Object.fromEntries(KINDS.map(([k, label, tone]) => [k, { label, tone }]));
export const QUESTION_KIND = { scope: 'Scope and price', owner: 'Owner', dep: 'Dependency', date: 'Date', risk: 'Risk', unplaced: 'Unclear line', sender: 'Process', confirm: 'Confirm', language: 'Language', client: 'Client' };
