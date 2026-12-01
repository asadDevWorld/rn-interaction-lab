import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { Icon, useHaptic, useLatest, type HapticsHandler } from '../shared';
import { colors, radius, space, type } from '../theme';

/** Which part of the cycle the timer is in. */
export type FocusTimerMode = 'focus' | 'break';
type Mode = FocusTimerMode;
const FOCUS_COLOR = '#F97362';
const BREAK_COLOR = colors.teal;

function format(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface FocusTimerProps {
  /** Length of a focus session in minutes. */
  focusMinutes?: number;
  /** Length of a break in minutes. */
  breakMinutes?: number;
  /** Shows the "Fast demo" switch that runs the clock 60 times faster. */
  showFastToggle?: boolean;
  /** Called when the timer switches between focus and break, with the new mode. */
  onPhaseChange?: (mode: FocusTimerMode) => void;
  /** Called when a focus session runs out, with the number of sessions done so far. */
  onSessionComplete?: (sessions: number) => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

/** A Pomodoro-style ring timer that alternates focus sessions and breaks. */
export function FocusTimer({
  focusMinutes = 25,
  breakMinutes = 5,
  showFastToggle = true,
  onPhaseChange,
  onSessionComplete,
  haptics,
  style,
}: FocusTimerProps) {
  const haptic = useHaptic(haptics);
  const LENGTH = useMemo<Record<Mode, number>>(
    () => ({
      focus: focusMinutes * 60 * 1000,
      break: breakMinutes * 60 * 1000,
    }),
    [focusMinutes, breakMinutes]
  );
  const { width, height } = useWindowDimensions();
  const ring = Math.min(width - space.xl * 2, height * 0.42, 340);
  const stroke = Math.max(12, ring * 0.06);

  const [mode, setMode] = useState<Mode>('focus');
  const [remaining, setRemaining] = useState(LENGTH.focus);
  const [running, setRunning] = useState(false);
  const [fast, setFast] = useState(false);
  const [sessions, setSessions] = useState(0);

  // Wall-clock anchor for the running segment, so ticks never drift.
  const anchor = useRef({ at: 0, remaining: LENGTH.focus });
  const progress = useSharedValue(0);
  const tint = useSharedValue(0);
  const speed = fast ? 60 : 1;
  const sessionsRef = useRef(0);
  const phaseChanged = useLatest((next: Mode, finishedFocus: boolean) => {
    if (finishedFocus) {
      sessionsRef.current += 1;
      onSessionComplete?.(sessionsRef.current);
    }
    onPhaseChange?.(next);
  });

  // Ring animates on the UI thread from the current point to the end of the session.
  useEffect(() => {
    anchor.current = { at: Date.now(), remaining };
    if (!running) {
      return;
    }
    progress.value = 1 - remaining / LENGTH[mode];
    progress.value = withTiming(1, {
      duration: remaining / speed,
      easing: Easing.linear,
    });
    // Deliberately not keyed on `remaining`: re-anchor only when run state, speed or mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, speed, mode]);

  useEffect(() => {
    if (!running) {
      return;
    }
    const id = setInterval(() => {
      const left =
        anchor.current.remaining - (Date.now() - anchor.current.at) * speed;
      if (left > 0) {
        setRemaining(left);
        return;
      }
      const next: Mode = mode === 'focus' ? 'break' : 'focus';
      if (mode === 'focus') {
        setSessions((n) => n + 1);
      }
      haptic.success();
      phaseChanged(next, mode === 'focus');
      tint.value = withTiming(next === 'break' ? 1 : 0, { duration: 600 });
      progress.value = 0;
      setRemaining(LENGTH[next]);
      setMode(next);
    }, 100);
    return () => clearInterval(id);
  }, [running, speed, mode, tint, progress, LENGTH, haptic, phaseChanged]);

  const toggle = () => {
    haptic.select();
    if (running) {
      cancelAnimation(progress);
    }
    setRunning(!running);
  };

  const reset = () => {
    haptic.medium();
    setRunning(false);
    if (mode !== 'focus') {
      onPhaseChange?.('focus');
    }
    setMode('focus');
    setRemaining(LENGTH.focus);
    tint.value = withTiming(0, { duration: 400 });
    progress.value = withTiming(0, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
    });
  };

  const arc = useMemo(
    () =>
      Skia.PathBuilder.Make()
        .addArc(
          Skia.XYWHRect(stroke / 2, stroke / 2, ring - stroke, ring - stroke),
          -90,
          360
        )
        .build(),
    [ring, stroke]
  );
  const ringColor = useDerivedValue(() =>
    interpolateColor(tint.value, [0, 1], [FOCUS_COLOR, BREAK_COLOR])
  );
  const glowStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      tint.value,
      [0, 1],
      ['rgba(249,115,98,0.12)', 'rgba(20,184,166,0.12)']
    ),
  }));

  return (
    <View style={[styles.root, style]}>
      <View style={{ width: ring, height: ring }}>
        <Animated.View
          style={[styles.glow, { borderRadius: ring / 2 }, glowStyle]}
        />
        <Canvas style={StyleSheet.absoluteFill}>
          <Path
            path={arc}
            style="stroke"
            strokeWidth={stroke}
            color={colors.surfaceRaised}
          />
          <Path
            path={arc}
            style="stroke"
            strokeWidth={stroke}
            strokeCap="round"
            color={ringColor}
            start={0}
            end={progress}
          />
        </Canvas>
        <View
          style={styles.center}
          accessible
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${mode === 'focus' ? 'Focus' : 'Break'}, ${format(remaining)} left`}
        >
          <Text style={styles.mode}>
            {mode === 'focus' ? 'Focus' : 'Break'}
          </Text>
          <Text style={[styles.time, { fontSize: ring * 0.22 }]}>
            {format(remaining)}
          </Text>
          <Text style={styles.sessions}>
            {sessions} {sessions === 1 ? 'session' : 'sessions'} done
          </Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Pressable
          onPress={reset}
          style={styles.secondary}
          accessibilityRole="button"
          accessibilityLabel="Reset timer"
        >
          <Icon name="replay" size={26} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={toggle}
          style={[
            styles.primary,
            { backgroundColor: mode === 'focus' ? FOCUS_COLOR : BREAK_COLOR },
          ]}
          accessibilityRole="button"
          accessibilityLabel={running ? 'Pause' : 'Start'}
        >
          <Icon
            name={running ? 'pause' : 'play-arrow'}
            size={34}
            color={colors.bg}
          />
        </Pressable>
        <View style={styles.placeholder} />
      </View>

      {showFastToggle ? (
        <View style={styles.fastRow}>
          <View>
            <Text style={styles.fastTitle}>Fast demo</Text>
            <Text style={styles.fastSub}>Runs the clock 60 times faster</Text>
          </View>
          <Switch
            value={fast}
            onValueChange={(v) => {
              haptic.select();
              setFast(v);
            }}
            trackColor={{ true: colors.accent, false: colors.surfaceRaised }}
            accessibilityLabel="Fast demo mode"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    gap: space.xl,
  },
  glow: {
    position: 'absolute',
    top: '12%',
    left: '12%',
    right: '12%',
    bottom: '12%',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mode: {
    ...type.caption,
    textTransform: 'uppercase',
    letterSpacing: 2,
    fontWeight: '700',
  },
  time: { ...type.title, fontVariant: ['tabular-nums'], letterSpacing: -1 },
  sessions: { ...type.caption },
  controls: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  primary: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondary: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  placeholder: { width: 56, height: 56 },
  fastRow: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  fastTitle: { ...type.body, fontWeight: '600' },
  fastSub: { ...type.caption },
});
