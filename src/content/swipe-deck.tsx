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
  Extrapolation,
  FadeIn,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Hint,
  Icon,
  useHaptic,
  useLatest,
  type Haptic,
  type HapticsHandler,
} from '../shared';
import { colors, radius, space, spring, type } from '../theme';

/** One card in the deck. */
export interface SwipeDeckCard {
  id: string;
  name: string;
  country: string;
  detail: string;
  colors: [string, string];
}

const PLACES: SwipeDeckCard[] = [
  {
    id: 'lisbon',
    name: 'Lisbon',
    country: 'Portugal',
    detail: '4 nights, tiled streets and river views',
    colors: ['#F6A04D', '#C2410C'],
  },
  {
    id: 'kyoto',
    name: 'Kyoto',
    country: 'Japan',
    detail: '6 nights, temples and quiet tea houses',
    colors: ['#F472B6', '#7C3AED'],
  },
  {
    id: 'banff',
    name: 'Banff',
    country: 'Canada',
    detail: '5 nights, glacier lakes and pine trails',
    colors: ['#2DD4BF', '#1D4ED8'],
  },
  {
    id: 'marrakech',
    name: 'Marrakech',
    country: 'Morocco',
    detail: '3 nights, souks and rooftop dinners',
    colors: ['#FBBF24', '#B91C1C'],
  },
  {
    id: 'reykjavik',
    name: 'Reykjavik',
    country: 'Iceland',
    detail: '4 nights, hot springs and northern lights',
    colors: ['#67E8F9', '#312E81'],
  },
  {
    id: 'cape-town',
    name: 'Cape Town',
    country: 'South Africa',
    detail: '7 nights, coastline drives and vineyards',
    colors: ['#86EFAC', '#0F766E'],
  },
];

type Direction = -1 | 1;

/** Which way a card left the deck: right saves, left skips. */
export type SwipeDirection = 'left' | 'right';

