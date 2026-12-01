# Interaction Lab

42 small React Native interactions in one app: buttons that morph and burst, inputs that roll and draw, text that types itself, lists you swipe, stack and drag-select, overlays that grow out of a dot or a button, charts you scrub, a circular theme reveal, and Skia effects like a reactive dot grid, frosted orbs and shader image transitions. Each one is a single, self-contained file written from scratch with Reanimated 4, Gesture Handler 3 and React Native Skia.



https://github.com/user-attachments/assets/c67e2081-19d2-4834-9e1d-d90eb5b093f7



_Demo recorded on the iOS Simulator: [docs/demo.mp4](docs/demo.mp4)._

## Run it

```bash
npm install
npx expo start
```

Expo SDK 58, React Native 0.88, Reanimated 4, Gesture Handler 3 (hook API), React Native Skia 2, expo-haptics, expo-blur. Runs in Expo Go.

Open one interaction directly with a deep link ending in `/lab/<id>`, for example `exp://<your-ip>:8081/--/lab/dot-grid` in Expo Go.

## What is inside

| Group | Interactions (id) |
|---|---|
| Buttons | Loading button (`loading-button`), Split button (`split-button`), Shape morph (`shape-button`), Hold to delete (`hold-to-delete`), Like burst (`burst-button`), Record button (`record-button`) |
| Inputs | Animated checklist (`checklist`), Smooth dropdown (`smooth-dropdown`), Rolling stepper (`number-stepper`), Slide to confirm (`slide-to-confirm`), Swipe actions (`swipe-rows`), Checkout steps (`steps`) |
| Text | Rolling counter (`rolling-counter`), Card number entry (`card-number`), Staggered text reveal (`staggered-words`) |
| Lists | Reading progress (`scroll-progress`), Stories viewer (`stories`), Swipe deck (`swipe-deck`), Notification stack (`notification-stack`), Expanding cards (`expanding-list`), Drag to select (`select-grid`), Section pill (`scroll-island`), Tabs with pager (`tab-pager`) |
| Overlays | Queued popups (`popup-queue`), Button to card morph (`morph-modal`), Confirm drawer (`confirm-drawer`), Dot to sheet (`dot-sheet`) |
| Charts | Weekly bar chart (`bar-chart`), Radar chart morph (`radar-chart`), Line chart scrubbing (`line-scrub`) |
| Theme | Circular theme reveal (`theme-reveal`), Parallax onboarding (`onboarding`), Inbox empty state (`empty-state`) |
| Effects | Motion blur carousel (`motion-blur`), Paper fold (`paper-fold`), Golden spiral (`spiral`), Frosted orbs (`blur-orbs`), Reactive dot grid (`dot-grid`) |
| Utilities | Focus timer (`focus-timer`), Ruler slider (`ruler-slider`), Image transitions (`image-transitions`), Reveal on scroll (`reveal-on-scroll`) |

## How it is organised

- `App.tsx` is the shell: a grouped list, a lab screen with a header, Android back handling and the `/lab/<id>` deep link.
- `src/lab/<group folder>/` holds one file per interaction plus an `index.ts` that exports `labs: Lab[]`. `src/lab/index.ts` joins them. Adding an interaction is one file and one line.
- `src/theme.ts` has the colours, spacing, radii and spring used everywhere; `src/shared.tsx` has `Stage`, `Hint`, `useLatest` (a stable callback for worklets to call back into JS), haptics and `clamp`.

## Notes from building it

- Gesture worklets keep the callbacks they were created with, so anything they call through `runOnJS` goes through `useLatest`.
- Reading a shared value on the JS thread right after writing it can return the old value. Timers that resume from the current progress take the start value as an argument (stories) or start on the UI thread with `runOnUI` (hold to delete).
- A horizontal `ScrollView` needs `flexGrow: 0`, or it fills its parent.
- 3D transforms (`rotateX`) on small children can cut through gradient layers on iOS, so the card number digits flip with `scaleY` instead.
- A multi-line `Text` inside a one-line-high clipping view is measured as one line on iOS; the rolling counter gives its digit strip an explicit height.

## Credits

Inspired by the interaction demos by Enzo Mangano at reactiive.io. Every interaction here is implemented from scratch for this app.

## License

MIT © Asad Ali
