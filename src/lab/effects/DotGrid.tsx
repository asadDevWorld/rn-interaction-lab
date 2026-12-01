import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { runOnJS, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Canvas, Picture, Skia, createPicture } from '@shopify/react-native-skia';
import { Hint, haptic, useLatest } from '../../shared';
import { space } from '../../theme';

const COLS = 14;
const ROWS = 22;
const PUSH = 26;

// RGB stops (0..1) from far to near the finger.
const FAR = [0.37, 0.39, 0.44];
const MID = [0.42, 0.55, 1.0];
const NEAR = [0.93, 0.28, 0.6];

function mixColor(f: number): Float32Array {
  'worklet';
  const a = f < 0.5 ? FAR : MID;
  const b = f < 0.5 ? MID : NEAR;
  const t = f < 0.5 ? f * 2 : (f - 0.5) * 2;
  return new Float32Array([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 1]);
}

export default function DotGrid() {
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

  const gapX = w / COLS;
  const gapY = h / ROWS;
  const baseR = Math.max(1.5, Math.min(gapX, gapY) * 0.14);
  const reach = Math.min(w, h) * 0.32;

  const picture = useDerivedValue(() =>
    createPicture((canvas) => {
      const paint = Skia.Paint();
      paint.setAntiAlias(true);
      const s = strength.value;
      const tx = touchX.value;
      const ty = touchY.value;
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const x = (col + 0.5) * gapX;
          const y = (row + 0.5) * gapY;
          const dx = x - tx;
          const dy = y - ty;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const fall = Math.exp(-((d / reach) * (d / reach)) * 2.2);
          const k = fall * s;
          paint.setColor(mixColor(Math.min(1, Math.max(0, k))));
          canvas.drawCircle(x + (dx / d) * PUSH * k, y + (dy / d) * PUSH * k, baseR * (1 + 1.8 * Math.max(0, k)), paint);
        }
      }
    }),
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  return (
    <View style={styles.root}>
      <GestureDetector gesture={pan}>
        <View collapsable={false} style={styles.area} onLayout={onLayout} accessibilityLabel="Interactive dot grid">
          {w > 0 ? (
            <Canvas style={StyleSheet.absoluteFill}>
              <Picture picture={picture} />
            </Canvas>
          ) : null}
        </View>
      </GestureDetector>
      <Hint>Touch and drag across the grid. Let go to watch the dots spring home.</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.lg, paddingBottom: space.xl, gap: space.md },
  area: { flex: 1 },
});
