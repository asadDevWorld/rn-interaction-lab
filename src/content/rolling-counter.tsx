import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Hint,
  Icon,
  Stage,
  useHaptic,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, type } from '../theme';

const START_CENTS = 1248050;
const DIGIT_STACK = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9';
const STAGGER_MS = 45;

export interface RollingCounterProps {
  /** Starting balance in cents. */
  initialCents?: number;
  /** Caption above the number. */
  label?: string;
  /** Called with the new balance in cents after each change. */
  onChange?: (cents: number) => void;
  /** Turns cents into the displayed string. Digits roll, other characters stay static. */
  format?: (cents: number) => string;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT =
  'Each digit rolls on its own column. Try Random to add or drop a digit.';

export function formatCents(cents: number): string {
  const whole = Math.floor(cents / 100);
  const fraction = String(cents % 100).padStart(2, '0');
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${grouped}.${fraction}`;
}

function useFlashColor(flash: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    color: interpolateColor(
      flash.value,
      [-1, 0, 1],
      [colors.danger, colors.text, colors.success]
    ),
  }));
}

/** One vertical strip of 0-9 that springs to the target digit. */
function DigitColumn({
  digit,
  order,
  size,
  flash,
}: {
  digit: number;
  order: number;
  size: number;
  flash: SharedValue<number>;
}) {
  const position = useSharedValue(digit);
  const lineHeight = Math.round(size * 1.2);

  useEffect(() => {
    position.value = withDelay(
      order * STAGGER_MS,
      withSpring(digit, { damping: 15, stiffness: 150 })
    );
  }, [digit, order, position]);

  const rollStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -position.value * lineHeight }],
  }));
  const colorStyle = useFlashColor(flash);

  return (
    <View style={{ height: lineHeight, overflow: 'hidden' }}>
      {/* Invisible "0" gives the column its width. The strip is absolute with an explicit height: inside a
          one-line-high parent, iOS measures a multi-line Text to one line and drops the rest. */}
      <Text style={[styles.digit, { fontSize: size, lineHeight, opacity: 0 }]}>
        0
      </Text>
      <Animated.View
        style={[styles.strip, { height: lineHeight * 10 }, rollStyle]}
      >
        <Animated.Text
          style={[
            styles.digit,
            { fontSize: size, lineHeight, height: lineHeight * 10 },
            colorStyle,
          ]}
        >
          {DIGIT_STACK}
        </Animated.Text>
      </Animated.View>
    </View>
  );
}

function StaticChar({
  char,
  size,
  flash,
}: {
  char: string;
  size: number;
  flash: SharedValue<number>;
}) {
  const colorStyle = useFlashColor(flash);
  return (
    <Animated.Text
      style={[
        styles.digit,
        { fontSize: size, lineHeight: Math.round(size * 1.2) },
        colorStyle,
      ]}
    >
      {char}
    </Animated.Text>
  );
}

function ActionButton({
  label,
  a11y,
  icon,
  onPress,
}: {
  label: string;
  a11y: string;
  icon: IconName;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
    >
      <Icon name={icon} size={18} color={colors.text} />
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

export function RollingCounter({
  initialCents = START_CENTS,
  label = 'Available balance',
  onChange,
  format = formatCents,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: RollingCounterProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const [cents, setCents] = useState(initialCents);
  const [delta, setDelta] = useState<{ amount: number; nonce: number } | null>(
    null
  );
  const flash = useSharedValue(0);
  const size = Math.min(56, Math.floor((width - space.xl * 2) / 9));

  const apply = (next: number) => {
    const target = Math.max(0, Math.round(next));
    const diff = target - cents;
    if (diff === 0) {
      return;
    }
    const direction = diff > 0 ? 1 : -1;
    flash.value = withSequence(
      withTiming(direction, { duration: 120 }),
      withDelay(450, withTiming(0, { duration: 600 }))
    );
    setCents(target);
    setDelta({ amount: diff, nonce: Date.now() });
    onChange?.(target);
    if (direction > 0) {
      haptic.success();
    } else {
      haptic.light();
    }
  };

  const chars = format(cents).split('');

  return (
    <Stage style={style}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={styles.row}
        accessible
        accessibilityLabel={`${label} ${format(cents)}`}
      >
        {chars.map((char, index) => {
          const fromRight = chars.length - 1 - index;
          const isDigit = char >= '0' && char <= '9';
          // Keyed by position from the right so existing columns roll instead of remounting.
          return (
            <Animated.View
              key={`${fromRight}-${isDigit ? 'd' : char}`}
              entering={FadeIn.duration(220)}
              exiting={FadeOut.duration(160)}
              layout={LinearTransition.springify().damping(18)}
            >
              {isDigit ? (
                <DigitColumn
                  digit={Number(char)}
                  order={fromRight}
                  size={size}
                  flash={flash}
                />
              ) : (
                <StaticChar char={char} size={size} flash={flash} />
              )}
            </Animated.View>
          );
        })}
      </View>
      <View style={styles.deltaSlot}>
        {delta ? (
          <Animated.Text
            key={delta.nonce}
            entering={FadeInDown.springify()}
            style={[
              styles.delta,
              { color: delta.amount > 0 ? colors.success : colors.danger },
            ]}
          >
            {`${delta.amount > 0 ? '+' : '-'}${format(Math.abs(delta.amount))} just now`}
          </Animated.Text>
        ) : null}
      </View>
      <View style={styles.actions}>
        <ActionButton
          label="$125"
          a11y="Add $125"
          icon="add"
          onPress={() => apply(cents + 12500)}
        />
        <ActionButton
          label="$60"
          a11y="Take away $60"
          icon="remove"
          onPress={() => apply(cents - 6000)}
        />
        <ActionButton
          label="Random"
          a11y="Random balance"
          icon="shuffle"
          onPress={() => apply(100000 + Math.random() * 9900000)}
        />
      </View>
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  label: { ...type.caption, textTransform: 'uppercase', letterSpacing: 1.2 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  strip: { position: 'absolute', top: 0, left: 0, right: 0 },
  digit: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    letterSpacing: -1,
  },
  deltaSlot: { height: 22, justifyContent: 'center' },
  delta: { fontSize: 14, fontWeight: '700' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.sm,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  buttonPressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  buttonText: { ...type.body, fontWeight: '600' },
});
