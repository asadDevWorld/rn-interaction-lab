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
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Icon, useHaptic, useLatest, type HapticsHandler } from '../shared';
import { colors, radius, space, spring, type } from '../theme';

const TITLE = 'What actually happens inside a coffee roaster';

export interface ArticleSection {
  heading: string;
  body: string;
}

const KICKER = 'Field notes, 6 min read';
const FOOTER = 'Thanks for reading.';

const SECTIONS: ArticleSection[] = [
  {
    heading: 'Green to yellow',
    body: 'Raw coffee arrives as dense, grassy-smelling green seeds holding around ten percent water. For the first few minutes in the drum, the roaster is mostly boiling that water away. The beans pale to straw yellow and the room starts to smell like toasted bread and cut hay.',
  },
  {
    heading: 'The browning reactions',
    body: 'Once the beans dry out, sugars and amino acids begin reacting with each other. Hundreds of new aroma compounds form in a matter of minutes. The colour shifts from tan to cinnamon, and the roaster watches the temperature curve closely, because a rise that is too fast scorches the outside while the centre lags behind.',
  },
  {
    heading: 'First crack',
    body: 'Pressure builds inside each bean as steam and carbon dioxide try to escape through cell walls that were never meant to stretch. Eventually they give way with an audible pop, a lot like popcorn. Most light roasts are pulled from the drum within a minute or two of this moment, keeping the bright, fruity acids intact.',
  },
  {
    heading: 'Development time',
    body: 'The stretch between first crack and the end of the roast is where much of the character is decided. Extend it and acidity softens into caramel and chocolate; cut it short and the cup can taste sharp or under-baked. Many roasters aim for this phase to be somewhere around a fifth of the total roast time.',
  },
  {
    heading: 'Second crack and beyond',
    body: 'Push the heat further and a quieter, crackling second crack begins as the bean structure itself starts to fracture. Oils migrate to the surface and the flavour leans toward smoke and bittersweet cocoa. Go much past this point and the origin character is replaced almost entirely by the taste of the roast.',
  },
  {
    heading: 'Cooling and resting',
    body: 'The beans drop into a cooling tray where paddles stir them while a fan pulls air through, stopping the reactions within a few minutes. Freshly roasted coffee is still releasing gas, so most roasters let it rest for several days before brewing. That patience is rewarded with a sweeter, more even cup.',
  },
];

export interface ScrollProgressProps {
  /** Large title at the top; it docks into the compact header as you scroll. */
  title?: string;
  /** Small coloured line above the title. */
  kicker?: string;
  /** Article body, one heading and paragraph per section. */
  sections?: ArticleSection[];
  /** Closing line under the last section. */
  footer?: string;
  /** Called with true when the reader passes halfway (the back-to-top button shows) and false when back above it. */
  onHalfway?: (pastHalfway: boolean) => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

export function ScrollProgress({
  title = TITLE,
  kicker = KICKER,
  sections = SECTIONS,
  footer = FOOTER,
  onHalfway,
  haptics,
  style,
}: ScrollProgressProps) {
  const haptic = useHaptic(haptics);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const progress = useSharedValue(0);
  const topAnim = useSharedValue(0);
  const [showTop, setShowTop] = useState(false);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
    const max = Math.max(1, e.contentSize.height - e.layoutMeasurement.height);
    progress.value = Math.min(1, Math.max(0, e.contentOffset.y / max));
  });

  const setTopVisible = useLatest((visible: boolean) => {
    setShowTop(visible);
    onHalfway?.(visible);
  });
  useAnimatedReaction(
    () => progress.value > 0.5,
    (now, before) => {
      if (now !== before) {
        topAnim.value = withSpring(now ? 1 : 0, spring);
        runOnJS(setTopVisible)(now);
      }
    }
  );

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.value }],
  }));
  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [60, 110], [0, 1], Extrapolation.CLAMP),
  }));
  const compactTitleStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(
          scrollY.value,
          [60, 120],
          [12, 0],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));
  const bigTitleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, 100], [1, 0], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(
          scrollY.value,
          [-100, 0, 120],
          [-30, 0, 40],
          Extrapolation.CLAMP
        ),
      },
      {
        scale: interpolate(
          scrollY.value,
          [-100, 0, 120],
          [1.08, 1, 0.82],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));
  const topButtonStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, topAnim.value),
    transform: [{ scale: 0.6 + 0.4 * topAnim.value }],
  }));

  const backToTop = () => {
    haptic.light();
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  return (
    <View style={[styles.root, style]}>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
      >
        <Animated.View style={[styles.bigTitleWrap, bigTitleStyle]}>
          <Text style={styles.kicker}>{kicker}</Text>
          <Text style={styles.bigTitle} accessibilityRole="header">
            {title}
          </Text>
        </Animated.View>
        {sections.map((s) => (
          <View key={s.heading} style={styles.section}>
            <Text style={styles.heading}>{s.heading}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}
        <Text style={styles.end}>{footer}</Text>
      </Animated.ScrollView>

      <Animated.View pointerEvents="none" style={[styles.header, headerStyle]}>
        <Animated.Text
          numberOfLines={1}
          style={[styles.compactTitle, compactTitleStyle]}
        >
          {title}
        </Animated.Text>
      </Animated.View>
      <View pointerEvents="none" style={styles.track}>
        <Animated.View style={[styles.bar, barStyle]} />
      </View>

      <Animated.View
        pointerEvents={showTop ? 'auto' : 'none'}
        style={[styles.topButtonWrap, topButtonStyle]}
      >
        <Pressable
          onPress={backToTop}
          accessibilityRole="button"
          accessibilityLabel="Back to top"
          style={styles.topButton}
        >
          <Icon name="arrow-upward" size={22} color="#fff" />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: space.xl,
    paddingBottom: 120,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  bigTitleWrap: {
    gap: space.sm,
    marginBottom: space.xl,
    transformOrigin: 'left',
  },
  kicker: {
    ...type.caption,
    color: colors.accent,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  bigTitle: { ...type.title, fontSize: 30, lineHeight: 36 },
  section: { gap: space.sm, marginBottom: space.xl },
  heading: { ...type.heading },
  body: { ...type.body, fontSize: 16, lineHeight: 25, color: '#D3D6DC' },
  end: { ...type.caption, textAlign: 'center', marginTop: space.lg },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 48,
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    overflow: 'hidden',
  },
  compactTitle: { ...type.body, fontWeight: '700', textAlign: 'center' },
  track: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  bar: { flex: 1, backgroundColor: colors.accent, transformOrigin: 'left' },
  topButtonWrap: { position: 'absolute', right: space.xl, bottom: space.xxl },
  topButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
});
