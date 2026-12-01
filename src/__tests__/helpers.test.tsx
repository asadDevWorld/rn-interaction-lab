import { describe, expect, it, jest } from '@jest/globals';
import { Pressable } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { InteractionLabProvider, formatCents, formatExpiry } from '../index';
import { clamp, useHaptic, type HapticsHandler } from '../shared';

describe('formatCents', () => {
  it('groups thousands and pads cents', () => {
    expect(formatCents(1248050)).toBe('$12,480.50');
    expect(formatCents(5)).toBe('$0.05');
    expect(formatCents(100000000)).toBe('$1,000,000.00');
  });
});

describe('formatExpiry', () => {
  it('inserts the slash after the month and drops non-digits', () => {
    expect(formatExpiry('0829')).toBe('08/29');
    expect(formatExpiry('08')).toBe('08');
    expect(formatExpiry('0a8/2-9 1')).toBe('08/29');
  });
});

describe('clamp', () => {
  it('keeps a value inside the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-3, 0, 10)).toBe(0);
    expect(clamp(42, 0, 10)).toBe(10);
  });
});

function Buzz({ haptics }: { haptics?: HapticsHandler }) {
  const haptic = useHaptic(haptics);
  return (
    <Pressable
      testID="buzz"
      onPress={() => {
        haptic.success();
      }}
    />
  );
}

describe('useHaptic', () => {
  it('forwards to the prop handler before the provider one', () => {
    const fromProvider = jest.fn();
    const fromProp = jest.fn();
    render(
      <InteractionLabProvider haptics={fromProvider}>
        <Buzz haptics={fromProp} />
      </InteractionLabProvider>
    );
    fireEvent.press(screen.getByTestId('buzz'));
    expect(fromProp).toHaveBeenCalledWith('success');
    expect(fromProvider).not.toHaveBeenCalled();
  });

  it('falls back to the provider and is silent without one', () => {
    const fromProvider = jest.fn();
    const { unmount } = render(
      <InteractionLabProvider haptics={fromProvider}>
        <Buzz />
      </InteractionLabProvider>
    );
    fireEvent.press(screen.getByTestId('buzz'));
    expect(fromProvider).toHaveBeenCalledWith('success');
    unmount();
    render(<Buzz />);
    expect(() => fireEvent.press(screen.getByTestId('buzz'))).not.toThrow();
  });
});
