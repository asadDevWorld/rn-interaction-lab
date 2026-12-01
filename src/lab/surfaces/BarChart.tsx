import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Hint, clamp, haptic, useLatest } from '../../shared';
import { colors, radius, space, spring, type } from '../../theme';

type Range = 'Week' | 'Month';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DATA: Record<Range, number[]> = {
  Week: [5.2, 8.1, 3.4, 10.6, 6.0, 14.2, 7.5],
  Month: [6.8, 5.9, 7.4, 6.1, 4.2, 11.8, 9.6],
};
const MAX = 16;
const CHART_H = 220;
const BUBBLE_W = 64;

function Bar({ index, value, slot, selected }: { index: number; value: number; slot: number; selected: SharedValue<number> }) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = withDelay(index * 55, withSpring((value / MAX) * CHART_H, { damping: 16, stiffness: 180 }));
  }, [h, index, value]);
  const style = useAnimatedStyle(() => {
    const active = selected.value === index;
    return {
      height: Math.max(4, h.value),
      opacity: withTiming(selected.value === -1 || active ? 1 : 0.4, { duration: 160 }),
      backgroundColor: active ? colors.accent : 'rgba(108,140,255,0.55)',
    };
  });
  return (
    <View style={[styles.slot, { width: slot }]}>
      <Animated.View style={[styles.bar, { width: slot * 0.56 }, style]} />
    </View>
  );
}

export function BarChart() {
  const [range, setRange] = useState<Range>('Week');
  const [active, setActive] = useState(-1);
  const [w, setW] = useState(0);
  const selected = useSharedValue(-1);
  const bx = useSharedValue(0);
  const by = useSharedValue(0);
  const slotSv = useSharedValue(0);
  const shown = useRef(false);
  const values = DATA[range];
  const slot = w / DAYS.length;

  const onLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    slotSv.value = width / DAYS.length;
    setW(width);
  };
  const pick = useLatest((i: number) => {
    setActive(i);
    haptic.select();
  });

  useEffect(() => {
    if (active < 0 || slot === 0) {
      return;
    }
    const x = slot * active + slot / 2 - BUBBLE_W / 2;
    const y = CHART_H - (values[active] / MAX) * CHART_H - 44;
    // First appearance jumps into place; later moves glide between bars.
    bx.value = shown.current ? withSpring(x, spring) : x;
    by.value = shown.current ? withSpring(y, spring) : y;
    shown.current = true;
  }, [active, slot, values, bx, by]);

  const choose = (x: number) => {
    'worklet';
    if (slotSv.value <= 0) {
      return;
    }
    const i = clamp(Math.floor(x / slotSv.value), 0, DAYS.length - 1);
    if (i !== selected.value) {
      selected.value = i;
      runOnJS(pick)(i);
    }
  };
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      choose(e.x);
    },
    onUpdate: (e) => {
      'worklet';
      choose(e.x);
    },
  });

  const bubble = useAnimatedStyle(() => ({
    opacity: withTiming(selected.value === -1 ? 0 : 1, { duration: 150 }),
    transform: [{ translateX: bx.value }, { translateY: by.value }],
  }));

  const switchRange = (r: Range) => {
    if (r !== range) {
      setRange(r);
      haptic.light();
    }
  };
  const total = values.reduce((a, b) => a + b, 0);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={type.caption}>{range === 'Week' ? 'This week' : 'Daily average, last 30 days'}</Text>
          <Text style={type.title}>
            {range === 'Week' ? `${total.toFixed(1)} km` : `${(total / 7).toFixed(1)} km`}
          </Text>
        </View>
        <View style={styles.segment} accessibilityRole="tablist">
          {(['Week', 'Month'] as Range[]).map((r) => (
            <Pressable
              key={r}
              onPress={() => switchRange(r)}
              style={[styles.segBtn, r === range && styles.segActive]}
              accessibilityRole="tab"
              accessibilityLabel={`${r} view`}
              accessibilityState={{ selected: r === range }}
            >
              <Text style={[styles.segText, r === range && styles.segTextActive]}>{r}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <GestureDetector gesture={pan}>
        <View collapsable={false} style={styles.chart} onLayout={onLayout} accessibilityLabel="Distance per day chart">
          {[0.25, 0.5, 0.75].map((f) => (
            <View key={f} style={[styles.grid, { top: CHART_H * f }]} />
          ))}
          <View style={styles.bars}>
            {slot > 0
              ? values.map((v, i) => <Bar key={DAYS[i]} index={i} value={v} slot={slot} selected={selected} />)
              : null}
          </View>
          <Animated.View style={[styles.bubble, bubble]} pointerEvents="none">
            <Text style={styles.bubbleText}>{active >= 0 ? `${values[active].toFixed(1)} km` : ''}</Text>
          </Animated.View>
        </View>
      </GestureDetector>
      <View style={styles.labels}>
        {DAYS.map((d, i) => (
          <Text key={d} style={[styles.label, i === active && styles.labelActive]}>{d}</Text>
        ))}
      </View>
      <Hint>Tap a bar or drag across the chart. Switch between Week and Month.</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.xl, gap: space.lg, justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md, marginBottom: space.xxl },
  segment: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, backgroundColor: colors.surface },
  segBtn: { paddingVertical: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill },
  segActive: { backgroundColor: colors.surfaceRaised },
  segText: { ...type.caption, fontWeight: '600' },
  segTextActive: { color: colors.text },
  chart: { height: CHART_H },
  grid: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  bars: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'flex-end' },
  slot: { alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  bar: { borderRadius: radius.sm },
  bubble: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: BUBBLE_W,
    paddingVertical: space.xs + 2,
    borderRadius: radius.sm,
    backgroundColor: colors.text,
    alignItems: 'center',
  },
  bubbleText: { fontSize: 13, fontWeight: '700', color: colors.bg },
  labels: { flexDirection: 'row', marginTop: -space.sm },
  label: { ...type.caption, flex: 1, textAlign: 'center' },
  labelActive: { color: colors.text, fontWeight: '700' },
});
