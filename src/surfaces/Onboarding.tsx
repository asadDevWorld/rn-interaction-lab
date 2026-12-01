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
  Extrapolation,
  FadeIn,
  LinearTransition,
  ZoomIn,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Icon,
  useHaptic,
  useLatest,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, type } from '../theme';

/**
 * One layer of an onboarding illustration, placed inside a 260 x 220 box. Deeper layers (`depth`
 * towards 1) drift further while swiping; `float` layers bob gently.
 */
export interface OnboardingShape {
  style: ViewStyle;
  depth: number;
  float?: boolean;
  icon?: IconName;
}

/** One onboarding page: copy, accent colour and parallax illustration layers. */
export interface OnboardingPage {
  title: string;
  body: string;
  color: string;
  shapes: OnboardingShape[];
}
type Shape = OnboardingShape;
type Page = OnboardingPage;

const ART_W = 260;
const ART_H = 220;
const tint = (hex: string, a: string) => `${hex}${a}`;
const DEFAULT_PAGES: Page[] = [
  {
    title: 'Plan your week in minutes',
    body: 'Drop tasks onto days and the planner balances your time for you.',
    color: colors.accent,
    shapes: [
      {
        depth: 0.12,
        style: {
          left: 30,
          top: 10,
          width: 200,
          height: 200,
          borderRadius: 100,
          backgroundColor: tint(colors.accent, '22'),
        },
      },
      {
        depth: 0.35,
        style: {
          left: 55,
          top: 55,
          width: 150,
          height: 110,
          borderRadius: radius.lg,
          backgroundColor: colors.surfaceRaised,
        },
        icon: 'event-note',
      },
      {
        depth: 0.6,
        float: true,
        style: {
          left: 180,
          top: 30,
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: colors.accent,
        },
        icon: 'check',
      },
      {
        depth: 0.85,
        float: true,
        style: {
          left: 36,
          top: 160,
          width: 26,
          height: 26,
          borderRadius: 7,
          backgroundColor: colors.warning,
          transform: [{ rotate: '18deg' }],
        },
      },
    ],
  },
  {
    title: 'Watch your progress grow',
    body: 'Streaks and weekly rings keep the small wins easy to see.',
    color: colors.teal,
    shapes: [
      {
        depth: 0.12,
        style: {
          left: 30,
          top: 10,
          width: 200,
          height: 200,
          borderRadius: 100,
          backgroundColor: tint(colors.teal, '22'),
        },
      },
      {
        depth: 0.35,
        style: {
          left: 70,
          top: 50,
          width: 120,
          height: 120,
          borderRadius: 60,
          borderWidth: 14,
          borderColor: colors.teal,
        },
      },
      {
        depth: 0.55,
        float: true,
        style: {
          left: 168,
          top: 120,
          width: 64,
          height: 64,
          borderRadius: radius.md,
          backgroundColor: colors.surfaceRaised,
        },
        icon: 'trending-up',
      },
      {
        depth: 0.85,
        float: true,
        style: {
          left: 40,
          top: 40,
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: colors.violet,
        },
      },
    ],
  },
  {
    title: 'Bring your people along',
    body: 'Share lists with family or teammates and stay in sync everywhere.',
    color: colors.pink,
    shapes: [
      {
        depth: 0.12,
        style: {
          left: 30,
          top: 10,
          width: 200,
          height: 200,
          borderRadius: 100,
          backgroundColor: tint(colors.pink, '22'),
        },
      },
      {
        depth: 0.3,
        style: {
          left: 50,
          top: 80,
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: colors.violet,
        },
        icon: 'person',
      },
      {
        depth: 0.45,
        style: {
          left: 140,
          top: 80,
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: colors.teal,
        },
        icon: 'person',
      },
      {
        depth: 0.65,
        float: true,
        style: {
          left: 94,
          top: 60,
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: colors.pink,
        },
        icon: 'favorite',
      },
    ],
  },
];

