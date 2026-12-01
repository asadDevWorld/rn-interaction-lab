import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Canvas, Circle, Group, Path, Skia } from '@shopify/react-native-skia';
import {
  interpolateColor,
  useDerivedValue,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { Hint, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space, type } from '../theme';

/** One shape the RadarChart can show. Values run from 0 to 1, one per axis. */
export interface RadarPreset {
  name: string;
  /** Stroke, dot and selected-tab colour. */
  color: string;
  /** Fill of the shape (use a translucent colour). */
  fill: string;
  values: number[];
}

const AXES = ['Speed', 'Power', 'Range', 'Comfort', 'Safety', 'Price'];
const PRESETS: { A: RadarPreset; B: RadarPreset } = {
  A: {
    name: 'City commuter',
    color: colors.accent,
    fill: 'rgba(108,140,255,0.28)',
    values: [0.86, 0.58, 0.48, 0.9, 0.74, 0.88],
  },
  B: {
    name: 'Long-range tourer',
    color: colors.pink,
    fill: 'rgba(236,72,153,0.28)',
    values: [0.62, 0.92, 0.96, 0.66, 0.88, 0.42],
  },
};
type Preset = 'A' | 'B';
const RINGS = [0.25, 0.5, 0.75, 1];
const LABEL_W = 72;

function angle(i: number, n: number): number {
  'worklet';
  return -Math.PI / 2 + (i * 2 * Math.PI) / n;
}

interface VertexProps {
  i: number;
  t: SharedValue<number>;
  grow: SharedValue<number>;
  c: number;
  r: number;
  color: SharedValue<string>;
  /** Preset A and B values on this axis. */
  a: number;
  b: number;
  n: number;
}

function Vertex({ i, t, grow, c, r, color, a, b, n }: VertexProps) {
  const cx = useDerivedValue(() => {
    const v = (a + (b - a) * t.value) * grow.value;
    return c + Math.cos(angle(i, n)) * r * v;
  });
  const cy = useDerivedValue(() => {
    const v = (a + (b - a) * t.value) * grow.value;
    return c + Math.sin(angle(i, n)) * r * v;
  });
  return (
    <Group>
      <Circle cx={cx} cy={cy} r={6} color={color} />
      <Circle cx={cx} cy={cy} r={2.5} color={colors.bg} />
    </Group>
  );
}

export interface RadarChartProps {
  /** Axis labels, clockwise from the top. */
  axes?: string[];
  /** The two shapes to morph between (A and B). */
  presets?: { A: RadarPreset; B: RadarPreset };
  /** Called when the user switches preset. */
  onChange?: (key: 'A' | 'B', preset: RadarPreset) => void;
  /** Instruction line under the chart. null hides it. */
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

/** A Skia radar chart that springs between two presets with a wobble. */
export function RadarChart({
  axes = AXES,
  presets = PRESETS,
  onChange,
  hint = 'Switch between A and B to morph the shape. Scores are out of 100.',
  haptics,
  style,
}: RadarChartProps) {
  const haptic = useHaptic(haptics);
  const n = axes.length;
  const A = presets.A.values;
  const B = presets.B.values;
  const { width } = useWindowDimensions();
  const [preset, setPreset] = useState<Preset>('A');
  // Leave room on both sides for the axis labels.
  const size = Math.min(width - 132, 320);
  const c = size / 2;
  const r = size / 2 - 8;
  // t = 0 shows preset A, 1 shows B; the spring overshoot gives the wobble.
  const t = useSharedValue(0);
  const grow = useSharedValue(0);

  useEffect(() => {
    grow.value = withSpring(1, { damping: 14, stiffness: 120 });
  }, [grow]);

  const grid = useMemo(() => {
    const b = Skia.PathBuilder.Make();
    RINGS.forEach((f) => {
      axes.forEach((_, i) => {
        const x = c + Math.cos(angle(i, n)) * r * f;
        const y = c + Math.sin(angle(i, n)) * r * f;
        if (i === 0) {
          b.moveTo(x, y);
        } else {
          b.lineTo(x, y);
        }
      });
      b.close();
    });
    axes.forEach((_, i) => {
      b.moveTo(c, c).lineTo(
        c + Math.cos(angle(i, n)) * r,
        c + Math.sin(angle(i, n)) * r
      );
    });
    return b.build();
  }, [c, r, axes, n]);

  const shape = useDerivedValue(() => {
    const b = Skia.PathBuilder.Make();
    for (let i = 0; i < n; i++) {
      const a = A[i] ?? 0;
      const v = (a + ((B[i] ?? 0) - a) * t.value) * grow.value;
      const x = c + Math.cos(angle(i, n)) * r * v;
      const y = c + Math.sin(angle(i, n)) * r * v;
      if (i === 0) {
        b.moveTo(x, y);
      } else {
        b.lineTo(x, y);
      }
    }
    return b.close().build();
  });
  const colorA = presets.A.color;
  const colorB = presets.B.color;
  const fillA = presets.A.fill;
  const fillB = presets.B.fill;
  const color = useDerivedValue(() =>
    interpolateColor(t.value, [0, 1], [colorA, colorB])
  );
  const fill = useDerivedValue(() =>
    interpolateColor(t.value, [0, 1], [fillA, fillB])
  );
  const dotsOpacity = useDerivedValue(() =>
    Math.min(1, Math.max(0, grow.value - 0.6) * 2.5)
  );

  const choose = (p: Preset) => {
    if (p === preset) {
      return;
    }
    setPreset(p);
    haptic.light();
    onChange?.(p, presets[p]);
    t.value = withSpring(p === 'A' ? 0 : 1, { damping: 11, stiffness: 140 });
  };

  const labelR = r + 22;
  return (
    <View style={[styles.root, style]}>
      <View style={styles.segment} accessibilityRole="tablist">
        {(['A', 'B'] as Preset[]).map((p) => (
          <Pressable
            key={p}
            onPress={() => choose(p)}
            style={[
              styles.segBtn,
              p === preset && { backgroundColor: presets[p].color },
            ]}
            accessibilityRole="tab"
            accessibilityLabel={`Preset ${p}, ${presets[p].name}`}
            accessibilityState={{ selected: p === preset }}
          >
            <Text
              style={[styles.segText, p === preset && styles.segTextActive]}
            >{`${p} · ${presets[p].name}`}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.stage, { width: size + 100, height: size + 64 }]}>
        <Canvas style={{ width: size, height: size }}>
          <Path
            path={grid}
            style="stroke"
            strokeWidth={1}
            color="rgba(255,255,255,0.12)"
          />
          <Path path={shape} color={fill} />
          <Path
            path={shape}
            style="stroke"
            strokeWidth={2.5}
            strokeJoin="round"
            color={color}
          />
          <Group opacity={dotsOpacity}>
            {axes.map((label, i) => (
              <Vertex
                key={label}
                i={i}
                t={t}
                grow={grow}
                c={c}
                r={r}
                color={color}
                a={A[i] ?? 0}
                b={B[i] ?? 0}
                n={n}
              />
            ))}
          </Group>
        </Canvas>
        {axes.map((a, i) => {
          const x = Math.cos(angle(i, n)) * labelR;
          const y = Math.sin(angle(i, n)) * labelR;
          return (
            <View
              key={a}
              style={[
                styles.label,
                { transform: [{ translateX: x }, { translateY: y }] },
              ]}
              pointerEvents="none"
            >
              <Text style={styles.labelText}>{a}</Text>
              <Text style={styles.labelValue}>
                {Math.round((presets[preset].values[i] ?? 0) * 100)}
              </Text>
            </View>
          );
        })}
      </View>
      <Hint>{hint}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.lg,
    gap: space.lg,
  },
  segment: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    padding: 3,
    gap: 3,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  segBtn: {
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.lg - 3,
  },
  segText: { ...type.caption, fontWeight: '600' },
  segTextActive: { color: '#fff' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', width: LABEL_W, alignItems: 'center' },
  labelText: { ...type.caption, color: colors.text, fontWeight: '600' },
  labelValue: {
    fontSize: 12,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
