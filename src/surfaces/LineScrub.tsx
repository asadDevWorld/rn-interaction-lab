import { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  Canvas,
  Circle,
  Group,
  Line,
  LinearGradient,
  Path,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  runOnJS,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  Hint,
  clamp,
  useHaptic,
  useLatest,
  type HapticsHandler,
} from '../shared';
import { colors, space, type } from '../theme';

const CHART_H = 220;
const PAD = 16;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// 30 days of a gently trending price with a little deterministic noise.
const DEFAULT_PRICES = Array.from({ length: 30 }, (_, i) => {
  const noise = Math.sin(i * 12.9898) * 43758.5453;
  const jitter = (noise - Math.floor(noise) - 0.5) * 0.34;
  return Number(
    (8.1 + i * 0.022 + Math.sin(i / 3.2) * 0.32 + jitter).toFixed(2)
  );
});
const DEFAULT_DATES = DEFAULT_PRICES.map((_, i) => {
  const d = new Date(2026, 10, 1 + i);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
});

interface Pt {
  x: number;
  y: number;
}

/** The point under the finger while scrubbing. */
export interface LineScrubPoint {
  index: number;
  value: number;
  label: string;
}

export interface LineScrubProps {
  /** The series, oldest first. Defaults to 30 days of sample prices. */
  values?: number[];
  /** One label per value (shown in the header and under the chart). */
  labels?: string[];
  /** Small line above the big number. */
  title?: string;
  /** Formats the big number. */
  formatValue?: (value: number) => string;
  /** Label shown next to the change while not scrubbing. */
  latestLabel?: string;
  /** Called with the point under the finger, and with null when the finger lifts. */
  onScrub?: (point: LineScrubPoint | null) => void;
  /** Instruction line under the chart. null hides it. */
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const dollars = (v: number) => `$${v.toFixed(2)}`;

/** A smooth Skia line chart you scrub with a finger to read any point. */
export function LineScrub({
  values: PRICES = DEFAULT_PRICES,
  labels: DATES = DEFAULT_DATES,
  title = 'Coffee beans · price per kg',
  formatValue = dollars,
  latestLabel = 'Today',
  onScrub,
  hint = 'Drag across the chart to scrub through the month. Let go to return to today.',
  haptics,
  style,
}: LineScrubProps) {
  const haptic = useHaptic(haptics);
  const [w, setW] = useState(0);
  const [idx, setIdx] = useState(-1);
  const pts = useSharedValue<Pt[]>([]);
  // `cursor` is what the canvas draws (kept while fading out); `picked` drives the header.
  const cursor = useSharedValue(-1);
  const picked = useSharedValue(-1);
  const active = useSharedValue(0);

  const points = useMemo<Pt[]>(() => {
    const min = Math.min(...PRICES);
    const max = Math.max(...PRICES);
    const step = (w - PAD * 2) / (PRICES.length - 1);
    return PRICES.map((p, i) => ({
      x: PAD + i * step,
      y: PAD + (1 - (p - min) / (max - min)) * (CHART_H - PAD * 2),
    }));
  }, [w, PRICES]);

  useEffect(() => {
    pts.value = points;
  }, [points, pts]);

  const { line, area } = useMemo(() => {
    const b = Skia.PathBuilder.Make();
    points.forEach((p, i) => {
      if (i === 0) {
        b.moveTo(p.x, p.y);
        return;
      }
      const prev = points[i - 1]!;
      const mx = (prev.x + p.x) / 2;
      b.cubicTo(mx, prev.y, mx, p.y, p.x, p.y);
    });
    const lineP = b.build();
    const a = Skia.PathBuilder.MakeFromPath(lineP);
    if (points.length > 0) {
      a.lineTo(points[points.length - 1]!.x, CHART_H)
        .lineTo(points[0]!.x, CHART_H)
        .close();
    }
    return { line: lineP, area: a.build() };
  }, [points]);

  const onIndex = useLatest((i: number) => {
    setIdx(i);
    if (i >= 0) {
      haptic.select();
      onScrub?.({ index: i, value: PRICES[i] ?? 0, label: DATES[i] ?? '' });
    } else {
      onScrub?.(null);
    }
  });

  const scrub = (x: number) => {
    'worklet';
    const list = pts.value;
    if (list.length < 2) {
      return;
    }
    const step = list[1]!.x - list[0]!.x;
    const i = clamp(Math.round((x - list[0]!.x) / step), 0, list.length - 1);
    cursor.value = i;
    if (i !== picked.value) {
      picked.value = i;
      runOnJS(onIndex)(i);
    }
  };
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      active.value = withTiming(1, { duration: 120 });
      scrub(e.x);
    },
    onUpdate: (e) => {
      'worklet';
      scrub(e.x);
    },
    onFinalize: () => {
      'worklet';
      active.value = withTiming(0, { duration: 200 });
      picked.value = -1;
      runOnJS(onIndex)(-1);
    },
  });

  const dot = useDerivedValue(() => {
    const list = pts.value;
    const i = cursor.value;
    return i >= 0 && i < list.length ? list[i]! : { x: -20, y: -20 };
  });
  const cx = useDerivedValue(() => dot.value.x);
  const cy = useDerivedValue(() => dot.value.y);
  const top = useDerivedValue(() => ({ x: dot.value.x, y: 0 }));
  const bottom = useDerivedValue(() => ({ x: dot.value.x, y: CHART_H }));

  const shown = idx >= 0 ? idx : PRICES.length - 1;
  const first = PRICES[0] ?? 0;
  const change = (((PRICES[shown] ?? 0) - first) / first) * 100;
  const up = change >= 0;
  const last = points[points.length - 1];

  return (
    <View style={[styles.root, style]}>
      <View style={styles.header} accessibilityLiveRegion="polite">
        <Text style={type.caption}>{title}</Text>
        <Text style={styles.value}>{formatValue(PRICES[shown] ?? 0)}</Text>
        <Text
          style={[
            styles.change,
            { color: up ? colors.success : colors.danger },
          ]}
        >
          {`${up ? '+' : ''}${change.toFixed(1)}% since ${DATES[0]}`}
          <Text
            style={styles.date}
          >{`  ·  ${idx >= 0 ? (DATES[idx] ?? '') : latestLabel}`}</Text>
        </Text>
      </View>
      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          style={styles.chart}
          onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
        >
          {w > 0 ? (
            <Canvas style={StyleSheet.absoluteFill}>
              <Path path={area}>
                <LinearGradient
                  start={vec(0, 0)}
                  end={vec(0, CHART_H)}
                  colors={['rgba(108,140,255,0.38)', 'rgba(108,140,255,0)']}
                />
              </Path>
              <Path
                path={line}
                style="stroke"
                strokeWidth={2.5}
                strokeCap="round"
                color={colors.accent}
              />
              {last ? (
                <Circle cx={last.x} cy={last.y} r={4} color={colors.accent} />
              ) : null}
              <Group opacity={active}>
                <Line
                  p1={top}
                  p2={bottom}
                  color="rgba(255,255,255,0.35)"
                  strokeWidth={1}
                />
                <Circle cx={cx} cy={cy} r={10} color="rgba(108,140,255,0.3)" />
                <Circle cx={cx} cy={cy} r={5.5} color="#fff" />
              </Group>
            </Canvas>
          ) : null}
        </View>
      </GestureDetector>
      <View style={styles.axis}>
        <Text style={type.caption}>{DATES[0]}</Text>
        <Text style={type.caption}>{DATES[DATES.length - 1]}</Text>
      </View>
      <Hint>{hint}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg },
  header: { gap: 2, marginBottom: space.lg },
  value: { ...type.title, fontSize: 40, fontVariant: ['tabular-nums'] },
  change: { ...type.body, fontWeight: '600', fontVariant: ['tabular-nums'] },
  date: { ...type.body, color: colors.textMuted, fontWeight: '400' },
  chart: { height: CHART_H, marginHorizontal: -PAD / 2 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
