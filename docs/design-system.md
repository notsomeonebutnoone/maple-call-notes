# Design system

One rule per line, with its reason. Dated 15 Dec 2026. A correction becomes a new rule here.

## Colour
- Every colour is a token in `src/index.css` (`@theme`); components use the names, never hex values. Reason: one place to change, no drift.
- The page is greyscale: bg `#161616`, sidebar `#171717`, panels `#1b1b1c`, hairlines just above the bg. Reason: daily-use tool, the content should carry the colour.
- One accent, maple red `#c8411f`, used only on the primary action (Copy email). Reason: one primary action per view; white text on it passes 4.5:1.
- Status and line-kind colours are data, not decoration: tinted fill, same-hue 1px border, light text (`.tone`). Reason: readable at a glance without shouting.
- No gradients, no purple-blue. Reason: they read as generic AI output.

## Type
- System sans for UI, system mono for notes and line ids. Reason: no web fonts means no network request, which keeps the "no server" promise.
- UI text 13–14px; section titles 15px semibold; page title 28–32px, tracking -0.025em, line-height 1.1. Reason: dense but calm.
- Numbers use tabular figures (`.num`). Reason: counts and dates line up in columns.
- Headers and labels are sentence case and muted. Reason: uppercase everywhere is noise in a dense table.
- Inputs are 16px on phones. Reason: iOS zooms on smaller inputs.

## Layout
- Sidebar (248px) holds calls and section links; the main column is capped at 1224px. Reason: the call list is navigation, not content.
- Group with space, not boxes: panels have no borders, only hairlines inside lists and tables. Reason: borders everywhere add weight without structure.
- Table rows are at least 44px with the note lines they came from shown as small mono refs. Reason: every item must trace back to the notes.
- Filters are 32px pills split "Label | Count". Reason: the count is the reason to click.
- Empty states use a dashed outline and one sentence. Reason: they should say what to do next.
- On phones the sidebar becomes a call picker in the header and table rows stack. Reason: mobile is a different context, not a squeezed desktop.

## Motion
- Only state changes move: 150ms ease-out (`cubic-bezier(0.23,1,0.32,1)`) on hover colours, buttons scale to 0.96 when pressed. Reason: every animation needs a job.
- `prefers-reduced-motion` turns transitions off. Reason: respect the user's setting.

## Icons
- Lucide only, 15–16px, stroke 1.75. Reason: real icon set, consistent weight.
