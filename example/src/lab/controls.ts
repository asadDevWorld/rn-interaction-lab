import {
  LoadingButton,
  SplitButton,
  ShapeButton,
  HoldToDelete,
  BurstButton,
  RecordButton,
  Checklist,
  SmoothDropdown,
  NumberStepper,
  SlideToConfirm,
  SwipeRows,
  Steps,
} from '@asaddevworld/interaction-lab';
import type { Lab } from './types';

export const labs: Lab[] = [
  {
    id: 'loading-button',
    title: 'Loading button',
    blurb: 'Tap Pay: it spins, then succeeds or shakes and asks you to retry.',
    group: 'Buttons',
    Component: LoadingButton,
  },
  {
    id: 'split-button',
    title: 'Split button',
    blurb: 'Open the arrow and pick another action to make it the main one.',
    group: 'Buttons',
    Component: SplitButton,
  },
  {
    id: 'shape-button',
    title: 'Shape morph',
    blurb:
      'Tap the shape to morph between circle, rounded square and triangle.',
    group: 'Buttons',
    Component: ShapeButton,
  },
  {
    id: 'hold-to-delete',
    title: 'Hold to delete',
    blurb: 'Press and hold until the bar fills. Let go early to cancel.',
    group: 'Buttons',
    Component: HoldToDelete,
  },
  {
    id: 'burst-button',
    title: 'Like burst',
    blurb: 'Tap the heart for a particle burst. Tap again to unlike.',
    group: 'Buttons',
    Component: BurstButton,
  },
  {
    id: 'record-button',
    title: 'Record button',
    blurb: 'Tap to record up to 15 seconds, tap again to stop.',
    group: 'Buttons',
    Component: RecordButton,
  },
  {
    id: 'checklist',
    title: 'Animated checklist',
    blurb:
      'Check tasks off and watch the tick draw and the label strike through.',
    group: 'Inputs',
    Component: Checklist,
  },
  {
    id: 'smooth-dropdown',
    title: 'Smooth dropdown',
    blurb: 'Open the timezone field and pick a city.',
    group: 'Inputs',
    Component: SmoothDropdown,
  },
  {
    id: 'number-stepper',
    title: 'Rolling stepper',
    blurb: 'Tap or hold plus and minus. Push past the limits.',
    group: 'Inputs',
    Component: NumberStepper,
  },
  {
    id: 'slide-to-confirm',
    title: 'Slide to confirm',
    blurb: 'Drag the knob all the way to unlock.',
    group: 'Inputs',
    Component: SlideToConfirm,
  },
  {
    id: 'swipe-rows',
    title: 'Swipe actions',
    blurb: 'Swipe a task right to complete it, left to delete it.',
    group: 'Inputs',
    Component: SwipeRows,
  },
  {
    id: 'steps',
    title: 'Checkout steps',
    blurb: 'Step through checkout with Next and Back.',
    group: 'Inputs',
    Component: Steps,
  },
];
