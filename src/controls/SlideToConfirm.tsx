import { useEffect, useMemo, useState } from 'react';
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
  ZoomIn,
  cancelAnimation,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Canvas,
  LinearGradient,
  Text as SkiaText,
  matchFont,
  vec,
} from '@shopify/react-native-skia';
import {
  Hint,
  Icon,
  Stage,
  clamp,
  useHaptic,
  useLatest,
  type HapticsHandler,
} from '../shared';
import { colors, radius, space, spring } from '../theme';

const TRACK_H = 64;
const PAD = 6;
const KNOB = TRACK_H - PAD * 2;
const LABEL = 'Slide to unlock';
const DEFAULT_HINT =
  'Drag the knob all the way. Let go early and it springs back.';

export interface SlideToConfirmProps {
  /** Shimmering text in the track. */
  label?: string;
  /** Text shown once confirmed. */
  doneLabel?: string;
  /** Text of the reset link under the track. Pass null to hide it. */
  resetLabel?: string | null;
  /** Called when the knob reaches the end. */
  onConfirm?: () => void;
  /** Called when the reset link is pressed. */
  onReset?: () => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

export function SlideToConfirm({
  label = LABEL,
  doneLabel = 'Unlocked',
  resetLabel = 'Lock again',
  onConfirm,
  onReset,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: SlideToConfirmProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const trackW = Math.min(width - space.xl * 2, 380);
  const maxX = trackW - KNOB - PAD * 2;
  const [done, setDone] = useState(false);
  const x = useSharedValue(0);
  const startX = useSharedValue(0);
  const shimmer = useSharedValue(0);

  const font = useMemo(
    () =>
      matchFont({ fontFamily: 'Helvetica', fontSize: 17, fontWeight: '600' }),
    []
  );
  const textW = font.measureText(label).width;
  // The label sits centred in the space to the right of the knob.
  const textX = KNOB + PAD + (trackW - KNOB - PAD - textW) / 2;
  const textY = TRACK_H / 2 + 6;

  useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }),
      -1,
      false
    );
    return () => cancelAnimation(shimmer);
  }, [shimmer]);

  const confirm = useLatest(() => {
    haptic.success();
    setDone(true);
    onConfirm?.();
  });

  const reset = () => {
    haptic.light();
    setDone(false);
    x.value = withSpring(0, spring);
    onReset?.();
  };

  const pan = usePanGesture({
    enabled: !done,
    onBegin: () => {
      'worklet';
      startX.value = x.value;
    },
    onUpdate: (e) => {
      'worklet';
      x.value = clamp(startX.value + e.translationX, 0, maxX);
    },
    onDeactivate: (e) => {
      'worklet';
      // A quick flick counts too: project a little of the release velocity.
      const projected = x.value + e.velocityX * 0.08;
      if (projected >= maxX * 0.9) {
        x.value = withSpring(maxX, {
          damping: 20,
          stiffness: 260,
          overshootClamping: true,
        });
        runOnJS(confirm)();
      } else {
        x.value = withSpring(0, { damping: 15, stiffness: 200 });
      }
    },
  });

  const gradStart = useDerivedValue(() =>
    vec(textX - 120 + shimmer.value * (textW + 240), 0)
  );
  const gradEnd = useDerivedValue(() =>
    vec(textX + shimmer.value * (textW + 240), 0)
  );
  const labelOpacity = useDerivedValue(() =>
    done ? 0 : interpolate(x.value, [0, maxX * 0.6], [1, 0], 'clamp')
  );

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  const trailStyle = useAnimatedStyle(() => ({ width: x.value + KNOB + PAD }));
  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      x.value / maxX,
      [0, 0.9, 1],
      [colors.surfaceRaised, colors.surfaceRaised, 'rgba(34,197,94,0.22)']
    ),
  }));
  const trailColor = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      x.value / maxX,
      [0, 0.9, 1],
      [colors.accentSoft, colors.accentSoft, 'rgba(34,197,94,0.45)']
    ),
  }));

  return (
    <Stage style={style}>
      <Animated.View style={[styles.track, { width: trackW }, trackStyle]}>
        <Animated.View style={[styles.trail, trailStyle, trailColor]} />
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <SkiaText
            x={textX}
            y={textY}
            text={label}
            font={font}
            opacity={labelOpacity}
          >
            <LinearGradient
              start={gradStart}
              end={gradEnd}
              colors={[colors.textFaint, '#FFFFFF', colors.textFaint]}
            />
          </SkiaText>
        </Canvas>
        {done && (
          <Animated.View
            entering={ZoomIn.springify()}
            style={styles.doneLabel}
            pointerEvents="none"
          >
            <Text style={styles.doneText}>{doneLabel}</Text>
          </Animated.View>
        )}
        <GestureDetector gesture={pan}>
          <Animated.View
            collapsable={false}
            style={[styles.knob, done && styles.knobDone, knobStyle]}
            accessibilityRole="adjustable"
            accessibilityLabel={done ? doneLabel : label}
            accessibilityState={{ checked: done }}
            accessibilityActions={[{ name: 'activate', label: 'Unlock' }]}
            onAccessibilityAction={() => {
              if (!done) {
                x.value = withSpring(maxX, spring);
                confirm();
              }
            }}
          >
            {done ? (
              <Animated.View entering={ZoomIn.springify().damping(12)}>
                <Icon name="check" size={28} color="#fff" />
              </Animated.View>
            ) : (
              <Icon name="chevron-right" size={30} color="#fff" />
            )}
          </Animated.View>
        </GestureDetector>
      </Animated.View>
      <View style={styles.footer}>
        {done && resetLabel ? (
          <Pressable
            onPress={reset}
            accessibilityRole="button"
            accessibilityLabel={resetLabel}
            hitSlop={10}
          >
            <Text style={styles.reset}>{resetLabel}</Text>
          </Pressable>
        ) : null}
      </View>
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  track: {
    height: TRACK_H,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  trail: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: radius.pill,
  },
  knob: {
    position: 'absolute',
    left: PAD - 1,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knobDone: { backgroundColor: colors.success },
  doneLabel: {
    position: 'absolute',
    left: 0,
    right: KNOB + PAD,
    alignItems: 'center',
  },
  doneText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  footer: { height: 28, justifyContent: 'center' },
  reset: { color: colors.accent, fontSize: 15, fontWeight: '600' },
});
