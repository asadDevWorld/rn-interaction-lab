import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ZoomIn,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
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

const SLIDE_MS = 4000;

/** One story slide: a two-colour gradient with a caption. */
export interface StorySlide {
  colors: [string, string];
  caption: string;
}
/** One person in the row, with their slides. */
export interface StoryPerson {
  name: string;
  initials: string;
  color: string;
  posted: string;
  slides: StorySlide[];
}

const PEOPLE: StoryPerson[] = [
  {
    name: 'Maya',
    initials: 'MO',
    color: '#F97316',
    posted: '2h',
    slides: [
      {
        colors: ['#FF9A5A', '#D9467A'],
        caption: 'Sunrise on the ridge. Worth the 5am alarm.',
      },
      {
        colors: ['#F6C453', '#E86A33'],
        caption: 'Trail coffee tastes twice as good.',
      },
      {
        colors: ['#7C5CFF', '#E24D8E'],
        caption: 'Back down before the clouds rolled in.',
      },
    ],
  },
  {
    name: 'Theo',
    initials: 'TK',
    color: '#14B8A6',
    posted: '4h',
    slides: [
      {
        colors: ['#22C1A5', '#2563EB'],
        caption: 'First swim of the season. Still cold.',
      },
      {
        colors: ['#0EA5E9', '#1E3A8A'],
        caption: 'The harbour at golden hour.',
      },
    ],
  },
  {
    name: 'Priya',
    initials: 'PS',
    color: '#A855F7',
    posted: '6h',
    slides: [
      {
        colors: ['#B06CFF', '#4F46E5'],
        caption: 'Studio day: three glazes, one happy accident.',
      },
      {
        colors: ['#EC4899', '#8B5CF6'],
        caption: 'Kiln opens tomorrow. Fingers crossed.',
      },
    ],
  },
  {
    name: 'Jonah',
    initials: 'JB',
    color: '#22C55E',
    posted: '9h',
    slides: [
      {
        colors: ['#34D399', '#0F766E'],
        caption: 'Allotment haul: beans, chard and one giant courgette.',
      },
      {
        colors: ['#A3E635', '#15803D'],
        caption: 'Tomatoes finally turning red.',
      },
    ],
  },
  {
    name: 'Lena',
    initials: 'LV',
    color: '#F43F5E',
    posted: '12h',
    slides: [
      {
        colors: ['#FB7185', '#9F1239'],
        caption: 'Night market dumplings, round two.',
      },
      {
        colors: ['#F59E0B', '#B91C1C'],
        caption: 'Found the stall with the chilli oil.',
      },
      {
        colors: ['#6366F1', '#0F172A'],
        caption: 'Walking home under the lanterns.',
      },
    ],
  },
  {
    name: 'Omar',
    initials: 'OA',
    color: '#6C8CFF',
    posted: '1d',
    slides: [
      {
        colors: ['#60A5FA', '#312E81'],
        caption: 'New bike, first 40 km loop.',
      },
      {
        colors: ['#38BDF8', '#0E7490'],
        caption: 'Headwind the whole way back.',
      },
    ],
  },
];

function Avatar({ person, size }: { person: StoryPerson; size: number }) {
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: person.color,
        },
      ]}
    >
      <Text style={[styles.initials, { fontSize: size * 0.36 }]}>
        {person.initials}
      </Text>
    </View>
  );
}

function Segment({
  state,
  progress,
}: {
  state: 'done' | 'active' | 'todo';
  progress: SharedValue<number>;
}) {
  const fill = useAnimatedStyle(() => ({
    transform: [
      {
        scaleX: state === 'done' ? 1 : state === 'active' ? progress.value : 0,
      },
    ],
  }));
  return (
    <View style={styles.segment}>
      <Animated.View style={[styles.segmentFill, fill]} />
    </View>
  );
}

