import { useState } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  runOnJS,
  useDerivedValue,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Canvas,
  Picture,
  Skia,
  createPicture,
} from '@shopify/react-native-skia';
import { Hint, useHaptic, useLatest, type HapticsHandler } from '../shared';
import { space } from '../theme';

const COLS = 14;
const ROWS = 22;
const PUSH = 26;

// RGB stops (0..1) from far to near the finger.
type Rgb = [number, number, number];
const FAR: Rgb = [0.37, 0.39, 0.44];
const MID: Rgb = [0.42, 0.55, 1.0];
const NEAR: Rgb = [0.93, 0.28, 0.6];

function mixColor(f: number): Float32Array {
  'worklet';
  const a = f < 0.5 ? FAR : MID;
  const b = f < 0.5 ? MID : NEAR;
  const t = f < 0.5 ? f * 2 : (f - 0.5) * 2;
  return new Float32Array([
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    1,
  ]);
}

const DEFAULT_HINT =
  'Touch and drag across the grid. Let go to watch the dots spring home.';

export interface DotGridProps {
  /** Dots per row. */
  columns?: number;
  /** Number of rows. */
  rows?: number;
  haptics?: HapticsHandler;
  /** Instruction line under the grid. `null` hides it. */
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
}

/** A grid of dots that swell, change colour and push away from your finger. */
export function DotGrid({
  columns = COLS,
  rows = ROWS,
  haptics,
  hint = DEFAULT_HINT,
  style,
}: DotGridProps) {
  const haptic = useHaptic(haptics);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w, h } = size;
  const touchX = useSharedValue(-1000);
  const touchY = useSharedValue(-1000);
  // Strength of the finger's influence; springs back (with a little overshoot) on release.
  const strength = useSharedValue(0);
  const touched = useLatest(() => haptic.light());

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      touchX.value = e.x;
      touchY.value = e.y;
      strength.value = withSpring(1, { damping: 16, stiffness: 260 });
      runOnJS(touched)();
    },
    onUpdate: (e) => {
      'worklet';
      touchX.value = e.x;
      touchY.value = e.y;
    },
    onFinalize: () => {
      'worklet';
      strength.value = withSpring(0, { damping: 7, stiffness: 160 });
    },
  });

  const gapX = w / columns;
  const gapY = h / rows;
  const baseR = Math.max(1.5, Math.min(gapX, gapY) * 0.14);
  const reach = Math.min(w, h) * 0.32;

  const picture = useDerivedValue(() =>
    createPicture((canvas) => {
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      const s = strength.value;
      const tx = touchX.value;
      const ty = touchY.value;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const x = (col + 0.5) * gapX;
          const y = (row + 0.5) * gapY;
          const dx = x - tx;
          const dy = y - ty;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const fall = Math.exp(-((d / reach) * (d / reach)) * 2.2);
          const k = fall * s;
          paint.setColor(mixColor(Math.min(1, Math.max(0, k))));
          canvas.drawCircle(
            x + (dx / d) * PUSH * k,
            y + (dy / d) * PUSH * k,
            baseR * (1 + 1.8 * Math.max(0, k)),
            paint
          );
        }
      }
    })
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  return (
    <View style={[styles.root, style]}>
      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          style={styles.area}
          onLayout={onLayout}
          accessibilityLabel="Interactive dot grid"
        >
          {w > 0 ? (
            <Canvas style={StyleSheet.absoluteFill}>
              <Picture picture={picture} />
            </Canvas>
          ) : null}
        </View>
      </GestureDetector>
      <Hint>{hint}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.lg, paddingBottom: space.xl, gap: space.md },
  area: { flex: 1 },
});
