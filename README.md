# rn-interaction-lab

[![npm](https://img.shields.io/npm/v/@asaddevworld/interaction-lab)](https://www.npmjs.com/package/@asaddevworld/interaction-lab)

42 small React Native interactions in one package: buttons that morph and burst, inputs that roll and draw, text that types itself, lists you swipe, stack and drag-select, overlays that grow out of a dot or a button, charts you scrub, a circular theme reveal, and Skia effects like a reactive dot grid, frosted orbs and shader image transitions. Each one is a single, self-contained component written from scratch with Reanimated 4, Gesture Handler 3 and React Native Skia, with its content, callbacks and haptics exposed as props.



<a href="https://github.com/asadDevWorld/rn-interaction-lab/blob/main/docs/demo.mp4"><img src="https://raw.githubusercontent.com/asadDevWorld/rn-interaction-lab/main/docs/demo.gif" width="300" alt="rn-interaction-lab demo" /></a>



_Demo recorded on the iOS Simulator from the example app, shown at 2.5x speed. Full video: [docs/demo.mp4](docs/demo.mp4)._

## Install

```bash
npm install @asaddevworld/interaction-lab react-native-reanimated react-native-worklets react-native-gesture-handler @shopify/react-native-skia expo-linear-gradient @expo/vector-icons
```

With Expo:

```bash
npx expo install @asaddevworld/interaction-lab react-native-reanimated react-native-worklets react-native-gesture-handler @shopify/react-native-skia expo-linear-gradient @expo/vector-icons
```

Requires React Native 0.76 or newer, Reanimated 4, Gesture Handler 3 and Skia 2. `expo-linear-gradient` and `@expo/vector-icons` are Expo packages; in a bare React Native app run `npx install-expo-modules` once.

## Setup

Wrap the app in `GestureHandlerRootView` (most interactions are gesture driven). `InteractionLabProvider` is optional: it supplies a default haptics handler and lets you swap the icon set. Icons are drawn with Material Icons from `@expo/vector-icons` by default. The package plays no haptics on its own, so without a `haptics` handler nothing buzzes.

```tsx
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { InteractionLabProvider, type HapticEvent, type RenderIcon } from '@asaddevworld/interaction-lab';

// Optional: components use Material Icons by default. Pass renderIcon only to use a different icon set.
// Components ask for Material Icons glyph names ("check", "delete-outline", ...).
const renderIcon: RenderIcon = ({ name, size, color }) => (
  <MaterialIcons name={name as keyof typeof MaterialIcons.glyphMap} size={size} color={color} />
);

function haptics(event: HapticEvent) {
  if (event === 'success' || event === 'error') {
    Haptics.notificationAsync(event === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  } else if (event === 'select') {
    Haptics.selectionAsync();
  } else {
    Haptics.impactAsync(event === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  }
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <InteractionLabProvider renderIcon={renderIcon} haptics={haptics}>
        {/* your screens */}
      </InteractionLabProvider>
    </GestureHandlerRootView>
  );
}
```

The components are designed for a dark background (`colors.bg`, `#0B0C10`) and most fill the space they are given (`flex: 1`).

## Usage

Every component works with no props and shows the same sample content as the example app. Pass props to use your own content and to hear about results.

Buttons and inputs:

```tsx
import { HoldToDelete, NumberStepper, SlideToConfirm } from '@asaddevworld/interaction-lab';

<SlideToConfirm label="Slide to pay" doneLabel="Paid" onConfirm={pay} />

<HoldToDelete file={{ name: 'Trip photos.zip', meta: '84 MB' }} holdDuration={1500} onDelete={remove} onUndo={restore} />

<NumberStepper title="Tickets" subtitle="Max 6 per order" unit="tickets" min={1} max={6} initialValue={2} onChange={setTickets} />
```

Text and lists:

```tsx
import { RollingCounter, SwipeDeck } from '@asaddevworld/interaction-lab';

<RollingCounter initialCents={99950} label="Wallet" onChange={(cents) => save(cents)} />

<SwipeDeck
  cards={[{ id: 'lis', name: 'Lisbon', country: 'Portugal', detail: '3 nights from $420', colors: ['#F59E0B', '#EC4899'] }]}
  onSwipe={(card, direction) => (direction === 'right' ? saveTrip(card) : skipTrip(card))}
  hint={null}
/>
```

Overlays, charts and theme:

```tsx
import { BarChart, ConfirmDrawer, ThemeReveal } from '@asaddevworld/interaction-lab';

<ConfirmDrawer copy={{ title: 'Remove this device?', confirm: 'Remove' }} onConfirm={() => api.removeDevice()} />

<BarChart
  labels={['M', 'T', 'W', 'T', 'F', 'S', 'S']}
  ranges={[{ label: 'Week', caption: 'Steps this week', values: [8.2, 6.1, 9.4, 7.7, 10.2, 12.5, 4.3] }]}
  max={14}
  formatValue={(v) => `${v.toFixed(1)}k steps`}
/>

<ThemeReveal initialDark={isDark} onChange={setDark} />
```

Effects and utilities:

```tsx
import { useImage } from '@shopify/react-native-skia';
import { FocusTimer, ImageTransitions, RulerSlider } from '@asaddevworld/interaction-lab';

<RulerSlider label="Warmth" max={100} initialValue={30} onChange={setWarmth} />

<FocusTimer focusMinutes={50} breakMinutes={10} showFastToggle={false} onSessionComplete={(n) => log(n)} />

const beach = useImage(require('./beach.jpg'));
const city = useImage(require('./city.jpg'));
<ImageTransitions
  photos={[
    { title: 'Beach', place: 'North shore', image: beach },
    { title: 'City', place: 'Old town', image: city },
  ]}
/>
```

## API

### Props every component takes

| Prop | Type | Description |
|---|---|---|
| `style` | `StyleProp<ViewStyle>` | Appended to the outermost view (the `ScrollView` for scrolling components). |
| `haptics` | `(event: HapticEvent) => void` | Haptics for this component; falls back to the provider's handler. Not on `MotionBlur` and `RevealOnScroll`, which never buzz. `HapticEvent` is `'light' \| 'medium' \| 'select' \| 'success' \| 'error'`. |
| `hint` | `string \| null` | The grey instruction line under the interaction, on the components that have one. Defaults to the example text; `null` hides it. |

All other props are optional unless marked required, and default to the example content. Item types (`SwipeDeckCard`, `ChecklistItem`, `BarChartRange`, ...) are exported next to each component.

### `InteractionLabProvider`

| Prop | Type | Description |
|---|---|---|
| `renderIcon` | `({ name, size, color }) => ReactNode` | Optional. Draws an icon instead of the default Material Icons (`@expo/vector-icons`). Names are Material Icons glyph names. |
| `haptics` | `(event: HapticEvent) => void` | Default haptics handler for every component below. |

The theme tokens are exported as `colors`, `radius`, `space`, `type` and `spring`, plus the pure helpers `formatCents(cents)` and `formatExpiry(raw)`.

### Buttons

| Component | What it does | Main props |
|---|---|---|
| `LoadingButton` | Pay button that spins, then succeeds or shakes and offers a retry. | `amount`, `variants: { caption?, failsFirst? }[]`, `onPay?: () => Promise<unknown>` (reject = failure; without it a 1.4 s payment is simulated), `onSuccess`, `onError` |
| `SplitButton` | Main action plus an arrow menu; picking an action makes it the main one. | `actions: { id, label, icon, done }[]`, `initialPrimaryId`, `onAction(action)`, `onPrimaryChange(action)`, `menuLabel` |
| `ShapeButton` | Skia button that morphs circle, rounded square, triangle on each tap. | `labels: [string, string, string]`, `onChange(index, shape)` |
| `HoldToDelete` | Press and hold until the bar fills; flips to Deleted with Undo. | `file: { name, meta? } \| null`, `holdDuration = 1200`, `label`, `deletedLabel`, `undoLabel`, `onDelete`, `onUndo` |
| `BurstButton` | Like heart with a particle burst and a rolling count. | `initialCount = 248`, `initialLiked`, `countLabel`, `onChange(liked, count)` |
| `RecordButton` | Record button with a countdown ring and timer. | `maxDuration = 15000`, `onStart`, `onStop(durationMs)` |

### Inputs

| Component | What it does | Main props |
|---|---|---|
| `Checklist` | Task card with drawn ticks, strike-through and a progress bar. | `initialItems: { id, label, done }[]`, `title`, `allDoneLabel`, `onChange(items)`, `onComplete` |
| `SmoothDropdown` | Select field that opens with staggered options. | `options: { id, label, detail?, note? }[]`, `label`, `placeholder`, `emptyNote`, `initialSelectedId`, `onSelect(option)` |
| `NumberStepper` | Plus/minus with a rolling digit, hold to repeat and a shake at the limits. | `initialValue = 2`, `min = 0`, `max = 12`, `title`, `subtitle`, `unit`, `incrementLabel`, `decrementLabel`, `onChange(value)`, `onLimit('min' \| 'max')` |
| `SlideToConfirm` | Drag the knob to the end to confirm, with a shimmering Skia label. | `label`, `doneLabel`, `resetLabel: string \| null`, `onConfirm`, `onReset` |
| `SwipeRows` | Task list: swipe right to toggle done, left to delete. | `initialItems: { id, title, meta?, done }[]`, `onToggle(item)`, `onDelete(item)`, `onChange(items)`, `doneLabel`, `undoLabel`, `deleteLabel`, `emptyLabel`, `restoreLabel` |
| `Steps` | Step indicator with a filling track and sliding cards. | `steps: { label, title, body }[]` (at least 2; the last is the done page), `backLabel`, `nextLabel`, `finishLabel`, `restartLabel`, `onStepChange(index)`, `onComplete` |

### Text

| Component | What it does | Main props |
|---|---|---|
| `RollingCounter` | Balance whose digits roll into place, with +, - and Random buttons. | `initialCents = 1248050`, `label`, `format(cents)`, `onChange(cents)` |
| `CardNumber` | Card preview where each digit flips on as you type; tier colour from the first digit. | `tiers: Record<string, { label, color }>`, `defaultTier`, `onChange(card)`, `onComplete(card)` |
| `StaggeredWords` | Headline rises word by word, then a paragraph types itself. | `kicker`, `headline`, `paragraph`, `speeds: { label, word, letter }[]`, `initialSpeedIndex = 1` |

### Lists

| Component | What it does | Main props |
|---|---|---|
| `ScrollProgress` | Article with a reading bar, a title that docks and back to top. | `title`, `kicker`, `sections: { heading, body }[]`, `footer`, `onHalfway(past)` |
| `Stories` | Story rings that open a viewer: tap to skip, hold to pause, swipe down to close. | `people: { name, initials, color, posted, slides: { colors, caption }[] }[]`, `slideDuration = 4000`, `onOpen(person, index)`, `onSeen(person, index)`, `onClose` |
| `SwipeDeck` | Card deck: fling right to save, left to skip. | `cards: { id, name, country, detail, colors }[]`, `onSwipe(card, direction)`, `onEmpty`, `onReset`, `emptyTitle` |
| `NotificationStack` | Stack that fans out on tap; swipe one away to dismiss. | `notifications: NotificationStackItem[]`, `title`, `onDismiss(item)`, `onExpandedChange(expanded)`, `onRestore` |
| `ExpandingList` | FAQ cards; one opens at a time while the rest make room. | `items: { question, answer }[]`, `title`, `caption`, `footer`, `initialOpenIndex = 0`, `onToggle(openIndex)` |
| `SelectGrid` | Photo grid: long press, then drag to select a range. | `tiles: [string, string][]`, `count`, `columns = 4`, `renderTile(index, size)`, `title`, `idleHint`, `onSelectionChange(indexes)` |
| `ScrollIsland` | Feed with a floating pill that morphs to the current section; tap it to jump. | `sections: { title, items: { icon, title, meta }[] }[]`, `onSectionChange(index)` |
| `TabPager` | Tabs over a swipeable pager with a sliding underline. | `pages: { title, content: ReactNode }[]`, `onChange(index)` |

### Overlays

| Component | What it does | Main props |
|---|---|---|
| `PopupQueue` | Popups wait their turn and show one at a time; swipe up to dismiss. | `messages: Record<'success' \| 'error' \| 'info', [title, body][]>`, `duration = 2500`, `onShow(popup)`, `onDismiss(popup)` |
| `MorphModal` | Corner button grows into a note card. | `initialNotes: { id, text }[]`, `heading`, `label`, `placeholder`, `onSave(text)` |
| `ConfirmDrawer` | Confirm drawer you can drag or fling away, with loading and done states. | `copy: Partial<ConfirmDrawerCopy>`, `onConfirm?: () => Promise<void> \| void` (spinner until it resolves), `onCancel` |
| `DotSheet` | Glowing dot grows into a menu sheet. | `items: { icon, label, done }[]`, `sheetTitle`, `title`, `subtitle`, `onSelect(item)` |

### Charts

| Component | What it does | Main props |
|---|---|---|
| `BarChart` | Bars grow in; tap or drag to scrub, switch ranges. | `ranges: { label, caption, values, summary? }[]`, `labels`, `max = 16`, `formatValue`, `onSelect(index, value)`, `onRangeChange(index, range)` |
| `RadarChart` | Skia radar that springs between two presets. | `axes`, `presets: { A, B }` (each `{ name, color, fill, values }`, values 0 to 1), `onChange(key, preset)` |
| `LineScrub` | Smooth line chart you scrub with a finger. | `values`, `labels`, `title`, `formatValue`, `latestLabel`, `onScrub(point \| null)` |

### Theme

| Component | What it does | Main props |
|---|---|---|
| `ThemeReveal` | Settings card; the sun/moon toggle reveals the other theme in a growing circle. | `initialDark`, `onChange(dark)`, `title`, `profile: { initials, name, subtitle }`, `lightPalette`, `darkPalette` |
| `Onboarding` | Pages with parallax layers, a stretching dot indicator and a colour-shifting button. | `pages: { title, body, color, shapes }[]`, `onPageChange(index)`, `onFinish`, `doneTitle: string \| null`, `nextLabel`, `finishLabel`, `skipLabel`, `replayLabel` |
| `EmptyState` | Inbox empty state with a floating envelope; Refresh springs a list in. | `messages: EmptyStateMessage[]`, `onRefresh?: () => Promise<void> \| void`, `onClear`, `title`, `message`, `listTitle` |

### Effects

| Component | What it does | Main props |
|---|---|---|
| `MotionBlur` | Carousel whose cards stretch and smear with scroll speed. | `trips: { city, detail, nights, color, icon }[]` |
| `PaperFold` | Three-panel trail map that folds like paper. | `title`, `subtitle`, `stats: { label, value }[]`, `onToggle(folded)` |
| `Spiral` | Showcase: breathing golden-angle dot spiral with an angle slider. | `dots = 300`, `initialAngle = 137.508`, `gradient`, `onAngleChange(angle)` |
| `BlurOrbs` | Showcase: glowing orbs behind a frosted card; drag to pull the nearest. | `title`, `subtitle`, `icon`, `orbColors` |
| `DotGrid` | Showcase: dots swell and push away from your finger. | `columns = 14`, `rows = 22` |

### Utilities

| Component | What it does | Main props |
|---|---|---|
| `FocusTimer` | Ring timer that alternates focus sessions and breaks. | `focusMinutes = 25`, `breakMinutes = 5`, `showFastToggle = true`, `onPhaseChange(mode)`, `onSessionComplete(sessions)` |
| `RulerSlider` | Ruler you drag or fling to pick a whole number, with a live filter preview. | `initialValue = 50`, `max = 100`, `label`, `showPreview = true`, `onChange(value)` |
| `ImageTransitions` | Photo frame that moves to the next photo with a Fade, Wipe, Circle or Pixelate shader. | `photos` (**required**): `{ title, place, image }[]`, where `image` is an `SkImage` (drawn with cover fit), `null`, or `(width, height, scale) => SkImage \| null`; `initialMode`, `modes`, `duration = 1000`, `onChange(index)` |
| `RevealOnScroll` | Two or three column feed whose cards rise in and shrink away. | `stories: { topic, title, minutes, icon, tint }[]` |

### Showcases and limits

- `Spiral`, `BlurOrbs` and `DotGrid` are visual showcases: they take a few knobs but no real content. The route drawing in `PaperFold`, the colour stops in `DotGrid`, the landscape preview in `RulerSlider` and the Notifications, Autoplay and Text size rows in `ThemeReveal` are built in.
- `ImageTransitions` uses the first 4 photos; with fewer, they repeat. `RadarChart` always morphs between exactly two presets. `Onboarding` places its illustration shapes in a fixed 260 x 220 box.
- `TabPager`'s default pages are demo content; pass your own `pages`.
- Lists are keyed by a title, name or id field, so keep those unique.

## Run the example

```bash
yarn
yarn example ios
```

The example is the original Interaction Lab app: a grouped list of all 42 interactions, a screen per interaction, Android back handling and a deep link ending in `/lab/<id>` (for example `exp://<your-ip>:8081/--/lab/dot-grid` in Expo Go). It wires icons to `@expo/vector-icons` and haptics to `expo-haptics` through `InteractionLabProvider`, and paints the `ImageTransitions` photos with Skia in `example/src/photos.ts`.

## Notes from building it

- Gesture worklets keep the callbacks they were created with, so anything they call through `runOnJS` goes through a stable "latest" callback.
- Reading a shared value on the JS thread right after writing it can return the old value. Timers that resume from the current progress take the start value as an argument (stories) or start on the UI thread with `runOnUI` (hold to delete).
- A horizontal `ScrollView` needs `flexGrow: 0`, or it fills its parent.
- 3D transforms (`rotateX`) on small children can cut through gradient layers on iOS, so the card number digits flip with `scaleY` instead.
- A multi-line `Text` inside a one-line-high clipping view is measured as one line on iOS; the rolling counter gives its digit strip an explicit height.

## Credits

Inspired by the interaction demos by Enzo Mangano at reactiive.io. Every interaction here is implemented from scratch for this package.

## License

MIT © Asad Ali