function Layer({
  shape,
  index,
  x,
  w,
  bob,
}: {
  shape: Shape;
  index: number;
  x: SharedValue<number>;
  w: number;
  bob: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const shift = interpolate(
      x.value,
      [(index - 1) * w, index * w, (index + 1) * w],
      [w * shape.depth, 0, -w * shape.depth]
    );
    return {
      transform: [
        { translateX: shift },
        { translateY: shape.float ? bob.value * -8 * shape.depth : 0 },
      ],
    };
  });
  return (
    <Animated.View style={[styles.shape, style]}>
      <View style={[styles.shapeFill, shape.style]}>
        {shape.icon ? <Icon name={shape.icon} size={28} color="#fff" /> : null}
      </View>
    </Animated.View>
  );
}

function PageView({
  page,
  index,
  x,
  w,
  bob,
}: {
  page: Page;
  index: number;
  x: SharedValue<number>;
  w: number;
  bob: SharedValue<number>;
}) {
  const text = useAnimatedStyle(() => {
    const range = [(index - 1) * w, index * w, (index + 1) * w];
    return {
      opacity: interpolate(x.value, range, [0, 1, 0], Extrapolation.CLAMP),
      transform: [
        { translateX: interpolate(x.value, range, [w * 0.25, 0, -w * 0.25]) },
      ],
    };
  });
  const scale = Math.min(1.2, (w - space.xl * 2) / ART_W);
  return (
    <View style={[styles.page, { width: w }]}>
      <View style={[styles.art, { transform: [{ scale }] }]}>
        {page.shapes.map((s, i) => (
          <Layer key={i} shape={s} index={index} x={x} w={w} bob={bob} />
        ))}
      </View>
      <Animated.View style={[styles.copy, text]}>
        <Text style={styles.title}>{page.title}</Text>
        <Text style={styles.body}>{page.body}</Text>
      </Animated.View>
    </View>
  );
}

