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

Precision, inspection rules, and the timer-size setting are preserved.
The font is served locally and included in the existing PWA font
precache; no third-party font request is needed.

## Input modes

The header uses a single dropdown, shared with Settings through
`src/features/timer/input-methods.ts`, instead of segmented mode buttons.
The layouts and interaction flow are adapted from CubeDesk's manual entry,
time display, smart-device panel, and smart scramble components.
The timer stays minimal: no idle coaching, hold-to-start instructions, format
examples, or shortcut footer. Accessible input labels and actionable errors
remain available.

- **Keyboard / Touch:** hold Space or touch until green and release. Inspection follows
  Settings. Escape cancels. Interrupted touches and losing window focus while
  holding cancel rather than starting a solve.
- **Typing:** enter `12.34`, `1234` (implicit centiseconds), `1:02.34`, or `DNF`.
  The decimal-required preference still applies. Enter or Save time records
  the result. The +2 button adds a penalty to the entered raw time; the existing
  trailing `+` syntax treats the entry as the total including the penalty.
  DNF can be saved without a numeric time. Touch phones use an on-screen
  keypad rather than opening the native keyboard.
- **Smart cube:** select a supported 3x3 session and connect a physically solved
  cube. The device panel shows the live tracked state, connection, and battery
  when reported. Completed scramble moves turn green; partial double turns
  turn amber; incorrect moves show inverse corrections. Matching the scramble
  arms the timer, the next move starts it, and the solved state stops it.
  Move timestamps are retained for solve replay. Skip scramble check is an
  explicit override. Escape, leaving the mode, or disconnecting cancels an
  unfinished attempt. Recalibration and disconnect controls are unavailable
  during a solve.
- **StackMat:** connect the timer's data output to a computer audio input using
  a compatible cable/interface, select that audio input, and allow microphone
  access. An ordinary headphone-only socket cannot receive the signal.
  Audio is processed locally, never uploaded or played back. Standard StackMat
  1200-baud packets support centisecond and millisecond timers; MoYu's separate
  8000-baud protocol is not supported. Silence or unplugging cancels an attempt.
- **Smart Timer:** GAN Bluetooth timers use their own timer service, not the
  smart-cube connection. Use a Web Bluetooth browser on HTTPS or localhost,
  connect, then reset the physical timer before the first solve.

Hardware reset arms a fresh attempt; final hardware time, not browser animation,
is authoritative. Old times visible when connecting are never imported as solves.
Resetting after a solve starts inspection when enabled; StackMat's initial zero
does not. The compact Inspection action can start it explicitly. Escape cancels
without saving; reset the device before trying again. Changing input mode or
leaving the Timer page releases device connections and microphone tracks.
Hardware protocol/lifecycle owners are `hardware-timer-connection.ts`,
`gan-timer-protocol.ts`, `stackmat-decoder.ts`, and `hardware-timer-state.ts`
in `src/features/timer/`, with adjacent regression tests.

Manual entries remain intact on storage failure. Automatically timed results
show Retry save and prevent starting another solve until saved; retries reuse
the solve ID. No solve schema, settings keys, or existing records are migrated.

Bluetooth detection and timing are tested with real cube-pattern calculations,
simulated move/GATT events, and synthesized PCM through the actual audio worklet.
These do not replace physical cube, timer, cable, or browser compatibility tests.

## Font source and license

- Source: keshikan/DSEG, release v0.46, DSEG7Classic-Bold.woff2.
- Asset: `src/assets/fonts/dseg7-classic-bold.woff2`.
- License: SIL Open Font License 1.1, distributed unchanged in
  `src/assets/fonts/dseg-license.txt`.
- Font declaration and shared display styles: `src/index.css`.
