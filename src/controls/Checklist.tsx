import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { Hint, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space, type } from '../theme';

const BOX = 26;
const CHECK = Skia.PathBuilder.Make()
  .moveTo(6.5, 13.5)
  .lineTo(11, 18)
  .lineTo(19.5, 8.5)
  .build();

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ChecklistProps {
  /** Starting tasks. */
  initialItems?: ChecklistItem[];
  /** Card title. */
  title?: string;
  /** Shown when every task is done. */
  allDoneLabel?: string;
  /** Called after each toggle with the updated list. */
  onChange?: (items: ChecklistItem[]) => void;
  /** Called when the last open task is checked. */
  onComplete?: () => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT = 'Tap a task to check it off.';

const TASKS: ChecklistItem[] = [
  { id: 'dentist', label: 'Book the dentist appointment', done: true },
  { id: 'venue', label: 'Confirm the venue for Saturday', done: true },
  { id: 'passport', label: 'Renew passport photos', done: false },
  { id: 'cleaning', label: 'Pick up the dry cleaning', done: false },
  { id: 'plants', label: 'Water the balcony plants', done: false },
];

function TaskRow({
  label,
  done,
  onToggle,
}: {
  label: string;
  done: boolean;
  onToggle: () => void;
}) {
  const box = useSharedValue(done ? 1 : 0);
  const stroke = useSharedValue(done ? 1 : 0);
  const strike = useSharedValue(done ? 1 : 0);

  useEffect(() => {
    const to = done ? 1 : 0;
    box.value = withSpring(to, { damping: 14, stiffness: 260 });
    if (done) {
      // Box fills first, then the tick draws, then the label is struck through.
      stroke.value = withDelay(
        80,
        withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) })
      );
      strike.value = withDelay(
        220,
        withTiming(1, { duration: 280, easing: Easing.inOut(Easing.cubic) })
      );
    } else {
      stroke.value = withTiming(0, { duration: 140 });
      strike.value = withTiming(0, { duration: 200 });
    }
  }, [done, box, stroke, strike]);

  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      box.value,
      [0, 1],
      ['rgba(0,0,0,0)', colors.success]
    ),
    borderColor: interpolateColor(
      box.value,
      [0, 1],
      [colors.textFaint, colors.success]
    ),
    transform: [{ scale: interpolate(box.value, [0, 0.5, 1], [1, 0.86, 1]) }],
  }));
  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: strike.value }],
  }));
  const rowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(strike.value, [0, 1], [1, 0.45]),
  }));

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: done }}
    >
      <Animated.View style={[styles.row, rowStyle]}>
        <Animated.View style={[styles.box, boxStyle]}>
          <Canvas style={styles.check}>
            <Path
              path={CHECK}
              style="stroke"
              strokeWidth={2.6}
              strokeCap="round"
              strokeJoin="round"
              color="#fff"
              end={stroke}
            />
          </Canvas>
        </Animated.View>
        <View style={styles.labelWrap}>
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
          <Animated.View style={[styles.strike, lineStyle]} />
        </View>
      </Animated.View>
    </Pressable>
  );
}

export function Checklist({
  initialItems = TASKS,
  title = 'This week',
  allDoneLabel = 'All done',
  onChange,
  onComplete,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: ChecklistProps) {
  const haptic = useHaptic(haptics);
  const [tasks, setTasks] = useState(initialItems);
  const doneCount = tasks.filter((t) => t.done).length;
  const progress = useSharedValue(doneCount / tasks.length);

  useEffect(() => {
    progress.value = withSpring(doneCount / tasks.length, {
      damping: 20,
      stiffness: 180,
    });
  }, [doneCount, tasks.length, progress]);

  const toggle = (id: string) => {
    const next = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    const nextDone = next.filter((t) => t.done).length;
    if (nextDone === next.length) {
      haptic.success();
    } else {
      haptic.select();
    }
    setTasks(next);
    onChange?.(next);
    if (nextDone === next.length && doneCount !== next.length) {
      onComplete?.();
    }
  };

  const barStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  return (
    <View style={[styles.screen, style]}>
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={type.heading}>{title}</Text>
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {doneCount === tasks.length
              ? allDoneLabel
              : `${doneCount} of ${tasks.length} done`}
          </Text>
        </View>
        <View style={styles.track}>
          <Animated.View style={[styles.bar, barStyle]} />
        </View>
        {tasks.map((t) => (
          <TaskRow
            key={t.id}
            label={t.label}
            done={t.done}
            onToggle={() => toggle(t.id)}
          />
        ))}
      </View>
      <Hint>{hint}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    padding: space.xl,
    gap: space.lg,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  count: {
    fontSize: 14,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
    marginTop: space.sm,
    marginBottom: space.sm,
  },
  bar: { height: '100%', borderRadius: 2, backgroundColor: colors.success },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
  },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: 8,
    borderWidth: 2,
    overflow: 'hidden',
  },
  check: { position: 'absolute', top: -2, left: -2, width: BOX, height: BOX },
  labelWrap: { flexShrink: 1, justifyContent: 'center' },
  label: { fontSize: 16, color: colors.text },
  strike: {
    position: 'absolute',
    left: -2,
    right: -2,
    top: '50%',
    marginTop: -1,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.textMuted,
    transformOrigin: 'left center',
  },
});
