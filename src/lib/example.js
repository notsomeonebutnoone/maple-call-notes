export const LAKESHORE_NOTES = `call w/ Dana (COO) + Raj (IT lead), lakeshore CU, tues. went over member onboarding pilot. dana happy w demo but wants it to handle joint accounts too?? wasnt in original scope i think. raj needs to send API docs for their core banking sandbox, said fri or maybe next wk. we owe them revised timeline. dana asked if we can do lending workflow next + what it would cost. N said he'd think abt it. next check in thurs the 17th? or 18th, dana to confirm. raj mentioned compliance needs to review before anything touches real member data, didnt say who. dana's assistant is Priya, cc her on everything.`;

// A second, different kind of mess: an Otter-style transcript export with speaker headings,
// timestamps, filler words, a request that gets a yes, one that doesn't, and a name that is also a word.
export const BRIGHTWATER_TRANSCRIPT = `Brightwater Dental Group: intake pilot sync

Nelson Ortiz  0:00
Hey Priya, hey Will. Thanks for making the time.

Priya Shah (COO)  0:04
Of course! Um, so quick context, we're rolling the new patient intake out to all 14 clinics in Q1.

Nelson Ortiz  0:15
Love it. Okay so on our side, I'll send the revised SOW by Friday.

Priya Shah (COO)  0:22
Great. Can you also send over a couple of case studies?

Nelson Ortiz  0:26
Yeah, absolutely.

Will Chen (IT lead)  0:31
From IT, uh, security has to sign off before you touch any patient records. I'll send the vendor questionnaire tomorrow.

Priya Shah (COO)  0:44
And we'd like the Spanish-language forms too. Not sure that was in the original scope.

Nelson Ortiz  0:52
Let me think about that one and come back to you.

Priya Shah (COO)  1:01
Also, honestly the reminder texts were a bit clunky in the demo.

Will Chen (IT lead)  1:09
I can get you sandbox access by 12/22, maybe sooner.

Nelson Ortiz  1:15
Perfect. Let's do the next check-in Tuesday the 22nd at 3pm? Priya to confirm.

Priya Shah (COO)  1:21
Works for me. Oh, and loop in Marcus from finance on the invoices going forward.

Nelson Ortiz  1:28
Will do. Thanks everyone!`;

// A third: a client's reply pasted straight from the inbox, with headers, a signature and a quoted thread.
export const KESTREL_EMAIL = `From: Ana Ruiz <ana.ruiz@kestrelfreight.com>
Sent: Wednesday, December 16, 2026 9:40 AM
To: Nelson Ortiz <nelson@maple.example>
Cc: Tom Becker <tom.becker@kestrelfreight.com>
Subject: Re: Dispatch automation pilot

Hi Nelson,

Thanks for walking us through the dispatch board yesterday. Tom will send the carrier rate sheets by Monday.
We'd also like a quote for adding the customs paperwork step.
Legal needs to review the data processing addendum before we share live shipment data.
Can we keep the check-in on the 23rd?

Best,
Ana
Ana Ruiz | VP Operations | Kestrel Freight
+1 (555) 014-7781

On Tue, Dec 15, 2026 at 5:02 PM Nelson Ortiz <nelson@maple.example> wrote:
> Great to meet you both. We'll send the pilot plan by Thursday.
> Agreed on starting with the Rotterdam lane.`;

export const DEFAULT_SETTINGS = { lead: 'Nelson', alias: 'N', org: 'Maple', me: 'Chirag', callDate: '2026-12-15', client: '' };

export const EXAMPLES = [
  { id: 'lakeshore', label: 'Shorthand notes', notes: LAKESHORE_NOTES, callDate: '2026-12-15' },
  { id: 'brightwater', label: 'Call transcript', notes: BRIGHTWATER_TRANSCRIPT, callDate: '2026-12-16' },
  { id: 'kestrel', label: 'Pasted email', notes: KESTREL_EMAIL, callDate: '2026-12-16' },
];

export const exampleCall = (which = 'lakeshore') => {
  const ex = EXAMPLES.find((e) => e.id === which) || EXAMPLES[0];
  return {
    id: ex.id === 'lakeshore' ? 'lakeshore-example' : `${ex.id}-example`,
    notes: ex.notes,
    settings: { ...DEFAULT_SETTINGS, callDate: ex.callDate },
    statuses: {},
    edits: {},
    emailOverride: null,
    updatedAt: Date.now(),
  };
};
