import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type EntryExitAnimationFunction,
} from 'react-native-reanimated';
import { Hint, Icon, Stage, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space } from '../theme';

const MIN = 0;
const MAX = 12;
const DIGIT_H = 56;
const ROLL = { damping: 16, stiffness: 240 };

function StepButton({
  icon,
  label,
  disabled,
  onStep,
  onHoldStart,
  onHoldEnd,
}: {
  icon: 'add' | 'remove';
  label: string;
  disabled: boolean;
  onStep: () => void;
  onHoldStart: () => void;
  onHoldEnd: () => void;
}) {
  return (
    <Pressable
      onPress={onStep}
      onLongPress={onHoldStart}
      onPressOut={onHoldEnd}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.step,
        disabled && styles.stepDisabled,
        pressed && !disabled && styles.stepPressed,
      ]}
    >
      <Icon
        name={icon}
        size={26}
        color={disabled ? colors.textFaint : colors.text}
      />
    </Pressable>
  );
}

export interface NumberStepperProps {
  initialValue?: number;
  min?: number;
  max?: number;
  title?: string;
  subtitle?: string;
  /** Accessibility label for the value, e.g. "3 guests". */
  unit?: string;
  incrementLabel?: string;
  decrementLabel?: string;
  /** Called with every new value. */
  onChange?: (value: number) => void;
  /** Called when a step is blocked by min or max. */
  onLimit?: (limit: 'min' | 'max') => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT = 'Tap or hold the buttons. Up to 12 guests per booking.';

export function NumberStepper({
  initialValue = 2,
  min = MIN,
  max = MAX,
  title = 'Guests',
  subtitle = 'Ages 13 and over',
  unit = 'guests',
  incrementLabel = 'Add guest',
  decrementLabel = 'Remove guest',
  onChange,
  onLimit,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: NumberStepperProps) {
  const haptic = useHaptic(haptics);
  const [value, setValue] = useState(initialValue);
  const valueRef = useRef(initialValue);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Read inside the layout animations so the roll direction is always the latest one.
  const dir = useSharedValue(1);
  const shakeX = useSharedValue(0);

  const shake = () => {
    haptic.error();
    shakeX.value = withSequence(
      withTiming(-7, { duration: 45 }),
      withTiming(7, { duration: 55 }),
      withTiming(-4, { duration: 55 }),
      withSpring(0, { damping: 8, stiffness: 320 })
    );
  };

  /** Returns false when the limit was hit, so a hold can stop repeating. */
  const step = (delta: number): boolean => {
    const next = valueRef.current + delta;
    if (next < min || next > max) {
      shake();
      onLimit?.(next < min ? 'min' : 'max');
      return false;
    }
    dir.value = delta > 0 ? 1 : -1;
    valueRef.current = next;
    setValue(next);
    onChange?.(next);
    haptic.select();
    return true;
  };

  const stopHold = () => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  };

  const startHold = (delta: number) => {
    stopHold();
    let delay = 180;
    const tick = () => {
      if (!step(delta)) {
        holdTimer.current = null;
        return;
      }
      delay = Math.max(70, delay * 0.85);
      holdTimer.current = setTimeout(tick, delay);
    };
    tick();
  };

  useEffect(() => stopHold, []);

  const entering: EntryExitAnimationFunction = () => {
    'worklet';
    return {
      initialValues: {
        opacity: 0,
        transform: [{ translateY: dir.value * DIGIT_H }],
      },
      animations: {
        opacity: withTiming(1, { duration: 160 }),
        transform: [{ translateY: withSpring(0, ROLL) }],
      },
    };
  };
  const exiting: EntryExitAnimationFunction = () => {
    'worklet';
    return {
      initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
      animations: {
        opacity: withTiming(0, { duration: 160 }),
        transform: [{ translateY: withSpring(-dir.value * DIGIT_H, ROLL) }],
      },
    };
  };

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  return (
    <Stage style={style}>
      <View style={styles.card}>
        <View style={styles.text}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.sub}>{subtitle}</Text> : null}
        </View>
        <StepButton
          icon="remove"
          label={decrementLabel}
          disabled={value <= min}
          onStep={() => step(-1)}
          onHoldStart={() => startHold(-1)}
          onHoldEnd={stopHold}
        />
        <Animated.View
          style={[styles.window, shakeStyle]}
          accessibilityRole="text"
          accessibilityLabel={`${value} ${unit}`}
          accessibilityLiveRegion="polite"
        >
          <Animated.Text
            key={value}
            entering={entering}
            exiting={exiting}
            style={styles.digit}
          >
            {value}
          </Animated.Text>
        </Animated.View>
        <StepButton
          icon="add"
          label={incrementLabel}
          disabled={value >= max}
          onStep={() => step(1)}
          onHoldStart={() => startHold(1)}
          onHoldEnd={stopHold}
        />
      </View>
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: { flex: 1 },
  title: { fontSize: 18, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  step: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.textFaint,
  },
  stepPressed: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  stepDisabled: { opacity: 0.4, borderColor: colors.border },
  window: {
    width: 52,
    height: DIGIT_H,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  digit: {
    position: 'absolute',
    width: 52,
    textAlign: 'center',
    fontSize: 34,
    lineHeight: DIGIT_H,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
});
