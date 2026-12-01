import { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  type DerivedValue,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Canvas,
  Circle,
  ColorMatrix,
  Group,
  LinearGradient,
  Paint,
  Path,
  Rect,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import { LinearGradient as FadeGradient } from 'expo-linear-gradient';
import {
  Hint,
  clamp,
  useHaptic,
  useLatest,
  type HapticsHandler,
} from '../shared';
import { colors, radius, space, type } from '../theme';

const STEP = 12;
const DEFAULT_HINT = 'Drag or fling the ruler. It snaps to whole numbers.';

/** Saturation + brightness matrix: 0 = washed out, 50 = original, 100 = vivid. */
function filterMatrix(v: number): number[] {
  'worklet';
  const s = v / 50;
  const b = ((v - 50) / 50) * 0.08;
  const lr = 0.2126 * (1 - s);
  const lg = 0.7152 * (1 - s);
  const lb = 0.0722 * (1 - s);
  return [
    lr + s,
    lg,
    lb,
    0,
    b,
    lr,
    lg + s,
    lb,
    0,
    b,
    lr,
    lg,
    lb + s,
    0,
    b,
    0,
    0,
    0,
    1,
    0,
  ];
}

export interface RulerSliderProps {
  /** Starting value, from 0 to `max`. */
  initialValue?: number;
  /** Largest value on the ruler. */
  max?: number;
  /** Caption above the value. */
  label?: string;
  /** Shows the landscape preview whose saturation follows the value (0 washed out, 50 original, 100 vivid). */
  showPreview?: boolean;
  /** Called with the whole-number value each time the ruler crosses a tick. */
  onChange?: (value: number) => void;
  haptics?: HapticsHandler;
  /** Instruction line under the ruler. `null` hides it. */
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
}

/** A horizontal ruler you drag or fling to pick a whole number, with a live filter preview. */
export function RulerSlider({
  initialValue = 50,
  max = 100,
  label = 'Vivid filter',
  showPreview = true,
  onChange,
  haptics,
  hint = DEFAULT_HINT,
  style,
}: RulerSliderProps) {
  const haptic = useHaptic(haptics);
  const MAX = max;
  const START = initialValue;
  const TICKS = useMemo(
    () => Array.from({ length: max + 1 }, (_, i) => i),
    [max]
  );
  const { width } = useWindowDimensions();
  const previewW = Math.min(width - space.xl * 2, 420);
  const previewH = previewW * 0.6;

  const offset = useSharedValue(-START * STEP);
  const startOffset = useSharedValue(0);
  const [value, setValue] = useState(START);
  const onTick = useLatest((n: number) => {
    setValue(n);
    haptic.light();
    onChange?.(n);
  });

  const pan = usePanGesture({
    activeOffsetX: [-4, 4],
    onActivate: () => {
      'worklet';
      startOffset.value = offset.value;
    },
    onUpdate: (e) => {
      'worklet';
      offset.value = clamp(startOffset.value + e.translationX, -MAX * STEP, 0);
    },
    onDeactivate: (e) => {
      'worklet';
      // Project where a fling would coast to, then spring onto the nearest whole tick.
      const projected = offset.value + e.velocityX * 0.22;
      const target = clamp(Math.round(projected / STEP) * STEP, -MAX * STEP, 0);
      offset.value = withSpring(target, {
        damping: 28,
        stiffness: 160,
        velocity: e.velocityX,
      });
    },
  });

  useAnimatedReaction(
    () => Math.round(clamp(-offset.value / STEP, 0, MAX)),
    (now, prev) => {
      if (prev !== null && now !== prev) {
        runOnJS(onTick)(now);
      }
    }
  );

  const rulerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: width / 2 + offset.value }],
  }));
  const matrix = useDerivedValue(() =>
    filterMatrix(clamp(-offset.value / STEP, 0, MAX))
  );

  return (
    <View style={[styles.root, style]}>
      <View style={styles.top}>
        <Text style={styles.caption}>{label}</Text>
        <Text style={styles.value} accessibilityLiveRegion="polite">
          {value}
        </Text>
        {showPreview ? (
          <Preview width={previewW} height={previewH} matrix={matrix} />
        ) : null}
      </View>

      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          style={styles.ruler}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Filter intensity"
          accessibilityValue={{ min: 0, max: MAX, now: value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const next = clamp(
              value + (e.nativeEvent.actionName === 'increment' ? 1 : -1),
              0,
              MAX
            );
            offset.value = withSpring(-next * STEP, {
              damping: 28,
              stiffness: 160,
            });
          }}
        >
          <Animated.View
            style={[styles.tickRow, { width: (MAX + 1) * STEP }, rulerStyle]}
          >
            {TICKS.map((i) => (
              <Tick key={i} i={i} />
            ))}
          </Animated.View>
          <FadeGradient
            pointerEvents="none"
            colors={[colors.bg, 'rgba(11,12,16,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.fade, { left: 0 }]}
          />
          <FadeGradient
            pointerEvents="none"
            colors={['rgba(11,12,16,0)', colors.bg]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.fade, { right: 0 }]}
          />
          <View
            pointerEvents="none"
            style={[styles.marker, { left: width / 2 - 1.5 }]}
          />
        </View>
      </GestureDetector>
      <Hint>{hint}</Hint>
    </View>
  );
}

