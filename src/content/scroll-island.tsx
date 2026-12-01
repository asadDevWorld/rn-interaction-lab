import { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
  runOnJS,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Icon,
  useHaptic,
  useLatest,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, spring, type } from '../theme';

const PILL_H = 40;
const ROW_H = 42;
const PILL_PAD = 40;
const OPEN_W = 240;
const TOP_CLEARANCE = 64;

/** One row in the feed. `icon` is a Material Icons name. */
export interface FeedItem {
  icon: IconName;
  title: string;
  meta: string;
}

/** A titled group of rows; its title is what the pill shows. */
export interface FeedSection {
  title: string;
  items: FeedItem[];
}

const SECTIONS: FeedSection[] = [
  {
    title: 'Today',
    items: [
      {
        icon: 'directions-run',
        title: 'Morning run along the canal',
        meta: '5.2 km, 27 min',
      },
      { icon: 'payments', title: 'Paid the electricity bill', meta: '$64.20' },
      {
        icon: 'event',
        title: 'Dentist appointment booked',
        meta: 'Thursday, 9:30',
      },
      {
        icon: 'bookmark',
        title: 'Saved a sourdough recipe',
        meta: 'From your reading list',
      },
    ],
  },
  {
    title: 'Yesterday',
    items: [
      {
        icon: 'local-shipping',
        title: 'Desk lamp delivered',
        meta: 'Left with the concierge',
      },
      {
        icon: 'fitness-center',
        title: 'Upper body session',
        meta: '45 min, 6 exercises',
      },
      {
        icon: 'chat-bubble',
        title: 'Replied to the book club thread',
        meta: '3 new messages',
      },
    ],
  },
  {
    title: 'Earlier this week',
    items: [
      {
        icon: 'flight',
        title: 'Flight check-in opened',
        meta: 'Lisbon, Saturday 07:10',
      },
      {
        icon: 'payments',
        title: 'Split dinner with Rosa',
        meta: '$23.75 each',
      },
      { icon: 'directions-run', title: 'Evening walk', meta: '3.1 km, 41 min' },
      {
        icon: 'settings',
        title: 'Turned on two-step sign in',
        meta: 'Account security',
      },
    ],
  },
  {
    title: 'Last week',
    items: [
      { icon: 'event', title: 'Team offsite', meta: 'Two days, 14 people' },
      { icon: 'bookmark', title: 'Finished a novel', meta: '412 pages' },
      {
        icon: 'local-shipping',
        title: 'Returned running shoes',
        meta: 'Refund on the way',
      },
    ],
  },
  {
    title: 'Earlier this month',
    items: [
      {
        icon: 'fitness-center',
        title: 'New personal best',
        meta: 'Deadlift, 110 kg',
      },
      {
        icon: 'payments',
        title: 'Annual subscription renewed',
        meta: '$48.00',
      },
      {
        icon: 'chat-bubble',
        title: 'Joined the cycling group',
        meta: '58 members',
      },
      {
        icon: 'flight',
        title: 'Booked a weekend away',
        meta: 'Two nights by the coast',
      },
    ],
  },
];

