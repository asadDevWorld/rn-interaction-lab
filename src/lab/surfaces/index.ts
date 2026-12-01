import type { Lab } from '../types';
import { PopupQueue } from './PopupQueue';
import { MorphModal } from './MorphModal';
import { ConfirmDrawer } from './ConfirmDrawer';
import { DotSheet } from './DotSheet';
import { BarChart } from './BarChart';
import { RadarChart } from './RadarChart';
import { LineScrub } from './LineScrub';
import { ThemeReveal } from './ThemeReveal';
import { Onboarding } from './Onboarding';
import { EmptyState } from './EmptyState';

export const labs: Lab[] = [
  { id: 'popup-queue', title: 'Queued popups', blurb: 'Fire a few popups fast; they wait their turn. Swipe up to dismiss.', group: 'Overlays', Component: PopupQueue },
  { id: 'morph-modal', title: 'Button to card morph', blurb: 'Tap the corner button and it grows into a note card.', group: 'Overlays', Component: MorphModal },
  { id: 'confirm-drawer', title: 'Confirm drawer', blurb: 'Open the delete drawer, then drag or fling it away.', group: 'Overlays', Component: ConfirmDrawer },
  { id: 'dot-sheet', title: 'Dot to sheet', blurb: 'Tap the glowing dot to grow it into a menu sheet.', group: 'Overlays', Component: DotSheet },
  { id: 'bar-chart', title: 'Weekly bar chart', blurb: 'Drag across the bars and switch Week and Month.', group: 'Charts', Component: BarChart },
  { id: 'radar-chart', title: 'Radar chart morph', blurb: 'Switch presets to morph the radar shape.', group: 'Charts', Component: RadarChart },
  { id: 'line-scrub', title: 'Line chart scrubbing', blurb: 'Drag along the line to read any day.', group: 'Charts', Component: LineScrub },
  { id: 'theme-reveal', title: 'Circular theme reveal', blurb: 'Tap the sun to reveal the dark theme in a growing circle.', group: 'Theme', Component: ThemeReveal },
  { id: 'onboarding', title: 'Parallax onboarding', blurb: 'Swipe through the pages and watch the layers drift.', group: 'Theme', Component: Onboarding },
  { id: 'empty-state', title: 'Inbox empty state', blurb: 'Tap Refresh to fill the inbox, Clear to empty it.', group: 'Theme', Component: EmptyState },
];