function Tick({ i }: { i: number }) {
  const major = i % 10 === 0;
  const mid = !major && i % 5 === 0;
  return (
    <View style={[styles.tickSlot, { left: i * STEP - STEP / 2 }]}>
      <View
        style={[
          styles.tick,
          { height: major ? 34 : mid ? 22 : 14, opacity: major ? 1 : 0.55 },
        ]}
      />
      {major ? <Text style={styles.tickLabel}>{i}</Text> : null}
    </View>
  );
}

function Preview({
  width,
  height,
  matrix,
}: {
  width: number;
  height: number;
  matrix: DerivedValue<number[]>;
}) {
  const hills = Skia.Path.MakeFromSVGString(
    `M 0 ${height * 0.72} C ${width * 0.25} ${height * 0.55} ${width * 0.45} ${height * 0.8} ${width * 0.7} ${height * 0.62} S ${width} ${height * 0.6} ${width} ${height * 0.6} L ${width} ${height} L 0 ${height} Z`
  );
  const far = Skia.Path.MakeFromSVGString(
    `M 0 ${height * 0.6} L ${width * 0.22} ${height * 0.38} L ${width * 0.4} ${height * 0.55} L ${width * 0.6} ${height * 0.3} L ${width} ${height * 0.58} L ${width} ${height} L 0 ${height} Z`
  );
  return (
    <View style={[styles.preview, { width, height }]}>
      <Canvas style={{ width, height }} accessibilityLabel="Landscape preview">
        <Group
          layer={
            <Paint>
              <ColorMatrix matrix={matrix} />
            </Paint>
          }
        >
          <Rect x={0} y={0} width={width} height={height}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(0, height)}
              colors={['#3B4BA8', '#C2557A', '#F4A259']}
            />
          </Rect>
          <Circle
            cx={width * 0.68}
            cy={height * 0.42}
            r={height * 0.16}
            color="#FFD27A"
          />
          {far ? <Path path={far} color="#5B3A70" /> : null}
          {hills ? <Path path={hills} color="#1F6F5C" /> : null}
        </Group>
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    gap: space.xl,
    paddingBottom: space.xl,
  },
  top: { alignItems: 'center', gap: space.sm, paddingHorizontal: space.xl },
  caption: {
    ...type.caption,
    textTransform: 'uppercase',
    letterSpacing: 2,
    fontWeight: '700',
  },
  value: {
    ...type.title,
    fontSize: 64,
    lineHeight: 70,
    fontVariant: ['tabular-nums'],
  },
  preview: { borderRadius: radius.lg, overflow: 'hidden', marginTop: space.sm },
  ruler: { height: 84, justifyContent: 'center', overflow: 'hidden' },
  tickRow: { position: 'absolute', left: 0, top: 10, height: 64 },
  tickSlot: { position: 'absolute', top: 0, width: STEP, alignItems: 'center' },
  tick: { width: 2, borderRadius: 1, backgroundColor: colors.text },
  tickLabel: {
    ...type.caption,
    position: 'absolute',
    top: 40,
    left: (STEP - 40) / 2,
    width: 40,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  fade: { position: 'absolute', top: 0, bottom: 0, width: '22%' },
  marker: {
    position: 'absolute',
    top: 4,
    width: 3,
    height: 50,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
});