export interface ScrollIslandProps {
  /** Feed sections; the pill names the one at the top of the screen. */
  sections?: FeedSection[];
  /** Called when the section under the pill changes while scrolling. */
  onSectionChange?: (index: number) => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

export function ScrollIsland({
  sections = SECTIONS,
  onSectionChange,
  haptics,
  style,
}: ScrollIslandProps) {
  const haptic = useHaptic(haptics);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const headerYs = useSharedValue<number[]>([]);
  const headerYsJs = useRef<number[]>([]);
  const current = useSharedValue(0);
  const lastY = useSharedValue(0);
  const stretch = useSharedValue(0);
  const pillW = useSharedValue(120);
  const pillH = useSharedValue(PILL_H);
  const [section, setSection] = useState(0);
  const [open, setOpen] = useState(false);
  const [labelWidths, setLabelWidths] = useState<number[]>([]);

  useEffect(() => {
    const labelW = labelWidths[section] ?? 80;
    pillW.value = withSpring(open ? OPEN_W : labelW + PILL_PAD, spring);
    pillH.value = withSpring(
      open ? sections.length * ROW_H + space.md * 2 : PILL_H,
      spring
    );
  }, [open, section, labelWidths, pillW, pillH, sections.length]);

  const onSection = useLatest((index: number) => {
    haptic.select();
    setSection(index);
    onSectionChange?.(index);
  });

  const onScroll = useAnimatedScrollHandler((e) => {
    const y = e.contentOffset.y;
    const dy = Math.abs(y - lastY.value);
    lastY.value = y;
    let index = 0;
    const ys = headerYs.value;
    for (let i = 0; i < ys.length; i += 1) {
      const headerY = ys[i];
      if (headerY !== undefined && headerY <= y + TOP_CLEARANCE + 8) {
        index = i;
      }
    }
    if (index !== current.value) {
      current.value = index;
      runOnJS(onSection)(index);
    }
    // Fast scrolling stretches the pill a little; it springs back once the scroll calms down.
    const target = Math.min(1, dy / 60);
    if (target > 0.15) {
      stretch.value = withSequence(
        withTiming(Math.max(target, stretch.value), { duration: 60 }),
        withSpring(0, { damping: 12, stiffness: 160 })
      );
    }
  });

  const recordHeader = (index: number, y: number) => {
    const next = [...headerYsJs.current];
    next[index] = y;
    headerYsJs.current = next;
    headerYs.value = next;
  };

  const jumpTo = (index: number) => {
    haptic.light();
    setOpen(false);
    const y = headerYsJs.current[index] ?? 0;
    scrollRef.current?.scrollTo({
      y: Math.max(0, y - TOP_CLEARANCE),
      animated: true,
    });
  };

  const pillStyle = useAnimatedStyle(() => ({
    width: pillW.value,
    height: pillH.value,
    transform: [
      { scaleX: 1 + stretch.value * 0.14 },
      { scaleY: 1 - stretch.value * 0.08 },
    ],
  }));

  return (
    <View style={[styles.root, style]}>
      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.content}
      >
        {sections.map((s, si) => (
          <View
            key={s.title}
            onLayout={(e) => recordHeader(si, e.nativeEvent.layout.y)}
          >
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {s.title}
            </Text>
            {s.items.map((item) => (
              <View key={item.title} style={styles.item}>
                <View style={styles.itemIcon}>
                  <Icon name={item.icon} size={20} color={colors.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <Text style={styles.itemMeta}>{item.meta}</Text>
                </View>
              </View>
            ))}
          </View>
        ))}
      </Animated.ScrollView>

      {/* Invisible copies of every label, measured once so the pill knows each target width. */}
      <View style={styles.measure} pointerEvents="none">
        {sections.map((s, i) => (
          <Text
            key={s.title}
            style={styles.pillText}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              setLabelWidths((prev) => {
                const next = [...prev];
                next[i] = w;
                return next;
              });
            }}
          >
            {s.title}
          </Text>
        ))}
      </View>

      {open ? (
        <Animated.View
          entering={FadeIn}
          exiting={FadeOut}
          style={[StyleSheet.absoluteFill, styles.scrim]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            accessibilityLabel="Close section list"
          />
        </Animated.View>
      ) : null}

      <View style={styles.pillHost} pointerEvents="box-none">
        <Animated.View style={[styles.pill, pillStyle]}>
          {open ? (
            <Animated.View entering={FadeIn.delay(80)} style={styles.list}>
              {sections.map((s, i) => (
                <Pressable
                  key={s.title}
                  onPress={() => jumpTo(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`Jump to ${s.title}`}
                  accessibilityState={{ selected: i === section }}
                  style={styles.listRow}
                >
                  <Text
                    style={[
                      styles.listText,
                      i === section && { color: colors.accent },
                    ]}
                    numberOfLines={1}
                  >
                    {s.title}
                  </Text>
                  {i === section ? (
                    <Icon name="check" size={18} color={colors.accent} />
                  ) : null}
                </Pressable>
              ))}
            </Animated.View>
          ) : (
            <Pressable
              style={styles.pillButton}
              onPress={() => {
                haptic.light();
                setOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Current section ${sections[section]?.title ?? ''}. Show all sections`}
            >
              <Animated.Text
                key={section}
                entering={FadeInDown.springify()}
                exiting={FadeOutUp.duration(120)}
                style={styles.pillText}
                numberOfLines={1}
              >
                {sections[section]?.title}
              </Animated.Text>
            </Pressable>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: space.xl,
    paddingTop: TOP_CLEARANCE,
    paddingBottom: 200,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  sectionTitle: {
    ...type.heading,
    fontSize: 20,
    marginTop: space.xl,
    marginBottom: space.md,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { ...type.body, fontWeight: '600' },
  itemMeta: { ...type.caption, marginTop: 2 },
  measure: {
    position: 'absolute',
    opacity: 0,
    top: -1000,
    left: 0,
    alignItems: 'flex-start',
  },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  pillHost: {
    position: 'absolute',
    top: space.md,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    borderRadius: PILL_H / 2,
    backgroundColor: '#000',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.14)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  pillButton: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pillText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  list: { padding: space.md },
  listRow: {
    height: ROW_H,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.sm,
  },
  listText: { ...type.body, fontWeight: '600', flex: 1 },
});