function Card(props: {
  haptic: Haptic;
  place: SwipeDeckCard;
  depth: number;
  width: number;
  height: number;
  topX: SharedValue<number>;
  command: { dir: Direction; nonce: number } | null;
  onGone: (dir: Direction) => void;
}) {
  const { haptic, place, depth, width, height, topX, command, onGone } = props;
  const { width: screenW } = useWindowDimensions();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const threshold = width * 0.32;
  const isTop = depth === 0;

  const flyOff = (dir: Direction, velocity: number) => {
    'worklet';
    topX.value = dir * screenW;
    x.value = withTiming(
      dir * screenW * 1.4,
      { duration: Math.max(180, 320 - Math.abs(velocity) / 20) },
      (done) => {
        if (done) {
          runOnJS(onGone)(dir);
        }
      }
    );
  };

  useEffect(() => {
    if (isTop && command) {
      flyOff(command.dir, 0);
    }
    // Only react to a new button press, not to re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.nonce]);

  useAnimatedReaction(
    () => isTop && Math.abs(x.value) > threshold,
    (past, before) => {
      if (past && before === false) {
        runOnJS(haptic.light)();
      }
    }
  );

  const pan = usePanGesture({
    enabled: isTop,
    onUpdate: (e) => {
      'worklet';
      x.value = e.translationX;
      y.value = e.translationY * 0.4;
      topX.value = e.translationX;
    },
    onDeactivate: (e) => {
      'worklet';
      if (Math.abs(e.translationX) > threshold || Math.abs(e.velocityX) > 900) {
        flyOff(e.translationX + e.velocityX * 0.1 > 0 ? 1 : -1, e.velocityX);
      } else {
        x.value = withSpring(0, spring);
        y.value = withSpring(0, spring);
        topX.value = withSpring(0, spring);
      }
    },
  });

  const style = useAnimatedStyle(() => {
    if (isTop) {
      return {
        transform: [
          { translateX: x.value },
          { translateY: y.value },
          { rotate: `${(x.value / width) * 14}deg` },
        ],
      };
    }
    // Cards underneath grow into the slot above as the top card leaves.
    const lift = interpolate(
      Math.abs(topX.value),
      [0, threshold],
      [0, 1],
      Extrapolation.CLAMP
    );
    const level = depth - lift;
    return {
      opacity: depth > 2 ? 0 : 1,
      transform: [{ translateY: level * 14 }, { scale: 1 - level * 0.05 }],
    };
  });
  const saveStamp = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [20, threshold], [0, 1], Extrapolation.CLAMP),
  }));
  const skipStamp = useAnimatedStyle(() => ({
    opacity: interpolate(
      x.value,
      [-threshold, -20],
      [1, 0],
      Extrapolation.CLAMP
    ),
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        collapsable={false}
        style={[styles.card, { width, height, zIndex: 10 - depth }, style]}
      >
        <LinearGradient
          colors={place.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.55)']}
          style={styles.shade}
        />
        <Animated.View style={[styles.stamp, styles.saveStamp, saveStamp]}>
          <Text style={[styles.stampText, { color: colors.success }]}>
            SAVE
          </Text>
        </Animated.View>
        <Animated.View style={[styles.stamp, styles.skipStamp, skipStamp]}>
          <Text style={[styles.stampText, { color: colors.danger }]}>SKIP</Text>
        </Animated.View>
        <View style={styles.cardText}>
          <Text style={styles.country}>{place.country}</Text>
          <Text style={styles.placeName}>{place.name}</Text>
          <Text style={styles.detail}>{place.detail}</Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export interface SwipeDeckProps {
  /** Cards from top to bottom. */
  cards?: SwipeDeckCard[];
  /** Called when a card leaves the deck, by drag, fling or button. */
  onSwipe?: (card: SwipeDeckCard, direction: SwipeDirection) => void;
  /** Called when the last card has gone. */
  onEmpty?: () => void;
  /** Called when Reset brings the deck back. */
  onReset?: () => void;
  /** Title shown once every card is gone. */
  emptyTitle?: string;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT = 'Drag the card or fling it. Right saves, left skips.';

export function SwipeDeck({
  cards = PLACES,
  onSwipe,
  onEmpty,
  onReset,
  emptyTitle = 'That is every destination',
  hint = DEFAULT_HINT,
  haptics,
  style,
}: SwipeDeckProps) {
  const haptic = useHaptic(haptics);
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [saved, setSaved] = useState(0);
  const [command, setCommand] = useState<{
    dir: Direction;
    nonce: number;
  } | null>(null);
  const topX = useSharedValue(0);

  const cardW = Math.min(width - space.xl * 2, 340);
  const cardH = Math.min(cardW * 1.3, height * 0.5);

  const onGone = useLatest((dir: Direction) => {
    haptic.medium();
    if (dir === 1) {
      setSaved((s) => s + 1);
    }
    // Clear the button command so the next card does not inherit it when it becomes the top card.
    setCommand(null);
    setIndex((i) => i + 1);
    const card = cards[index];
    if (card) {
      onSwipe?.(card, dir === 1 ? 'right' : 'left');
    }
    if (index + 1 === cards.length) {
      onEmpty?.();
    }
  });

  useEffect(() => {
    topX.value = 0;
  }, [index, topX]);

  const press = (dir: Direction) => {
    if (index < cards.length) {
      setCommand({ dir, nonce: Date.now() });
    }
  };
  const reset = () => {
    haptic.light();
    setIndex(0);
    setSaved(0);
    setCommand(null);
    onReset?.();
  };

  const visible = cards.slice(index, index + 3);
  const done = index >= cards.length;

  return (
    <View style={[styles.root, style]}>
      <Text
        style={styles.tally}
      >{`${saved} saved, ${index - saved} skipped`}</Text>
      <View style={[styles.deck, { width: cardW, height: cardH + 28 }]}>
        {done ? (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <Icon name="flight" size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>{emptyTitle}</Text>
            <Pressable
              onPress={reset}
              accessibilityRole="button"
              accessibilityLabel="Reset deck"
              style={styles.resetButton}
            >
              <Icon name="restart-alt" size={18} color="#fff" />
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
          </Animated.View>
        ) : (
          visible
            .map((place, i) => (
              <Card
                key={place.id}
                haptic={haptic}
                place={place}
                depth={i}
                width={cardW}
                height={cardH}
                topX={topX}
                command={i === 0 ? command : null}
                onGone={onGone}
              />
            ))
            .reverse()
        )}
      </View>
      <View style={styles.actions}>
        <Pressable
          onPress={() => press(-1)}
          disabled={done}
          accessibilityRole="button"
          accessibilityLabel="Skip destination"
          accessibilityState={{ disabled: done }}
          style={[styles.round, done && styles.dim]}
        >
          <Icon name="close" size={30} color={colors.danger} />
        </Pressable>
        <Pressable
          onPress={() => press(1)}
          disabled={done}
          accessibilityRole="button"
          accessibilityLabel="Save destination"
          accessibilityState={{ disabled: done }}
          style={[styles.round, done && styles.dim]}
        >
          <Icon name="favorite" size={28} color={colors.success} />
        </Pressable>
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
    padding: space.xl,
    gap: space.lg,
  },
  tally: { ...type.caption, fontWeight: '600' },
  deck: { alignItems: 'center' },
  card: {
    position: 'absolute',
    top: 0,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: colors.surface,
  },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  cardText: { padding: space.xl, gap: 2 },
  country: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  placeName: {
    color: '#fff',
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  detail: { color: 'rgba(255,255,255,0.85)', fontSize: 15 },
  stamp: {
    position: 'absolute',
    top: space.xl,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderWidth: 3,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  saveStamp: {
    left: space.xl,
    borderColor: colors.success,
    transform: [{ rotate: '-14deg' }],
  },
  skipStamp: {
    right: space.xl,
    borderColor: colors.danger,
    transform: [{ rotate: '14deg' }],
  },
  stampText: { fontSize: 26, fontWeight: '900', letterSpacing: 2 },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
  },
  emptyTitle: { ...type.heading },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.accent,
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
  },
  resetText: { color: '#fff', fontWeight: '700' },
  actions: { flexDirection: 'row', gap: space.xxl },
  round: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dim: { opacity: 0.4 },
});
