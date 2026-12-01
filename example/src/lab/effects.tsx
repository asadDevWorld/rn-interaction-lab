import {
  MotionBlur,
  PaperFold,
  Spiral,
  BlurOrbs,
  DotGrid,
  FocusTimer,
  RulerSlider,
  ImageTransitions,
  RevealOnScroll,
} from '@asaddevworld/interaction-lab';
import type { Lab } from './types';
import { PHOTOS } from '../photos';

function ImageTransitionsDemo() {
  return <ImageTransitions photos={PHOTOS} />;
}

export const labs: Lab[] = [
  {
    id: 'motion-blur',
    title: 'Motion blur carousel',
    blurb: 'Fling the cards fast to see them stretch and smear.',
    group: 'Effects',
    Component: MotionBlur,
  },
  {
    id: 'paper-fold',
    title: 'Paper fold',
    blurb: 'Drag up or down to fold the map, or tap to toggle.',
    group: 'Effects',
    Component: PaperFold,
  },
  {
    id: 'spiral',
    title: 'Golden spiral',
    blurb: 'Slide the angle step to morph the dot spiral.',
    group: 'Effects',
    Component: Spiral,
  },
  {
    id: 'blur-orbs',
    title: 'Frosted orbs',
    blurb: 'Drag to pull the nearest glowing orb behind the glass.',
    group: 'Effects',
    Component: BlurOrbs,
  },
  {
    id: 'dot-grid',
    title: 'Reactive dot grid',
    blurb: 'Touch the grid and watch dots swell and push away.',
    group: 'Effects',
    Component: DotGrid,
  },
  {
    id: 'focus-timer',
    title: 'Focus timer',
    blurb: 'Start a session; flip on Fast to see it switch to a break.',
    group: 'Utilities',
    Component: FocusTimer,
  },
  {
    id: 'ruler-slider',
    title: 'Ruler slider',
    blurb: 'Fling the ruler to set the filter intensity.',
    group: 'Utilities',
    Component: RulerSlider,
  },
  {
    id: 'image-transitions',
    title: 'Image transitions',
    blurb: 'Pick a transition style, then tap Next.',
    group: 'Utilities',
    Component: ImageTransitionsDemo,
  },
  {
    id: 'reveal-on-scroll',
    title: 'Reveal on scroll',
    blurb: 'Scroll the feed to watch cards rise in and shrink away.',
    group: 'Utilities',
    Component: RevealOnScroll,
  },
];
