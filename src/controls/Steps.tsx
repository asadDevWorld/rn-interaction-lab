import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeInLeft,
  FadeInRight,
  ZoomIn,
  cancelAnimation,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Hint, Icon, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space, type } from '../theme';

const DOT = 34;
export interface StepItem {
  /** Short label under the dot. */
  label: string;
  title: string;
  body: string;
}

export interface StepsProps {
  /** At least two steps. The last one is the "done" page. */
  steps?: StepItem[];
  backLabel?: string;
  nextLabel?: string;
  /** Primary button text on the step before the last. */
  finishLabel?: string;
  /** Primary button text on the last step. */
  restartLabel?: string;
  /** Called with the new step index after every move. */
  onStepChange?: (index: number) => void;
  /** Called when the last step is reached. */
  onComplete?: () => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT = 'Use Next and Back to move through checkout.';

const STEPS: StepItem[] = [
  {
    label: 'Cart',
    title: 'Your cart',
    body: '3 items: linen shirt, canvas tote, ceramic mug. Subtotal $86.40.',
  },
  {
    label: 'Address',
    title: 'Delivery address',
    body: '14 Harbour Lane, Flat 2. Standard delivery, 2 to 3 days.',
  },
  {
    label: 'Payment',
    title: 'Payment',
    body: 'Card ending 0417. You will be charged $91.20 including delivery.',
  },
  {
    label: 'Done',
    title: 'Order placed',
    body: 'Thanks! A confirmation is on its way. Arrives Thursday.',
  },
];

function Pulse() {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }),
      -1,
      false
    );
    return () => cancelAnimation(p);
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - p.value),
    transform: [{ scale: 1 + p.value * 0.7 }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.pulse, style]} />;
}

function StepDot({
  index,
  step,
  last,
  progress,
}: {
  index: number;
  step: number;
  last: number;
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.value,
      [index - 0.6, index],
      [colors.surfaceRaised, colors.accent]
    ),
    borderColor: interpolateColor(
      progress.value,
      [index - 0.6, index],
      [colors.textFaint, colors.accent]
    ),
  }));
  const complete = index < step || (index === last && step === last);
  return (
    <View style={styles.dotWrap}>
      {index === step && step !== last && <Pulse />}
      <Animated.View style={[styles.dot, style]}>
        {complete ? (
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <Icon name="check" size={18} color="#fff" />
          </Animated.View>
        ) : (
          <Text style={[styles.dotNum, index <= step && styles.dotNumActive]}>
            {index + 1}
          </Text>
        )}
      </Animated.View>
    </View>
  );
}

export function Steps({
  steps = STEPS,
  backLabel = 'Back',
  nextLabel = 'Next',
  finishLabel = 'Place order',
  restartLabel = 'Start over',
  onStepChange,
  onComplete,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: StepsProps) {
  const haptic = useHaptic(haptics);
  const LAST = steps.length - 1;
  const [step, setStep] = useState(0);
  const lastDir = useRef(1);
  const progress = useSharedValue(0);
  const rowW = useSharedValue(0);

  useEffect(() => {
    progress.value = withSpring(step, { damping: 18, stiffness: 120 });
  }, [step, progress]);

  const go = (delta: number) => {
    const next =
      step === LAST && delta > 0
        ? 0
        : Math.max(0, Math.min(LAST, step + delta));
    lastDir.current = next > step ? 1 : -1;
    if (next === LAST) {
      haptic.success();
    } else {
      haptic.select();
    }
    setStep(next);
    onStepChange?.(next);
    if (next === LAST) {
      onComplete?.();
    }
  };

  const onLayout = (e: LayoutChangeEvent) => {
    rowW.value = e.nativeEvent.layout.width;
  };

  const fillStyle = useAnimatedStyle(() => ({
    width: (Math.max(0, progress.value) / LAST) * Math.max(0, rowW.value - DOT),
  }));

  const current = steps[step]!;
  const entering = lastDir.current > 0 ? FadeInRight : FadeInLeft;

  return (
    <View style={[styles.screen, style]}>
      <View style={styles.column}>
        <View style={styles.row} onLayout={onLayout}>
          <View style={styles.track} />
          <Animated.View style={[styles.fill, fillStyle]} />
          {steps.map((s, i) => (
            <StepDot
              key={s.label}
              index={i}
              step={step}
              last={LAST}
              progress={progress}
            />
          ))}
        </View>
        <View style={styles.labels}>
          {steps.map((s, i) => (
            <Text
              key={s.label}
              style={[styles.label, i === step && styles.labelActive]}
              numberOfLines={1}
            >
              {s.label}
            </Text>
          ))}
        </View>
        <Animated.View
          key={step}
          entering={entering.springify().damping(18)}
          style={styles.card}
          accessibilityLiveRegion="polite"
        >
          <Text style={type.heading}>{current.title}</Text>
          <Text style={styles.body}>{current.body}</Text>
        </Animated.View>
        <View style={styles.buttons}>
          <Pressable
            onPress={() => go(-1)}
            disabled={step === 0 || step === LAST}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            accessibilityState={{ disabled: step === 0 || step === LAST }}
            style={({ pressed }) => [
              styles.btn,
              styles.btnGhost,
              (step === 0 || step === LAST) && styles.btnDisabled,
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={styles.btnGhostText}>{backLabel}</Text>
          </Pressable>
          <Pressable
            onPress={() => go(1)}
            accessibilityRole="button"
            accessibilityLabel={
              step === LAST
                ? restartLabel
                : step === LAST - 1
                  ? finishLabel
                  : nextLabel
            }
            style={({ pressed }) => [
              styles.btn,
              styles.btnPrimary,
              pressed && styles.btnPressed,
            ]}
          >
            <Text style={styles.btnPrimaryText}>
              {step === LAST
                ? restartLabel
                : step === LAST - 1
                  ? finishLabel
                  : nextLabel}
            </Text>
          </Pressable>
        </View>
      </View>
      <Hint>{hint}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    gap: space.xl,
  },
  column: { width: '100%', maxWidth: 460, gap: space.lg },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: DOT + 16,
  },
  track: {
    position: 'absolute',
    top: (DOT + 16) / 2 - 1.5,
    left: DOT / 2,
    right: DOT / 2,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.surfaceRaised,
  },
  fill: {
    position: 'absolute',
    top: (DOT + 16) / 2 - 1.5,
    left: DOT / 2,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  dotWrap: {
    width: DOT,
    height: DOT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulse: {
    position: 'absolute',
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: colors.accent,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotNum: { fontSize: 14, fontWeight: '700', color: colors.textFaint },
  dotNumActive: { color: '#fff' },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -space.sm,
  },
  label: {
    width: 72,
    marginHorizontal: -(72 - DOT) / 2,
    textAlign: 'center',
    fontSize: 12,
    color: colors.textFaint,
  },
  labelActive: { color: colors.text, fontWeight: '700' },
  card: {
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: space.sm,
    minHeight: 110,
  },
  body: { fontSize: 15, lineHeight: 21, color: colors.textMuted },
  buttons: { flexDirection: 'row', gap: space.md },
  btn: {
    flex: 1,
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnGhost: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  btnPrimary: { backgroundColor: colors.accent },
  btnDisabled: { opacity: 0.4 },
  btnPressed: { transform: [{ scale: 0.97 }] },
  btnGhostText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  btnPrimaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
