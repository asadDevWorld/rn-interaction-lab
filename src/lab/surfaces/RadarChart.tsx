import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Canvas, Circle, Group, Path, Skia } from '@shopify/react-native-skia';
import { interpolateColor, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { Hint, haptic } from '../../shared';
import { colors, radius, space, type } from '../../theme';

const AXES = ['Speed', 'Power', 'Range', 'Comfort', 'Safety', 'Price'];
const PRESETS = {
  A: { name: 'City commuter', color: colors.accent, values: [0.86, 0.58, 0.48, 0.9, 0.74, 0.88] },
  B: { name: 'Long-range tourer', color: colors.pink, values: [0.62, 0.92, 0.96, 0.66, 0.88, 0.42] },
} as const;
type Preset = keyof typeof PRESETS;
const RINGS = [0.25, 0.5, 0.75, 1];
const LABEL_W = 72;

function angle(i: number): number {
  'worklet';
  return -Math.PI / 2 + (i * 2 * Math.PI) / AXES.length;
}

interface VertexProps {
  i: number;
  t: SharedValue<number>;
  grow: SharedValue<number>;
  c: number;
  r: number;
  color: SharedValue<string>;
}

function Vertex({ i, t, grow, c, r, color }: VertexProps) {
  const cx = useDerivedValue(() => {
    const v = (PRESETS.A.values[i] + (PRESETS.B.values[i] - PRESETS.A.values[i]) * t.value) * grow.value;
    return c + Math.cos(angle(i)) * r * v;
  });
  const cy = useDerivedValue(() => {
    const v = (PRESETS.A.values[i] + (PRESETS.B.values[i] - PRESETS.A.values[i]) * t.value) * grow.value;
    return c + Math.sin(angle(i)) * r * v;
  });
  return (
    <Group>
      <Circle cx={cx} cy={cy} r={6} color={color} />
      <Circle cx={cx} cy={cy} r={2.5} color={colors.bg} />
    </Group>
  );
}

export function RadarChart() {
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
      AXES.forEach((_, i) => {
        const x = c + Math.cos(angle(i)) * r * f;
        const y = c + Math.sin(angle(i)) * r * f;
        if (i === 0) {
          b.moveTo(x, y);
        } else {
          b.lineTo(x, y);
        }
      });
      b.close();
    });
    AXES.forEach((_, i) => {
      b.moveTo(c, c).lineTo(c + Math.cos(angle(i)) * r, c + Math.sin(angle(i)) * r);
    });
    return b.build();
  }, [c, r]);

  const shape = useDerivedValue(() => {
    const b = Skia.PathBuilder.Make();
    for (let i = 0; i < AXES.length; i++) {
      const v = (PRESETS.A.values[i] + (PRESETS.B.values[i] - PRESETS.A.values[i]) * t.value) * grow.value;
      const x = c + Math.cos(angle(i)) * r * v;
      const y = c + Math.sin(angle(i)) * r * v;
      if (i === 0) {
        b.moveTo(x, y);
      } else {
        b.lineTo(x, y);
      }
    }
    return b.close().build();
  });
  const color = useDerivedValue(() => interpolateColor(t.value, [0, 1], [PRESETS.A.color, PRESETS.B.color]));
  const fill = useDerivedValue(() => interpolateColor(t.value, [0, 1], ['rgba(108,140,255,0.28)', 'rgba(236,72,153,0.28)']));
  const dotsOpacity = useDerivedValue(() => Math.min(1, Math.max(0, grow.value - 0.6) * 2.5));

  const choose = (p: Preset) => {
    if (p === preset) {
      return;
    }
    setPreset(p);
    haptic.light();
    t.value = withSpring(p === 'A' ? 0 : 1, { damping: 11, stiffness: 140 });
  };

  const labelR = r + 22;
  return (
    <View style={styles.root}>
      <View style={styles.segment} accessibilityRole="tablist">
        {(Object.keys(PRESETS) as Preset[]).map((p) => (
          <Pressable
            key={p}
            onPress={() => choose(p)}
            style={[styles.segBtn, p === preset && { backgroundColor: PRESETS[p].color }]}
            accessibilityRole="tab"
            accessibilityLabel={`Preset ${p}, ${PRESETS[p].name}`}
            accessibilityState={{ selected: p === preset }}
          >
            <Text style={[styles.segText, p === preset && styles.segTextActive]}>{`${p} · ${PRESETS[p].name}`}</Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.stage, { width: size + 100, height: size + 64 }]}>
        <Canvas style={{ width: size, height: size }}>
          <Path path={grid} style="stroke" strokeWidth={1} color="rgba(255,255,255,0.12)" />
          <Path path={shape} color={fill} />
          <Path path={shape} style="stroke" strokeWidth={2.5} strokeJoin="round" color={color} />
          <Group opacity={dotsOpacity}>
            {AXES.map((a, i) => (
              <Vertex key={a} i={i} t={t} grow={grow} c={c} r={r} color={color} />
            ))}
          </Group>
        </Canvas>
        {AXES.map((a, i) => {
          const x = Math.cos(angle(i)) * labelR;
          const y = Math.sin(angle(i)) * labelR;
          return (
            <View key={a} style={[styles.label, { transform: [{ translateX: x }, { translateY: y }] }]} pointerEvents="none">
              <Text style={styles.labelText}>{a}</Text>
              <Text style={styles.labelValue}>{Math.round(PRESETS[preset].values[i] * 100)}</Text>
            </View>
          );
        })}
      </View>
      <Hint>Switch between A and B to morph the shape. Scores are out of 100.</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.lg, gap: space.lg },
  segment: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', padding: 3, gap: 3, borderRadius: radius.lg, backgroundColor: colors.surface },
  segBtn: { paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.lg - 3 },
  segText: { ...type.caption, fontWeight: '600' },
  segTextActive: { color: '#fff' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', width: LABEL_W, alignItems: 'center' },
  labelText: { ...type.caption, color: colors.text, fontWeight: '600' },
  labelValue: { fontSize: 12, color: colors.textMuted, fontVariant: ['tabular-nums'] },
});
