# interaction-lab: behaviour spec

One app holding the small interactions that do not deserve a repository each. Every screen is written from
scratch from a one-line description of the behaviour; nothing is ported from another codebase.

## Shell

- Home: title, count, and a grouped list (Buttons, Inputs, Text, Lists, Overlays, Charts, Theme, Effects,
  Utilities). Each row: title and a one-line hint of what to try.
- Lab screen: back button, title and hint in a header; the interaction fills the rest. Hardware back returns
  to the list on Android. A deep link ending in `/lab/<id>` opens one interaction directly.
- Package: each interaction is one component in `src/<group folder>/` (`controls`, `content`, `surfaces`,
  `effects`), exported by name from `src/index.tsx` with typed props. Content, callbacks and haptics are props;
  icons and haptics reach the components through `InteractionLabProvider`.
- Registry (example app): `example/src/lab/<group>.ts(x)` each export `labs: Lab[]`; `example/src/lab/index.ts`
  concatenates them. Adding an interaction is one component file, one export and one line.

## Interactions

Buttons: loading button (success and failure), split button, shape-morphing button, hold to delete,
particle burst like button, record button.

Inputs: checklist with drawn checks, smooth dropdown, rolling number stepper, slide to confirm, swipe rows
(done / delete), checkout steps.

Text: rolling counter, card number entry, staggered words and letters.

Lists: reading progress, stories viewer, swipe deck, notification stack, expanding list, drag-to-select grid,
section island, tab pager with a sliding indicator.

Overlays: popup queue, button-to-modal morph, confirm drawer, dot that expands into a sheet.

Charts: bar chart with scrubbing, radar chart morph, line chart scrub.

Theme: circular theme reveal, parallax onboarding, animated empty state.

Effects: velocity motion blur, paper fold, golden-angle spiral, blurred orbs, reactive dot grid.

Utilities: focus timer, ruler slider driving a filter, shader image transitions, reveal on scroll.

## Rules

- Animations run on the UI thread (Reanimated shared values, Skia with shared values as props).
- Haptics on meaningful moments only.
- Works from 375 pt wide phones to tablets; sizes from layout, never fixed screen widths.
- Realistic sample content, no brand names.
