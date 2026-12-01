import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ZoomIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Hint,
  Icon,
  Stage,
  useHaptic,
  type Haptic,
  type HapticsHandler,
} from '../shared';
import { colors, radius, space, spring } from '../theme';

type Phase = 'idle' | 'loading' | 'success' | 'paid' | 'error' | 'retry';

const HEIGHT = 56;
const LOADING_MS = 1400;

/** One button in the stack: a caption above it and whether the simulated payment fails the first time. */
export interface LoadingButtonVariant {
  caption?: string;
  /** Only used by the built-in simulation (when `onPay` is not set). */
  failsFirst?: boolean;
}

export interface LoadingButtonProps {
  /** Amount shown in the label, "Pay <amount>". */
  amount?: string;
  /** Buttons to show, each with an optional caption. */
  variants?: LoadingButtonVariant[];
  /** Does the work. Resolve for success, reject for failure. Without it the button simulates a 1.4 s payment. */
  onPay?: () => Promise<unknown>;
  /** Called when a payment succeeds. */
  onSuccess?: () => void;
  /** Called when a payment fails. */
  onError?: (error?: unknown) => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_VARIANTS: LoadingButtonVariant[] = [
  { caption: 'Succeeds', failsFirst: false },
  { caption: 'Card declined first, then succeeds', failsFirst: true },
];
const DEFAULT_HINT = 'Tap to pay. Tap "Paid" to reset.';

function Spinner() {
  const rotation = useSharedValue(0);
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 800, easing: Easing.linear }),
      -1,
      false
    );
    return () => cancelAnimation(rotation);
  }, [rotation]);
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));
  return (
    <Animated.View
      entering={FadeIn.delay(120)}
      exiting={FadeOut.duration(120)}
      style={[styles.spinner, style]}
    />
  );
}

interface PayButtonProps {
  wide: number;
  amount: string;
  failsFirst: boolean;
  haptic: Haptic;
  onPay?: () => Promise<unknown>;
  onSuccess?: () => void;
  onError?: (error?: unknown) => void;
}

function PayButton({
  wide,
  amount,
  failsFirst,
  haptic,
  onPay,
  onSuccess,
  onError,
}: PayButtonProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const failNext = useRef(failsFirst);
  const handlers = useRef({ onPay, onSuccess, onError });
  handlers.current = { onPay, onSuccess, onError };
  const width = useSharedValue(wide);
  const bg = useSharedValue<string>(colors.accent);
  const shakeX = useSharedValue(0);
  const scale = useSharedValue(1);

  // Drives the state machine forward: each phase schedules the next one.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    const collapsed =
      phase === 'loading' || phase === 'success' || phase === 'error';
    width.value = withSpring(collapsed ? HEIGHT : wide, spring);
    if (phase === 'idle' || phase === 'loading') {
      bg.value = withTiming(colors.accent, { duration: 250 });
    }
    if (phase === 'loading') {
      const pay = handlers.current.onPay;
      if (pay) {
        pay().then(
          () => {
            if (!cancelled) {
              handlers.current.onSuccess?.();
              setPhase('success');
            }
          },
          (error: unknown) => {
            if (!cancelled) {
              handlers.current.onError?.(error);
              setPhase('error');
            }
          }
        );
      } else {
        timer = setTimeout(() => {
          const fails = failNext.current;
          failNext.current = false;
          if (fails) {
            handlers.current.onError?.();
          } else {
            handlers.current.onSuccess?.();
          }
          setPhase(fails ? 'error' : 'success');
        }, LOADING_MS);
      }
    } else if (phase === 'success') {
      bg.value = withTiming(colors.success, { duration: 250 });
      haptic.success();
      timer = setTimeout(() => setPhase('paid'), 900);
    } else if (phase === 'error') {
      bg.value = withTiming(colors.danger, { duration: 200 });
      haptic.error();
      shakeX.value = withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 60 }),
        withTiming(-7, { duration: 60 }),
        withTiming(7, { duration: 60 }),
        withSpring(0, { damping: 8, stiffness: 300 })
      );
      timer = setTimeout(() => setPhase('retry'), 900);
    }
    return () => {
      cancelled = true;
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [phase, wide, width, bg, shakeX, haptic]);

  const onPress = () => {
    scale.value = withSequence(
      withTiming(0.95, { duration: 70 }),
      withSpring(1, spring)
    );
    if (phase === 'idle' || phase === 'retry') {
      haptic.light();
      setPhase('loading');
    } else if (phase === 'paid') {
      failNext.current = failsFirst;
      setPhase('idle');
    }
  };

  const style = useAnimatedStyle(() => ({
    width: width.value,
    backgroundColor: bg.value,
    transform: [{ translateX: shakeX.value }, { scale: scale.value }],
  }));

  const label =
    phase === 'paid'
      ? 'Paid'
      : phase === 'retry'
        ? 'Try again'
        : `Pay ${amount}`;
  const busy = phase === 'loading' || phase === 'success' || phase === 'error';

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
    >
      <Animated.View style={[styles.button, style]}>
        {phase === 'loading' && <Spinner />}
        {phase === 'success' && (
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <Icon name="check" size={28} color="#fff" />
          </Animated.View>
        )}
        {phase === 'error' && (
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <Icon name="close" size={28} color="#fff" />
          </Animated.View>
        )}
        {!busy && (
          <Animated.View
            key={phase}
            entering={FadeIn.delay(160)}
            style={styles.row}
          >
            {phase === 'paid' && (
              <Icon name="check-circle" size={20} color="#fff" />
            )}
            {phase === 'retry' && (
              <Icon name="refresh" size={20} color="#fff" />
            )}
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
          </Animated.View>
        )}
      </Animated.View>
    </Pressable>
  );
}

export function LoadingButton({
  amount = '$24.00',
  variants = DEFAULT_VARIANTS,
  onPay,
  onSuccess,
  onError,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: LoadingButtonProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const wide = Math.min(width - space.xl * 2, 340);
  return (
    <Stage style={style}>
      {variants.map((variant, i) => (
        <View key={i} style={styles.block}>
          {variant.caption ? (
            <Text style={styles.caption}>{variant.caption}</Text>
          ) : null}
          <PayButton
            wide={wide}
            amount={amount}
            failsFirst={variant.failsFirst ?? false}
            haptic={haptic}
            onPay={onPay}
            onSuccess={onSuccess}
            onError={onError}
          />
        </View>
      ))}
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', gap: space.sm, marginBottom: space.lg },
  caption: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textFaint,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  button: {
    height: HEIGHT,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  label: { color: '#fff', fontSize: 17, fontWeight: '700' },
  spinner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.95)',
    borderTopColor: 'transparent',
    borderRightColor: 'rgba(255,255,255,0.25)',
  },
});
