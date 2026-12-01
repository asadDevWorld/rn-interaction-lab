import { useState } from 'react';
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
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Canvas, Circle, Group } from '@shopify/react-native-skia';
import { Hint, Icon, Stage, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space } from '../theme';

const CANVAS = 240;
const CENTER = CANVAS / 2;
const BUTTON = 88;
const PALETTE = [
  colors.pink,
  colors.danger,
  colors.warning,
  colors.violet,
  colors.accent,
];

// Fixed per-particle variation so every burst looks the same and nothing is random during render.
const PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  angle: (i / 16) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.08),
  distance: 62 + ((i * 37) % 5) * 9,
  size: 3 + ((i * 13) % 3) * 1.6,
  color: PALETTE[i % PALETTE.length]!,
}));

function Particle({
  burst,
  angle,
  distance,
  size,
  color,
}: {
  burst: SharedValue<number>;
  angle: number;
  distance: number;
  size: number;
  color: string;
}) {
  const cx = useDerivedValue(
    () => CENTER + Math.cos(angle) * distance * burst.value
  );
  // A little gravity: particles drop more the further along the burst is.
  const cy = useDerivedValue(
    () =>
      CENTER +
      Math.sin(angle) * distance * burst.value +
      burst.value * burst.value * 34
  );
  const r = useDerivedValue(() => size * (1 - burst.value * 0.6));
  const opacity = useDerivedValue(() =>
    burst.value <= 0 || burst.value >= 1 ? 0 : 1 - burst.value * burst.value
  );
  return <Circle cx={cx} cy={cy} r={r} color={color} opacity={opacity} />;
}

function Ring({ burst }: { burst: SharedValue<number> }) {
  const r = useDerivedValue(() => BUTTON / 2 + burst.value * 40);
  const opacity = useDerivedValue(() =>
    burst.value <= 0 || burst.value >= 1 ? 0 : (1 - burst.value) * 0.7
  );
  const width = useDerivedValue(() => 6 * (1 - burst.value) + 0.5);
  return (
    <Circle
      cx={CENTER}
      cy={CENTER}
      r={r}
      color={colors.pink}
      style="stroke"
      strokeWidth={width}
      opacity={opacity}
    />
  );
}

export interface BurstButtonProps {
  /** Starting like count. */
  initialCount?: number;
  /** Whether it starts liked. */
  initialLiked?: boolean;
  /** Word after the count. */
  countLabel?: string;
  /** Called on every tap with the new state and count. */
  onChange?: (liked: boolean, count: number) => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT = 'Tap the heart. Tap again to unlike.';

export function BurstButton({
  initialCount = 248,
  initialLiked = false,
  countLabel = 'likes',
  onChange,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: BurstButtonProps) {
  const haptic = useHaptic(haptics);
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const burst = useSharedValue(0);
  const scale = useSharedValue(1);

  const onPress = () => {
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    onChange?.(next, count + (next ? 1 : -1));
    if (next) {
      haptic.medium();
      scale.value = withSequence(
        withTiming(0.8, { duration: 80 }),
        withSpring(1, { damping: 5, stiffness: 320 })
      );
      burst.value = 0;
      burst.value = withTiming(1, {
        duration: 850,
        easing: Easing.out(Easing.quad),
      });
    } else {
      haptic.light();
      scale.value = withSequence(
        withTiming(0.86, { duration: 90 }),
        withSpring(1, { damping: 14, stiffness: 260 })
      );
    }
  };

  const heartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Stage style={style}>
      <View style={styles.area}>
        <Canvas style={styles.canvas} pointerEvents="none">
          <Group>
            <Ring burst={burst} />
            {PARTICLES.map((p, i) => (
              <Particle key={i} burst={burst} {...p} />
            ))}
          </Group>
        </Canvas>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={liked ? 'Unlike' : 'Like'}
          accessibilityState={{ selected: liked }}
        >
          <Animated.View
            style={[styles.button, liked && styles.buttonLiked, heartStyle]}
          >
            <Icon
              name={liked ? 'favorite' : 'favorite-border'}
              size={44}
              color={liked ? colors.pink : colors.textMuted}
            />
          </Animated.View>
        </Pressable>
      </View>
      <View style={styles.countRow}>
        <View style={styles.countClip}>
          <Animated.Text
            key={count}
            entering={liked ? FadeInUp.duration(220) : FadeInDown.duration(220)}
            style={styles.count}
          >
            {count.toLocaleString()}
          </Animated.Text>
        </View>
        <Text style={styles.countLabel}>{countLabel}</Text>
      </View>
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  area: {
    width: CANVAS,
    height: CANVAS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: CANVAS,
    height: CANVAS,
  },
  button: {
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonLiked: {
    backgroundColor: 'rgba(236,72,153,0.14)',
    borderColor: 'rgba(236,72,153,0.4)',
  },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  countClip: { overflow: 'hidden' },
  count: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  countLabel: { fontSize: 15, color: colors.textMuted },
});
