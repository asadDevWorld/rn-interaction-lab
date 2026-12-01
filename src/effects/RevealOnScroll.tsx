import {
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon, type IconName } from '../shared';
import { colors, radius, space, type } from '../theme';

/** One card in the feed. `icon` is a Material Icons name; `tint` is the two-stop header gradient. */
export interface RevealOnScrollStory {
  topic: string;
  title: string;
  minutes: number;
  icon: IconName;
  tint: [string, string];
}

const DEFAULT_STORIES: RevealOnScrollStory[] = [
  {
    topic: 'Kitchen',
    title: 'Slow-roasted tomatoes for the whole week',
    minutes: 4,
    icon: 'restaurant',
    tint: ['#F97362', '#F59E0B'],
  },
  {
    topic: 'Outdoors',
    title: 'Packing light for a two-day hut walk',
    minutes: 7,
    icon: 'hiking',
    tint: ['#22C55E', '#14B8A6'],
  },
  {
    topic: 'Home',
    title: 'A small balcony that grows herbs all year',
    minutes: 5,
    icon: 'yard',
    tint: ['#14B8A6', '#0EA5E9'],
  },
  {
    topic: 'Design',
    title: 'Why warm greys feel calmer than pure white',
    minutes: 6,
    icon: 'palette',
    tint: ['#A855F7', '#EC4899'],
  },
  {
    topic: 'Sound',
    title: 'Building a playlist that helps you focus',
    minutes: 3,
    icon: 'headphones',
    tint: ['#6C8CFF', '#A855F7'],
  },
  {
    topic: 'Craft',
    title: 'First steps in wheel-thrown pottery',
    minutes: 8,
    icon: 'brush',
    tint: ['#F59E0B', '#EF4444'],
  },
  {
    topic: 'Travel',
    title: 'Night trains worth the slower journey',
    minutes: 9,
    icon: 'train',
    tint: ['#3B82F6', '#6366F1'],
  },
  {
    topic: 'Kitchen',
    title: 'Three sourdough mistakes and their fixes',
    minutes: 6,
    icon: 'bakery-dining',
    tint: ['#EAB308', '#F97316'],
  },
  {
    topic: 'Wellbeing',
    title: 'A ten-minute stretch for desk days',
    minutes: 4,
    icon: 'self-improvement',
    tint: ['#EC4899', '#F43F5E'],
  },
  {
    topic: 'Science',
    title: 'How bees decide where to build a new hive',
    minutes: 7,
    icon: 'emoji-nature',
    tint: ['#F59E0B', '#84CC16'],
  },
  {
    topic: 'Photo',
    title: 'Shooting the blue hour without a tripod',
    minutes: 5,
    icon: 'photo-camera',
    tint: ['#0EA5E9', '#6366F1'],
  },
  {
    topic: 'Reading',
    title: 'Short novels to finish in one weekend',
    minutes: 4,
    icon: 'menu-book',
    tint: ['#14B8A6', '#22C55E'],
  },
  {
    topic: 'Home',
    title: 'Fixing a dripping tap in fifteen minutes',
    minutes: 3,
    icon: 'plumbing',
    tint: ['#64748B', '#0EA5E9'],
  },
  {
    topic: 'Cycling',
    title: 'Choosing tyres for gravel and city roads',
    minutes: 6,
    icon: 'directions-bike',
    tint: ['#F43F5E', '#F97316'],
  },
  {
    topic: 'Garden',
    title: 'Planting bulbs now for a bright spring',
    minutes: 5,
    icon: 'local-florist',
    tint: ['#A855F7', '#6C8CFF'],
  },
  {
    topic: 'Music',
    title: 'Learning chords by ear, one song at a time',
    minutes: 8,
    icon: 'music-note',
    tint: ['#EF4444', '#EC4899'],
  },
  {
    topic: 'Kitchen',
    title: 'Weeknight noodles in under twenty minutes',
    minutes: 4,
    icon: 'ramen-dining',
    tint: ['#F97316', '#EAB308'],
  },
  {
    topic: 'Outdoors',
    title: 'Reading the clouds before an afternoon swim',
    minutes: 5,
    icon: 'cloud',
    tint: ['#38BDF8', '#818CF8'],
  },
];

