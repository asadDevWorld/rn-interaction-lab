import { useEffect, useMemo, useRef, useState } from 'react';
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
  Easing,
  FadeIn,
  FadeOut,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Canvas, Group, Path, Skia, vec } from '@shopify/react-native-skia';
import {
  Hint,
  Stage,
  useHaptic,
  useLatest,
  type HapticsHandler,
} from '../shared';
import { colors, space } from '../theme';

const MAX_MS = 15000;
const STROKE = 6;

function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const tenths = Math.floor((ms % 1000) / 100);
  return `0:${String(s).padStart(2, '0')}.${tenths}`;
}

function formatMax(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export interface RecordButtonProps {
  /** Longest recording in ms; recording stops by itself at this point. */
  maxDuration?: number;
  /** Called when recording starts. */
  onStart?: () => void;
  /** Called when recording stops, with the clip length in ms. */
  onStop?: (durationMs: number) => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT = 'Tap to record up to 15 seconds.';

export function RecordButton({
  maxDuration = MAX_MS,
  onStart,
  onStop,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: RecordButtonProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const size = Math.min(width * 0.48, 190);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [lastClip, setLastClip] = useState<number | null>(null);
  const startedAt = useRef(0);
  const ring = useSharedValue(0);
  const morph = useSharedValue(0);
  const dot = useSharedValue(1);
  // Hides the round cap dot that a zero-length stroke would otherwise leave behind.
  const ringOpacity = useDerivedValue(() => (ring.value > 0.002 ? 1 : 0));

  const ringPath = useMemo(
    () =>
      Skia.PathBuilder.Make()
        .addCircle(size / 2, size / 2, size / 2 - STROKE / 2)
        .build(),
    [size]
  );

  const stop = useLatest(() => {
    if (!recording) {
      return;
    }
    const took = Math.min(Date.now() - startedAt.current, maxDuration);
    haptic.medium();
    setRecording(false);
    setLastClip(took);
    onStop?.(took);
    cancelAnimation(ring);
    ring.value = withTiming(0, {
      duration: 450,
      easing: Easing.out(Easing.cubic),
    });
    morph.value = withSpring(0, { damping: 14, stiffness: 200 });
  });

  const start = () => {
    haptic.medium();
    startedAt.current = Date.now();
    setElapsed(0);
    setRecording(true);
    onStart?.();
    morph.value = withSpring(1, { damping: 14, stiffness: 200 });
    ring.value = 0;
    // A countdown ring should move at constant speed, so this one is linear on purpose.
    ring.value = withTiming(
      1,
      { duration: maxDuration, easing: Easing.linear },
      (finished) => {
        if (finished) {
          runOnJS(stop)();
        }
      }
    );
  };

  useEffect(() => {
    if (!recording) {
      cancelAnimation(dot);
      dot.value = 1;
      return;
    }
    dot.value = withRepeat(withTiming(0.2, { duration: 600 }), -1, true);
    const id = setInterval(
      () => setElapsed(Math.min(Date.now() - startedAt.current, maxDuration)),
      100
    );
    return () => clearInterval(id);
  }, [recording, dot, maxDuration]);

  const inner = size * 0.74;
  const innerStyle = useAnimatedStyle(() => {
    const s = inner - morph.value * inner * 0.52;
    return {
      width: s,
      height: s,
      borderRadius: s / 2 - morph.value * (s / 2 - 10),
    };
  });
  const dotStyle = useAnimatedStyle(() => ({ opacity: dot.value }));

  return (
    <Stage style={style}>
      <View style={styles.timeRow}>
        {recording && (
          <Animated.View
            entering={FadeIn}
            exiting={FadeOut}
            style={[styles.dot, dotStyle]}
          />
        )}
        <Text style={styles.time}>{formatTime(elapsed)}</Text>
        <Text style={styles.max}>/ {formatMax(maxDuration)}</Text>
      </View>
      <Pressable
        onPress={recording ? stop : start}
        accessibilityRole="button"
        accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
        accessibilityState={{ selected: recording }}
        style={{ width: size, height: size }}
      >
        <Canvas style={StyleSheet.absoluteFill}>
          <Path
            path={ringPath}
            style="stroke"
            strokeWidth={STROKE}
            color="rgba(255,255,255,0.14)"
          />
          {/* Rotated so the timer starts at twelve o'clock. */}
          <Group
            origin={vec(size / 2, size / 2)}
            transform={[{ rotate: -Math.PI / 2 }]}
          >
            <Path
              path={ringPath}
              style="stroke"
              strokeWidth={STROKE}
              strokeCap="round"
              color={colors.danger}
              start={0}
              end={ring}
              opacity={ringOpacity}
            />
          </Group>
        </Canvas>
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Animated.View style={[styles.inner, innerStyle]} />
        </View>
      </Pressable>
      <View style={styles.status}>
        {recording ? (
          <Text style={styles.statusText}>Recording. Tap to stop.</Text>
        ) : lastClip !== null ? (
          <Animated.Text
            key={lastClip}
            entering={FadeIn}
            style={styles.statusText}
          >
            Clip saved, {formatTime(lastClip)}
          </Animated.Text>
        ) : (
          <Text style={styles.statusText}>Ready</Text>
        )}
      </View>
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 36,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.danger,
  },
  time: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  max: { fontSize: 15, color: colors.textFaint, fontVariant: ['tabular-nums'] },
  center: { alignItems: 'center', justifyContent: 'center' },
  inner: { backgroundColor: colors.danger },
  status: { height: 22, justifyContent: 'center' },
  statusText: { fontSize: 14, color: colors.textMuted },
});
