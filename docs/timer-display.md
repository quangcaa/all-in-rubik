# Timer display

Timer numerals use the bundled DSEG7 Classic Bold seven-segment font. Its
upright strokes and fixed-width digits keep the competition-style readout
steady as the time changes. Fractions use 72% of the main digit size.

The same typography applies to the main timer, trainer, smart-cube readout,
and Settings preview. Text labels such as Solving and DNF use the monospace
fallback instead of seven-segment approximations. History, scramble text,
and manual-entry fields retain their existing fonts.

Ready digits use a dedicated bright leaf green (`#22c55e`) rather than the
darker application accent, including the trainer and Settings preview.

Timing, precision, inspection, penalties, and the timer-size setting are
unchanged. The font is served locally and included in the existing PWA font
precache; no third-party font request is needed.

## Font source and license

- Source: keshikan/DSEG, release v0.46, DSEG7Classic-Bold.woff2.
- Asset: `src/assets/fonts/dseg7-classic-bold.woff2`.
- License: SIL Open Font License 1.1, distributed unchanged in
  `src/assets/fonts/dseg-license.txt`.
- Font declaration and shared display styles: `src/index.css`.
