import type { Lab } from '../types';
import RollingCounter from './rolling-counter';
import CardNumber from './card-number';
import StaggeredWords from './staggered-words';
import ScrollProgress from './scroll-progress';
import Stories from './stories';
import SwipeDeck from './swipe-deck';
import NotificationStack from './notification-stack';
import ExpandingList from './expanding-list';
import SelectGrid from './select-grid';
import ScrollIsland from './scroll-island';
import TabPager from './tab-pager';

export const labs: Lab[] = [
  { id: 'rolling-counter', title: 'Rolling counter', blurb: 'Change the balance and watch each digit roll into place.', group: 'Text', Component: RollingCounter },
  { id: 'card-number', title: 'Card number entry', blurb: 'Type a card number and see each digit flip onto the card.', group: 'Text', Component: CardNumber },
  { id: 'staggered-words', title: 'Staggered text reveal', blurb: 'Replay the headline and switch speeds.', group: 'Text', Component: StaggeredWords },
  { id: 'scroll-progress', title: 'Reading progress', blurb: 'Scroll the article: the bar fills and the title docks.', group: 'Lists', Component: ScrollProgress },
  { id: 'stories', title: 'Stories viewer', blurb: 'Open a story, tap to skip, hold to pause, swipe down to close.', group: 'Lists', Component: Stories },
  { id: 'swipe-deck', title: 'Swipe deck', blurb: 'Fling cards right to save or left to skip.', group: 'Lists', Component: SwipeDeck },
  { id: 'notification-stack', title: 'Notification stack', blurb: 'Tap the stack to fan it out, swipe one to dismiss.', group: 'Lists', Component: NotificationStack },
  { id: 'expanding-list', title: 'Expanding cards', blurb: 'Tap a question to open it while the rest make room.', group: 'Lists', Component: ExpandingList },
  { id: 'select-grid', title: 'Drag to select', blurb: 'Long press a photo, then drag across the grid.', group: 'Lists', Component: SelectGrid },
  { id: 'scroll-island', title: 'Section pill', blurb: 'Scroll the feed and watch the pill morph; tap it to jump.', group: 'Lists', Component: ScrollIsland },
  { id: 'tab-pager', title: 'Tabs with pager', blurb: 'Swipe between pages and follow the sliding underline.', group: 'Lists', Component: TabPager },
];
