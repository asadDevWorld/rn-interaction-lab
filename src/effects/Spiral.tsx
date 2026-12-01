import { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Canvas,
  Path,
  Skia,
  SweepGradient,
  vec,
} from '@shopify/react-native-skia';
import {
  Hint,
  clamp,
  useHaptic,
  useLatest,
  type Haptic,
  type HapticsHandler,
} from '../shared';
import { colors, radius, space, type } from '../theme';

const DOTS = 300;
const GOLDEN = 137.508;
const MIN_ANGLE = 90;
const MAX_ANGLE = 180;
const THUMB = 28;

const DEFAULT_COLORS = [
  colors.accent,
  colors.violet,
  colors.pink,
  colors.warning,
  colors.teal,
  colors.accent,
];
const DEFAULT_HINT =
  'Slide to change the angle between dots. Near 137.5 the golden spiral appears.';

export interface SpiralProps {
  /** Number of dots in the spiral. */
  dots?: number;
  /** Starting angle between dots, in degrees (90 to 180). */
  initialAngle?: number;
  /** Sweep gradient colours across the spiral. */
  gradient?: string[];
  /** Called with the angle (rounded to 0.1 degree) whenever the slider changes it. */
  onAngleChange?: (angle: number) => void;
  haptics?: HapticsHandler;
  /** Instruction line under the slider. `null` hides it. */
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
}

/** A slowly rotating, breathing dot spiral with a slider for the angle between dots. */
export function Spiral({
  dots = DOTS,
  initialAngle = GOLDEN,
  gradient = DEFAULT_COLORS,
  onAngleChange,
  haptics,
  hint = DEFAULT_HINT,
  style,
}: SpiralProps) {
  const haptic = useHaptic(haptics);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const size = Math.max(0, Math.min(box.w, box.h));

  const step = useSharedValue(initialAngle);
  const spin = useSharedValue(0);
  const breath = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(
      withTiming(360, { duration: 60000, easing: Easing.linear }),
      -1
    );
    breath.value = withRepeat(
      withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [spin, breath]);

  const path = useDerivedValue(() => {
    const b = Skia.PathBuilder.Make();
    if (size <= 0) {
      return b.build();
    }
    const c = size / 2;
    const scale = (c * 0.92 * (0.94 + breath.value * 0.06)) / Math.sqrt(dots);
    const stepRad = (step.value * Math.PI) / 180;
    const spinRad = (spin.value * Math.PI) / 180;
    for (let i = 1; i <= dots; i++) {
      const r = scale * Math.sqrt(i);
      const a = i * stepRad + spinRad;
      const dot = 1.2 + (i / dots) * (size / 110) * (0.85 + breath.value * 0.3);
      b.addCircle(c + Math.cos(a) * r, c + Math.sin(a) * r, dot);
    }
    return b.build();
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  };

  return (
    <View style={[styles.root, style]}>
      <View style={styles.canvasArea} onLayout={onLayout}>
        <Canvas
          style={{ width: size, height: size }}
          accessibilityLabel="Rotating spiral of dots"
        >
          <Path path={path}>
            <SweepGradient c={vec(size / 2, size / 2)} colors={gradient} />
          </Path>
        </Canvas>
      </View>
      <AngleSlider
        step={step}
        initialAngle={initialAngle}
        haptic={haptic}
        onAngleChange={onAngleChange}
      />
      <Hint>{hint}</Hint>
    </View>
  );
}

function AngleSlider({
  step,
  initialAngle,
  haptic,
  onAngleChange,
}: {
  step: SharedValue<number>;
  initialAngle: number;
  haptic: Haptic;
  onAngleChange?: (angle: number) => void;
}) {
  const [trackW, setTrackW] = useState(0);
  const [label, setLabel] = useState(initialAngle.toFixed(1));
  const start = useSharedValue(0);
  const travel = Math.max(1, trackW - THUMB);
  const setText = useLatest((v: number) => {
    setLabel(v.toFixed(1));
    onAngleChange?.(v);
  });
  const onGolden = useLatest(() => haptic.light());

  const toX = (angle: number) => {
    'worklet';
    return ((angle - MIN_ANGLE) / (MAX_ANGLE - MIN_ANGLE)) * travel;
  };

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      start.value = clamp(e.x - THUMB / 2, 0, travel);
      step.value = MIN_ANGLE + (start.value / travel) * (MAX_ANGLE - MIN_ANGLE);
    },
    onUpdate: (e) => {
      'worklet';
      const x = clamp(start.value + e.translationX, 0, travel);
      let angle = MIN_ANGLE + (x / travel) * (MAX_ANGLE - MIN_ANGLE);
      // Gentle magnet so the golden angle is easy to land on.
      if (Math.abs(angle - GOLDEN) < 0.6) {
        angle = GOLDEN;
      }
      step.value = angle;
    },
  });

  useAnimatedReaction(
    () => Math.round(step.value * 10) / 10,
    (now, prev) => {
      if (now === prev) {
        return;
      }
      runOnJS(setText)(now);
      if (now === Math.round(GOLDEN * 10) / 10) {
        runOnJS(onGolden)();
      }
    }
  );

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: toX(step.value) }],
  }));
  const fillStyle = useAnimatedStyle(() => ({
    width: toX(step.value) + THUMB / 2,
  }));

  return (
    <View style={styles.sliderBlock}>
      <View style={styles.sliderHead}>
        <Text style={styles.sliderLabel}>Angle step</Text>
        <Text style={styles.sliderValue}>{label}°</Text>
      </View>
      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          style={styles.track}
          onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Angle step"
          accessibilityValue={{ text: `${label} degrees` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const delta = e.nativeEvent.actionName === 'increment' ? 1 : -1;
            const next = clamp(
              Math.round(parseFloat(label)) + delta,
              MIN_ANGLE,
              MAX_ANGLE
            );
            step.value = next;
          }}
        >
          <View style={styles.rail} />
          <Animated.View style={[styles.fill, fillStyle]} />
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.xl, gap: space.lg },
  canvasArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sliderBlock: {
    gap: space.sm,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  sliderHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sliderLabel: { ...type.caption },
  sliderValue: { ...type.heading, fontVariant: ['tabular-nums'] },
  track: { height: 44, justifyContent: 'center' },
  rail: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
  },
  fill: {
    position: 'absolute',
    left: 0,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  thumb: {
    position: 'absolute',
    left: 0,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: colors.text,
    borderWidth: 4,
    borderColor: colors.accent,
  },
});
