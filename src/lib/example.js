export const LAKESHORE_NOTES = `call w/ Dana (COO) + Raj (IT lead), lakeshore CU, tues. went over member onboarding pilot. dana happy w demo but wants it to handle joint accounts too?? wasnt in original scope i think. raj needs to send API docs for their core banking sandbox, said fri or maybe next wk. we owe them revised timeline. dana asked if we can do lending workflow next + what it would cost. N said he'd think abt it. next check in thurs the 17th? or 18th, dana to confirm. raj mentioned compliance needs to review before anything touches real member data, didnt say who. dana's assistant is Priya, cc her on everything.`;

export const DEFAULT_SETTINGS = { lead: 'Nelson', alias: 'N', org: 'Maple', me: 'Chirag', callDate: '2026-12-15', client: '' };

export const exampleCall = () => ({
  id: 'lakeshore-example',
  notes: LAKESHORE_NOTES,
  settings: { ...DEFAULT_SETTINGS },
  statuses: {},
  emailOverride: null,
  updatedAt: Date.now(),
});
