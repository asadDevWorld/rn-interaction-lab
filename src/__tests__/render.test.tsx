import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import type { ComponentType } from 'react';
import { act, render } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Lab from '../index';

const photos: Lab.TransitionPhoto[] = [
  { title: 'One', place: 'First place', image: null },
  { title: 'Two', place: 'Second place', image: () => null },
];

// Every public component, mounted with its defaults (ImageTransitions needs photos).
const COMPONENTS: [string, ComponentType][] = [
  ['LoadingButton', Lab.LoadingButton],
  ['SplitButton', Lab.SplitButton],
  ['ShapeButton', Lab.ShapeButton],
  ['HoldToDelete', Lab.HoldToDelete],
  ['BurstButton', Lab.BurstButton],
  ['RecordButton', Lab.RecordButton],
  ['Checklist', Lab.Checklist],
  ['SmoothDropdown', Lab.SmoothDropdown],
  ['NumberStepper', Lab.NumberStepper],
  ['SlideToConfirm', Lab.SlideToConfirm],
  ['SwipeRows', Lab.SwipeRows],
  ['Steps', Lab.Steps],
  ['RollingCounter', Lab.RollingCounter],
  ['CardNumber', Lab.CardNumber],
  ['StaggeredWords', Lab.StaggeredWords],
  ['ScrollProgress', Lab.ScrollProgress],
  ['Stories', Lab.Stories],
  ['SwipeDeck', Lab.SwipeDeck],
  ['NotificationStack', Lab.NotificationStack],
  ['ExpandingList', Lab.ExpandingList],
  ['SelectGrid', Lab.SelectGrid],
  ['ScrollIsland', Lab.ScrollIsland],
  ['TabPager', Lab.TabPager],
  ['PopupQueue', Lab.PopupQueue],
  ['MorphModal', Lab.MorphModal],
  ['ConfirmDrawer', Lab.ConfirmDrawer],
  ['DotSheet', Lab.DotSheet],
  ['BarChart', Lab.BarChart],
  ['RadarChart', Lab.RadarChart],
  ['LineScrub', Lab.LineScrub],
  ['ThemeReveal', Lab.ThemeReveal],
  ['Onboarding', Lab.Onboarding],
  ['EmptyState', Lab.EmptyState],
  ['MotionBlur', Lab.MotionBlur],
  ['PaperFold', Lab.PaperFold],
  ['Spiral', Lab.Spiral],
  ['BlurOrbs', Lab.BlurOrbs],
  ['DotGrid', Lab.DotGrid],
  ['FocusTimer', Lab.FocusTimer],
  ['RulerSlider', Lab.RulerSlider],
  ['ImageTransitions', () => <Lab.ImageTransitions photos={photos} />],
  ['RevealOnScroll', Lab.RevealOnScroll],
];

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('every interaction', () => {
  it('exports 42 components', () => {
    expect(COMPONENTS).toHaveLength(42);
    for (const [, Component] of COMPONENTS) {
      expect(typeof Component).toBe('function');
    }
  });

  it.each(COMPONENTS)('%s mounts and unmounts', (_name, Component) => {
    const renderIcon = jest.fn(() => null);
    const haptics = jest.fn();
    const { toJSON, unmount } = render(
      <GestureHandlerRootView>
        <Lab.InteractionLabProvider renderIcon={renderIcon} haptics={haptics}>
          <Component />
        </Lab.InteractionLabProvider>
      </GestureHandlerRootView>
    );
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(toJSON()).toBeTruthy();
    unmount();
  });
});

describe('InteractionLabProvider', () => {
  it('draws icons through renderIcon', () => {
    const renderIcon = jest.fn(() => null);
    render(
      <GestureHandlerRootView>
        <Lab.InteractionLabProvider renderIcon={renderIcon}>
          <Lab.SlideToConfirm />
        </Lab.InteractionLabProvider>
      </GestureHandlerRootView>
    );
    expect(renderIcon).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'chevron-right', size: 30 })
    );
  });
});