const COLS = 2;
const CARD_H = 210;
const GAP = space.md;
const PAD = space.lg;
/** Extra scroll distance the right column waits before revealing, for a staggered feel. */
const STAGGER = 48;

export interface RevealOnScrollProps {
  /** Cards in the feed. Titles must be unique (they are used as keys). */
  stories?: RevealOnScrollStory[];
  style?: StyleProp<ViewStyle>;
}

/** A two or three column feed whose cards rise in as they scroll into view and shrink away at the top. */
export function RevealOnScroll({
  stories = DEFAULT_STORIES,
  style,
}: RevealOnScrollProps) {
  const { width, height } = useWindowDimensions();
  const cols = width >= 700 ? 3 : COLS;
  const cardW = Math.floor((width - PAD * 2 - GAP * (cols - 1)) / cols);
  const scrollY = useSharedValue(0);
  const viewH = useSharedValue(height);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
    viewH.value = e.layoutMeasurement.height;
  });

  return (
    <Animated.ScrollView
      style={style}
      onScroll={onScroll}
      scrollEventThrottle={16}
      onLayout={(e) => {
        viewH.value = e.nativeEvent.layout.height;
      }}
      contentContainerStyle={[styles.content, { gap: GAP }]}
    >
      {stories.map((story, i) => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        return (
          <RevealCard
            key={story.title}
            story={story}
            index={i}
            top={PAD + row * (CARD_H + GAP)}
            delay={col * STAGGER}
            width={cardW}
            scrollY={scrollY}
            viewH={viewH}
          />
        );
      })}
    </Animated.ScrollView>
  );
}

interface RevealProps {
  story: RevealOnScrollStory;
  index: number;
  top: number;
  delay: number;
  width: number;
  scrollY: SharedValue<number>;
  viewH: SharedValue<number>;
}

function RevealCard({
  story,
  index,
  top,
  delay,
  width,
  scrollY,
  viewH,
}: RevealProps) {
  const style = useAnimatedStyle(() => {
    const rel = top - scrollY.value;
    // 0 while below the fold, 1 once the card has risen a little way into view.
    const enter = interpolate(
      rel,
      [viewH.value - delay, viewH.value - CARD_H * 0.7 - delay],
      [0, 1],
      Extrapolation.CLAMP
    );
    // 1 while on screen, easing toward 0 as the card slides off the top.
    const leave = interpolate(rel, [-CARD_H, 0], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: enter * (0.35 + leave * 0.65),
      transform: [
        { translateY: (1 - enter) * 60 },
        { scale: (0.92 + enter * 0.08) * (0.88 + leave * 0.12) },
      ],
    };
  });

  const card = (
    <Animated.View
      style={[styles.card, { width, height: CARD_H }, style]}
      accessible
      accessibilityLabel={`${story.topic}. ${story.title}. ${story.minutes} minute read`}
    >
      <LinearGradient
        colors={story.tint}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.art}
      >
        <Icon name={story.icon} size={34} color="rgba(255,255,255,0.95)" />
      </LinearGradient>
      <View style={styles.body}>
        <Text style={styles.topic}>{story.topic}</Text>
        <Text style={styles.title} numberOfLines={3}>
          {story.title}
        </Text>
        <Text style={styles.meta}>{story.minutes} min read</Text>
      </View>
    </Animated.View>
  );

  // Cards visible on first open also get a one-off staggered entrance.
  if (index < 6) {
    return (
      <Animated.View
        entering={FadeInDown.delay(index * 70)
          .springify()
          .damping(18)}
      >
        {card}
      </Animated.View>
    );
  }
  return card;
}

const styles = StyleSheet.create({
  content: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: PAD,
    paddingBottom: space.xxl * 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  art: {
    height: 78,
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    padding: space.md,
  },
  body: { flex: 1, padding: space.md, gap: space.xs },
  topic: {
    ...type.caption,
    color: colors.accent,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontSize: 11,
  },
  title: { ...type.body, fontWeight: '700', lineHeight: 20 },
  meta: { ...type.caption, marginTop: 'auto' },
});