function Viewer({
  people,
  slideMs,
  haptic,
  start,
  onClose,
  onSeen,
}: {
  people: StoryPerson[];
  slideMs: number;
  haptic: Haptic;
  start: number;
  onClose: () => void;
  onSeen: (index: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const [user, setUser] = useState(start);
  const [slide, setSlide] = useState(0);
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  const person = people[user]!;
  const current = person.slides[slide]!;

  const next = useLatest(() => {
    if (slide < person.slides.length - 1) {
      setSlide(slide + 1);
    } else if (user < people.length - 1) {
      setUser(user + 1);
      setSlide(0);
    } else {
      onClose();
    }
  });
  const prev = useLatest(() => {
    if (slide > 0) {
      setSlide(slide - 1);
    } else if (user > 0) {
      setUser(user - 1);
      setSlide(0);
    } else {
      progress.value = 0;
      runTimer(0);
    }
  });
  const onTap = useLatest((x: number) => {
    haptic.select();
    if (x < width * 0.33) {
      prev();
    } else {
      next();
    }
  });
  const close = useLatest(() => onClose());

  // `from` is passed in rather than read back: on the JS thread, progress.value read right after a write
  // can still hold the old value (1 after a finished slide), which made the timer finish instantly and
  // skip through every story.
  const runTimer = (from: number) => {
    'worklet';
    const remaining = (1 - from) * slideMs;
    progress.value = withTiming(
      1,
      { duration: remaining, easing: Easing.linear },
      (finished) => {
        if (finished) {
          runOnJS(next)();
        }
      }
    );
  };

  useEffect(() => {
    onSeen(user);
  }, [user, onSeen]);

  useEffect(() => {
    progress.value = 0;
    runTimer(0);
    return () => cancelAnimation(progress);
    // Restart the timer only when the slide changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, slide]);

  const pan = usePanGesture({
    activeOffsetY: 12,
    failOffsetX: [-24, 24],
    onBegin: () => {
      'worklet';
      cancelAnimation(progress);
    },
    onUpdate: (e) => {
      'worklet';
      dragY.value = Math.max(0, e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > 110 || e.velocityY > 800) {
        runOnJS(close)();
      } else {
        dragY.value = withSpring(0, spring);
      }
    },
    onFinalize: () => {
      'worklet';
      if (dragY.value < 110) {
        runTimer(progress.value);
      }
    },
  });
  const tap = useTapGesture({
    maxDuration: 300,
    onActivate: (e) => {
      'worklet';
      runOnJS(onTap)(e.x);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  const sheetStyle = useAnimatedStyle(() => ({
    borderRadius: interpolate(dragY.value, [0, 200], [0, radius.xl], 'clamp'),
    transform: [
      { translateY: dragY.value },
      { scale: interpolate(dragY.value, [0, height], [1, 0.75], 'clamp') },
    ],
  }));

  return (
    <Animated.View
      entering={ZoomIn.springify().damping(18)}
      exiting={FadeOut.duration(180)}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View style={[styles.sheet, sheetStyle]}>
        <GestureDetector gesture={gesture}>
          <View collapsable={false} style={StyleSheet.absoluteFill}>
            <Animated.View
              key={`${user}-${slide}`}
              entering={FadeIn.duration(220)}
              style={StyleSheet.absoluteFill}
            >
              <LinearGradient
                colors={current.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.captionWrap}>
                <Text style={styles.caption}>{current.caption}</Text>
              </View>
            </Animated.View>
          </View>
        </GestureDetector>
        <View style={styles.viewerTop} pointerEvents="box-none">
          <View style={styles.segments} pointerEvents="none">
            {person.slides.map((_, i) => (
              <Segment
                key={`${user}-${i}`}
                progress={progress}
                state={i < slide ? 'done' : i === slide ? 'active' : 'todo'}
              />
            ))}
          </View>
          <View style={styles.viewerHeader} pointerEvents="box-none">
            <Avatar person={person} size={32} />
            <Text style={styles.viewerName}>{person.name}</Text>
            <Text style={styles.viewerTime}>{person.posted}</Text>
            <View style={{ flex: 1 }} />
            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close story"
            >
              <Icon name="close" size={26} color="#fff" />
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

export interface StoriesProps {
  /** People in the row; each opens into their slides. */
  people?: StoryPerson[];
  /** How long each slide shows before advancing, in ms. */
  slideDuration?: number;
  /** Called when a person's story is opened from the row. */
  onOpen?: (person: StoryPerson, index: number) => void;
  /** Called each time a person's stories come on screen in the viewer. */
  onSeen?: (person: StoryPerson, index: number) => void;
  /** Called when the viewer closes (button, swipe down, or after the last slide). */
  onClose?: () => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT =
  'Tap a circle. Tap the right side to skip ahead, the left to go back, hold to pause, swipe down to close.';

export function Stories({
  people = PEOPLE,
  slideDuration = SLIDE_MS,
  onOpen,
  onSeen,
  onClose,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: StoriesProps) {
  const haptic = useHaptic(haptics);
  const [open, setOpen] = useState<number | null>(null);
  const [seen, setSeen] = useState<Set<number>>(() => new Set());
  const markSeen = useLatest((index: number) => {
    setSeen((prev) => (prev.has(index) ? prev : new Set(prev).add(index)));
    const person = people[index];
    if (person) {
      onSeen?.(person, index);
    }
  });
  const close = () => {
    setOpen(null);
    onClose?.();
  };

  return (
    <View style={[styles.root, style]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.row}
      >
        {people.map((person, i) => {
          const viewed = seen.has(i);
          return (
            <Pressable
              key={person.name}
              onPress={() => {
                haptic.light();
                setOpen(i);
                onOpen?.(person, i);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open ${person.name}'s story`}
              accessibilityState={{ selected: viewed }}
              style={styles.person}
            >
              <LinearGradient
                colors={
                  viewed
                    ? ['#3A3F4B', '#3A3F4B']
                    : ['#F59E0B', '#EC4899', '#8B5CF6']
                }
                start={{ x: 0, y: 1 }}
                end={{ x: 1, y: 0 }}
                style={styles.ring}
              >
                <View style={styles.ringGap}>
                  <Avatar person={person} size={58} />
                </View>
              </LinearGradient>
              <Text
                style={[styles.name, viewed && { color: colors.textMuted }]}
                numberOfLines={1}
              >
                {person.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={styles.hintWrap}>
        <Hint>{hint}</Hint>
      </View>
      {open !== null ? (
        <Viewer
          people={people}
          slideMs={slideDuration}
          haptic={haptic}
          start={open}
          onClose={close}
          onSeen={markSeen}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  row: {
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    gap: space.md,
  },
  person: { alignItems: 'center', gap: space.xs, width: 72 },
  ring: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringGap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#fff', fontWeight: '800' },
  name: { ...type.caption, color: colors.text, fontWeight: '600' },
  hintWrap: { paddingHorizontal: space.xl, paddingTop: space.lg },
  sheet: { flex: 1, overflow: 'hidden', backgroundColor: '#000' },
  captionWrap: {
    position: 'absolute',
    left: space.xl,
    right: space.xl,
    bottom: space.xxl * 2,
  },
  caption: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
    textShadowColor: 'rgba(0,0,0,0.25)',
    textShadowRadius: 8,
  },
  viewerTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: space.md,
    gap: space.md,
  },
  segments: { flexDirection: 'row', gap: space.xs },
  segment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
    overflow: 'hidden',
  },
  segmentFill: { flex: 1, backgroundColor: '#fff', transformOrigin: 'left' },
  viewerHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  viewerName: { color: '#fff', fontWeight: '700', fontSize: 15 },
  viewerTime: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
});
