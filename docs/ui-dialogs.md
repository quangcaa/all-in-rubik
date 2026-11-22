# AIR dialogs

All application dialogs use `src/components/Modal.tsx` and
`src/components/modal.css`. The shared surface inherits the active AIR theme,
with square corners, hairline borders, consistent controls, a fixed header, and
a scrollable body. Use the optional `headerActions` slot for compact contextual
actions; keep the title and close button in the shared header.

## Solve history

`src/features/timer/solve-detail-modal.tsx` presents the time, session, event,
penalty, and date above Scramble and Notes tabs. Smart-cube solves also offer a
Replay tab. The scramble tab uses the existing puzzle renderer in 2D and offers
separate copy-scramble and copy-result actions. Custom puzzles retain their
no-preview message; missing scrambles do not receive a generated replacement.

Notes save explicitly with Save notes or when closing with Done, Escape, the
close button, or the backdrop. Failed saves keep the dialog and text open for
retry. Penalty and delete operations report failures and prevent concurrent
writes. Deletion respects the confirmation preference.

## Inline scramble editing

Clicking or tapping outside the scramble editor saves through the same action
as Save or Enter, including whitespace normalization. An empty draft is not
saved. Clicking inside the editor does not save; Cancel and Escape discard edits.

## Accessibility and responsive behavior

The shared Modal owns focus trapping and restoration, topmost-dialog Escape
handling, stacked overlays, body scroll locking, and reduced-motion exits.
Solve tabs support Left/Right, Home, and End keys. Controls retain visible focus
states and 44px minimum heights. Narrow viewports scroll the body without
horizontal overflow; the header remains available.

Run `npm test`, `npm run lint`, and `npm run build` for automated checks.
Component markup tests do not replace browser interaction checks.
