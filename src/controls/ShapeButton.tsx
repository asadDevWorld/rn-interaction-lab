import { useMemo, useRef, useState } from 'react';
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
  FadeIn,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Path, Skia, type SkPath } from '@shopify/react-native-skia';
import { Hint, Icon, Stage, useHaptic, type HapticsHandler } from '../shared';
import { colors } from '../theme';

const POINTS = 96;
const SHAPES = [
  { name: 'Circle', color: colors.accent },
  { name: 'Rounded square', color: colors.teal },
  { name: 'Triangle', color: colors.pink },
] as const;

// Every shape is sampled as a radius per angle, so all three share the same verbs and point count
// and Skia can interpolate between them point by point.
function radiusAt(shape: number, angle: number, r: number): number {
  if (shape === 0) {
    return r;
  }
  if (shape === 1) {
    const n = 5;
    const c = Math.abs(Math.cos(angle)) ** n;
    const s = Math.abs(Math.sin(angle)) ** n;
    return (r * 0.92) / (c + s) ** (1 / n);
  }
  const inner = r * 0.62;
  const sector = (Math.PI * 2) / 3;
  const local =
    ((((angle + Math.PI / 2) % sector) + sector) % sector) - sector / 2;
  return Math.min(inner / Math.cos(local), r * 1.12);
}

function buildShape(shape: number, size: number): SkPath {
  const b = Skia.PathBuilder.Make();
  const c = size / 2;
  const r = size * 0.4;
  for (let i = 0; i < POINTS; i++) {
    const angle = -Math.PI / 2 + (i / POINTS) * Math.PI * 2;
    const d = radiusAt(shape, angle, r);
    const x = c + Math.cos(angle) * d;
    const y = c + Math.sin(angle) * d + (shape === 2 ? r * 0.12 : 0);
    if (i === 0) {
      b.moveTo(x, y);
    } else {
      b.lineTo(x, y);
    }
  }
  return b.close().build();
}

export type ShapeButtonShape = 'circle' | 'rounded-square' | 'triangle';

export interface ShapeButtonProps {
  /** Shape names shown under the button, in morph order: circle, rounded square, triangle. */
  labels?: [string, string, string];
  /** Called after each tap with the new shape's index (0 circle, 1 rounded square, 2 triangle). */
  onChange?: (index: number, shape: ShapeButtonShape) => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const SHAPE_KEYS: ShapeButtonShape[] = ['circle', 'rounded-square', 'triangle'];
const DEFAULT_HINT = 'Tap the shape to morph it.';

export function ShapeButton({
  labels,
  onChange,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: ShapeButtonProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const size = Math.min(width * 0.5, 200);
  const paths = useMemo(
    () => SHAPES.map((_, i) => buildShape(i, size)),
    [size]
  );
  const progress = useSharedValue(0);
  const scale = useSharedValue(1);
  const step = useRef(0);
  const [index, setIndex] = useState(0);

  // progress only ever grows; the shape pair comes from its integer part, so overshoot stays seamless.
  const path = useDerivedValue(() => {
    const p = progress.value;
    const i = Math.floor(p);
    const from = paths[((i % 3) + 3) % 3]!;
    const to = paths[(((i + 1) % 3) + 3) % 3]!;
    return to.interpolate(from, p - i) ?? from;
  });
  const color = useDerivedValue(() => {
    const p = progress.value;
    const i = Math.floor(p);
    return interpolateColor(
      p - i,
      [0, 1],
      [SHAPES[((i % 3) + 3) % 3]!.color, SHAPES[(((i + 1) % 3) + 3) % 3]!.color]
    );
  });
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const onPress = () => {
    step.current += 1;
    progress.value = withSpring(step.current, { damping: 14, stiffness: 160 });
    scale.value = withSequence(
      withTiming(0.9, { duration: 90 }),
      withSpring(1, { damping: 8, stiffness: 260 })
    );
    setIndex(step.current % 3);
    haptic.light();
    onChange?.(step.current % 3, SHAPE_KEYS[step.current % 3]!);
  };

  const icons = ['auto-awesome', 'grid-view', 'change-history'] as const;
  const name = labels?.[index] ?? SHAPES[index]!.name;

  return (
    <Stage style={style}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Shape: ${name}. Tap to morph`}
      >
        <Animated.View style={[{ width: size, height: size }, pop]}>
          <Canvas style={{ width: size, height: size }}>
            <Path path={path} color={color} />
          </Canvas>
          <View
            style={[StyleSheet.absoluteFill, styles.center]}
            pointerEvents="none"
          >
            <Animated.View
              key={index}
              entering={FadeIn.duration(220)}
              style={index === 2 ? styles.triangleIcon : undefined}
            >
              <Icon name={icons[index]!} size={size * 0.22} color="#fff" />
            </Animated.View>
          </View>
        </Animated.View>
      </Pressable>
      <Animated.View key={`label-${index}`} entering={FadeIn.duration(200)}>
        <Text style={styles.name}>{name}</Text>
      </Animated.View>
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  triangleIcon: { marginTop: 18 },
  name: { fontSize: 18, fontWeight: '700', color: colors.text },
});
