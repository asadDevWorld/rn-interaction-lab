import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { Hint, Icon, clamp, type IconName } from '../shared';
import { radius, space, type } from '../theme';

/** One card in the carousel. `icon` is a Material Icons name. */
export interface MotionBlurTrip {
  city: string;
  detail: string;
  nights: number;
  color: string;
  icon: IconName;
}

const DEFAULT_TRIPS: MotionBlurTrip[] = [
  {
    city: 'Lisbon',
    detail: 'Tiled streets and late dinners',
    nights: 3,
    color: '#F97316',
    icon: 'tram',
  },
  {
    city: 'Kyoto',
    detail: 'Temples at first light',
    nights: 5,
    color: '#EC4899',
    icon: 'temple-buddhist',
  },
  {
    city: 'Reykjavik',
    detail: 'Hot springs under the aurora',
    nights: 4,
    color: '#14B8A6',
    icon: 'hot-tub',
  },
  {
    city: 'Marrakesh',
    detail: 'Spice markets and riads',
    nights: 3,
    color: '#F59E0B',
    icon: 'storefront',
  },
  {
    city: 'Vancouver',
    detail: 'Seawall rides and ferries',
    nights: 6,
    color: '#3B82F6',
    icon: 'directions-bike',
  },
  {
    city: 'Cape Town',
    detail: 'Table top sunsets',
    nights: 7,
    color: '#A855F7',
    icon: 'landscape',
  },
  {
    city: 'Oaxaca',
    detail: 'Mole, mezcal and markets',
    nights: 4,
    color: '#EF4444',
    icon: 'restaurant',
  },
  {
    city: 'Hokkaido',
    detail: 'Powder days and ramen nights',
    nights: 5,
    color: '#0EA5E9',
    icon: 'downhill-skiing',
  },
  {
    city: 'Tbilisi',
    detail: 'Sulphur baths and old town walks',
    nights: 3,
    color: '#22C55E',
    icon: 'hiking',
  },
  {
    city: 'Queenstown',
    detail: 'Lakes, peaks and long drives',
    nights: 6,
    color: '#6366F1',
    icon: 'terrain',
  },
];

/** Ghost copies drawn behind each card; more copies means a smoother smear. */
const GHOSTS = [1, 2, 3];

const DEFAULT_HINT =
  'Fling the cards hard: they stretch and smear with speed, then settle sharp.';

export interface MotionBlurProps {
  /** Cards to show. Defaults to ten sample trips. */
  trips?: MotionBlurTrip[];
  /** Instruction line under the carousel. `null` hides it. */
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
}

/** Horizontal card carousel whose cards stretch and smear with scroll speed. */
export function MotionBlur({
  trips = DEFAULT_TRIPS,
  hint = DEFAULT_HINT,
  style,
}: MotionBlurProps) {
  const { width } = useWindowDimensions();
  const cardW = Math.min(width * 0.62, 280);
  const cardH = cardW * 1.3;
  const gap = space.lg;

  const scrollX = useSharedValue(0);
  const lastX = useSharedValue(0);
  // Smoothed scroll velocity in points per second, signed.
  const velocity = useSharedValue(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x;
  });

  // Sample velocity every frame so it decays to zero on its own once scrolling stops.
  useFrameCallback((frame) => {
    const dt = frame.timeSincePreviousFrame ?? 16;
    if (dt <= 0) {
      return;
    }
    const raw = ((scrollX.value - lastX.value) / dt) * 1000;
    lastX.value = scrollX.value;
    velocity.value = velocity.value + (raw - velocity.value) * 0.25;
  });

  return (
    <View style={[styles.root, style]}>
      <Animated.ScrollView
        horizontal
        style={styles.scroller}
        contentContainerStyle={{
          paddingHorizontal: (width - cardW) / 2,
          gap,
          alignItems: 'center',
        }}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        snapToInterval={cardW + gap}
        decelerationRate="normal"
      >
        {trips.map((trip) => (
          <BlurCard
            key={trip.city}
            trip={trip}
            width={cardW}
            height={cardH}
            velocity={velocity}
          />
        ))}
      </Animated.ScrollView>
      {hint ? (
        <View style={styles.hint}>
          <Hint>{hint}</Hint>
        </View>
      ) : null}
    </View>
  );
}

function BlurCard({
  trip,
  width,
  height,
  velocity,
}: {
  trip: MotionBlurTrip;
  width: number;
  height: number;
  velocity: SharedValue<number>;
}) {
  const mainStyle = useAnimatedStyle(() => {
    const speed = Math.abs(velocity.value);
    return {
      opacity: 1 - clamp(speed / 6000, 0, 0.35),
      transform: [{ scaleX: 1 + clamp(speed / 30000, 0, 0.12) }],
    };
  });

  return (
    <View
      style={{ width, height }}
      accessible
      accessibilityLabel={`${trip.city}, ${trip.nights} nights. ${trip.detail}`}
    >
      {GHOSTS.map((i) => (
        <Ghost key={i} index={i} trip={trip} velocity={velocity} />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, mainStyle]}>
        <CardFace trip={trip} />
      </Animated.View>
    </View>
  );
}

function Ghost({
  index,
  trip,
  velocity,
}: {
  index: number;
  trip: MotionBlurTrip;
  velocity: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const v = velocity.value;
    const speed = Math.abs(v);
    // Ghosts trail behind the direction of travel, spreading wider as speed grows.
    const spread = clamp(speed / 120, 0, 36);
    return {
      opacity: clamp(speed / 2500, 0, 1) * (0.42 / index),
      transform: [
        { translateX: -Math.sign(v) * spread * (index / GHOSTS.length) },
        { scaleX: 1 + clamp(speed / 30000, 0, 0.12) },
      ],
    };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
    >
      <CardFace trip={trip} />
    </Animated.View>
  );
}

function CardFace({ trip }: { trip: MotionBlurTrip }) {
  return (
    <View style={[styles.card, { backgroundColor: trip.color }]}>
      <View style={styles.iconWrap}>
        <Icon name={trip.icon} size={28} color="#fff" />
      </View>
      <View style={styles.spacer} />
      <Text style={styles.nights}>{trip.nights} nights</Text>
      <Text style={styles.city}>{trip.city}</Text>
      <Text style={styles.detail}>{trip.detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    gap: space.xl,
    paddingBottom: space.xl,
  },
  scroller: { flexGrow: 0 },
  hint: { paddingHorizontal: space.xl },
  card: {
    flex: 1,
    borderRadius: radius.xl,
    padding: space.xl,
    overflow: 'hidden',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { flex: 1 },
  nights: {
    ...type.caption,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  city: { ...type.title, color: '#fff', fontSize: 32, marginTop: space.xs },
  detail: { ...type.body, color: 'rgba(255,255,255,0.9)', marginTop: space.xs },
});