function Dot({
  i,
  x,
  w,
  color,
}: {
  i: number;
  x: SharedValue<number>;
  w: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const range = [(i - 1) * w, i * w, (i + 1) * w];
    return {
      width: interpolate(x.value, range, [8, 26, 8], Extrapolation.CLAMP),
      backgroundColor: interpolateColor(x.value, range, [
        colors.textFaint,
        color,
        colors.textFaint,
      ]),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

export interface OnboardingProps {
  /** The pages. Defaults to three sample pages for a planner app. */
  pages?: OnboardingPage[];
  /** Called when the page in view changes. */
  onPageChange?: (index: number) => void;
  /** Called when "Get started" is tapped on the last page. */
  onFinish?: () => void;
  /** Title of the finished screen. null skips the finished screen (onFinish still fires). */
  doneTitle?: string | null;
  nextLabel?: string;
  finishLabel?: string;
  skipLabel?: string;
  replayLabel?: string;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

/** Paged onboarding with parallax illustration layers, a stretching dot indicator and a colour-shifting button. */
export function Onboarding({
  pages: PAGES = DEFAULT_PAGES,
  onPageChange,
  onFinish,
  doneTitle = 'You are all set',
  nextLabel = 'Next',
  finishLabel = 'Get started',
  skipLabel = 'Skip',
  replayLabel = 'Replay',
  haptics,
  style,
}: OnboardingProps) {
  const haptic = useHaptic(haptics);
  const [w, setW] = useState(0);
  const [page, setPage] = useState(0);
  const [done, setDone] = useState(false);
  const x = useSharedValue(0);
  const bob = useSharedValue(0);
  const ref = useAnimatedRef<Animated.ScrollView>();
  const last = PAGES.length - 1;

  useEffect(() => {
    bob.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [bob]);

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });
  const onPage = useLatest((p: number) => {
    setPage(p);
    haptic.select();
    onPageChange?.(p);
  });
  useAnimatedReaction(
    () => (w > 0 ? Math.round(x.value / w) : 0),
    (p, prev) => {
      if (prev !== null && p !== prev) {
        runOnJS(onPage)(p);
      }
    },
    [w]
  );

  const goTo = (p: number) =>
    ref.current?.scrollTo({ x: p * w, animated: true });
  const next = () => {
    if (page >= last) {
      haptic.success();
      onFinish?.();
      if (doneTitle !== null) {
        setDone(true);
      }
      return;
    }
    goTo(page + 1);
  };
  const restart = () => {
    setDone(false);
    ref.current?.scrollTo({ x: 0, animated: false });
  };

  const stops = PAGES.map((_, i) => i * Math.max(w, 1));
  const stopColors = PAGES.map((p) => p.color);
  const buttonStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(x.value, stops, stopColors),
  }));

  return (
    <View
      style={[styles.root, style]}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
    >
      {w > 0 ? (
        <Animated.ScrollView
          ref={ref}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {PAGES.map((p, i) => (
            <PageView key={p.title} page={p} index={i} x={x} w={w} bob={bob} />
          ))}
        </Animated.ScrollView>
      ) : (
        <View style={styles.flex} />
      )}
      <View style={styles.footer}>
        <View style={styles.dots}>
          {w > 0
            ? PAGES.map((p, i) => (
                <Dot key={p.title} i={i} x={x} w={w} color={p.color} />
              ))
            : null}
        </View>
        <Animated.View
          layout={LinearTransition.springify().damping(18)}
          style={[styles.button, buttonStyle]}
        >
          <Pressable
            onPress={next}
            style={styles.buttonHit}
            accessibilityRole="button"
            accessibilityLabel={page >= last ? finishLabel : 'Next page'}
          >
            <Animated.Text
              key={page >= last ? 'go' : 'next'}
              entering={FadeIn.duration(200)}
              style={styles.buttonText}
            >
              {page >= last ? finishLabel : nextLabel}
            </Animated.Text>
            <Icon name="arrow-forward" size={18} color="#fff" />
          </Pressable>
        </Animated.View>
      </View>
      {page < last && !done ? (
        <Pressable
          onPress={() => goTo(last)}
          style={styles.skip}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Skip to the last page"
        >
          <Text style={styles.skipText}>{skipLabel}</Text>
        </Pressable>
      ) : null}
      {done ? (
        <Animated.View entering={FadeIn} style={styles.done}>
          <Animated.View entering={ZoomIn.springify()} style={styles.doneBadge}>
            <Icon name="check" size={36} color="#fff" />
          </Animated.View>
          <Text style={styles.title}>{doneTitle}</Text>
          <Pressable
            onPress={restart}
            style={styles.again}
            accessibilityRole="button"
            accessibilityLabel="Replay onboarding"
          >
            <Text style={styles.skipText}>{replayLabel}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxl,
    paddingHorizontal: space.xl,
  },
  art: { width: ART_W, height: ART_H },
  shape: { ...StyleSheet.absoluteFill },
  shapeFill: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { alignItems: 'center', gap: space.sm, maxWidth: 420 },
  title: { ...type.title, fontSize: 26, textAlign: 'center' },
  body: {
    ...type.body,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingBottom: space.xl,
    paddingTop: space.md,
  },
  dots: { flexDirection: 'row', gap: space.sm },
  dot: { height: 8, borderRadius: 4 },
  button: { borderRadius: radius.pill, overflow: 'hidden' },
  buttonHit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md + 2,
    paddingHorizontal: space.xl,
  },
  buttonText: { ...type.body, color: '#fff', fontWeight: '700' },
  skip: {
    position: 'absolute',
    top: space.md,
    right: space.lg,
    paddingVertical: space.xs,
    paddingHorizontal: space.md,
  },
  skipText: { ...type.body, color: colors.textMuted, fontWeight: '600' },
  done: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
  },
  doneBadge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  again: {
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
});
