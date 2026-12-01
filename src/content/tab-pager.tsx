import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Icon,
  useHaptic,
  useLatest,
  type Haptic,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, type } from '../theme';

const TAB_PAD = space.md;

function TabLabel({
  label,
  index,
  selected,
  position,
  onPress,
  onMeasure,
}: {
  label: string;
  index: number;
  selected: boolean;
  position: SharedValue<number>;
  onPress: () => void;
  onMeasure: (e: LayoutChangeEvent) => void;
}) {
  const colorStyle = useAnimatedStyle(() => {
    const distance = Math.min(1, Math.abs(position.value - index));
    return {
      color: interpolateColor(
        distance,
        [0, 1],
        [colors.text, colors.textFaint]
      ),
    };
  });
  return (
    <Pressable
      onPress={onPress}
      onLayout={onMeasure}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={styles.tab}
    >
      <Animated.Text style={[styles.tabText, colorStyle]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

function Overview() {
  // Two columns sized from the window: a percentage flexBasis does not resolve inside the paged ScrollView.
  const { width } = useWindowDimensions();
  const cardW = Math.floor(
    (Math.min(width, 640) - space.xl * 2 - space.md) / 2
  );
  const stats = [
    { label: 'Steps today', value: '8,412' },
    { label: 'Active minutes', value: '52' },
    { label: 'Sleep last night', value: '7h 20m' },
    { label: 'Resting heart rate', value: '58 bpm' },
  ];
  return (
    <View style={styles.statGrid}>
      {stats.map((s) => (
        <View key={s.label} style={[styles.stat, { width: cardW }]}>
          <Text style={styles.statValue}>{s.value}</Text>
          <Text style={styles.caption}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

function Activity() {
  const events: { icon: IconName; title: string; when: string }[] = [
    {
      icon: 'directions-run',
      title: 'Riverside loop, 6.4 km',
      when: 'Today, 07:12',
    },
    {
      icon: 'fitness-center',
      title: 'Strength session, 40 min',
      when: 'Yesterday, 18:30',
    },
    {
      icon: 'directions-run',
      title: 'Easy recovery jog, 3.0 km',
      when: 'Monday, 06:50',
    },
    { icon: 'event', title: 'Rest day', when: 'Sunday' },
    {
      icon: 'fitness-center',
      title: 'Mobility and core, 25 min',
      when: 'Saturday, 09:15',
    },
  ];
  return (
    <View>
      {events.map((e) => (
        <View key={e.title} style={styles.event}>
          <Icon name={e.icon} size={20} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.body}>{e.title}</Text>
            <Text style={styles.caption}>{e.when}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function Settings({ haptic }: { haptic: Haptic }) {
  const [values, setValues] = useState({
    reminders: true,
    weekly: false,
    metric: true,
  });
  const rows: { key: keyof typeof values; label: string }[] = [
    { key: 'reminders', label: 'Daily move reminders' },
    { key: 'weekly', label: 'Weekly summary email' },
    { key: 'metric', label: 'Use metric units' },
  ];
  return (
    <View>
      {rows.map((r) => (
        <View key={r.key} style={styles.setting}>
          <Text style={styles.body}>{r.label}</Text>
          <Switch
            value={values[r.key]}
            onValueChange={(v) => {
              haptic.select();
              setValues((prev) => ({ ...prev, [r.key]: v }));
            }}
            trackColor={{ true: colors.accent, false: colors.surfaceRaised }}
            accessibilityLabel={r.label}
          />
        </View>
      ))}
    </View>
  );
}

/** One tab: its label (also the page heading) and the page body under the heading. */
export interface TabPage {
  title: string;
  content: ReactNode;
}

function defaultPages(haptic: Haptic): TabPage[] {
  return [
    { title: 'Overview', content: <Overview /> },
    { title: 'Activity', content: <Activity /> },
    { title: 'Settings', content: <Settings haptic={haptic} /> },
  ];
}

export interface TabPagerProps {
  /** Tabs and their pages. Defaults to an Overview, Activity and Settings demo. */
  pages?: TabPage[];
  /** Called when a different page settles, by tap or swipe. */
  onChange?: (index: number) => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

export function TabPager({
  pages: pagesProp,
  onChange,
  haptics,
  style,
}: TabPagerProps) {
  const haptic = useHaptic(haptics);
  const pages = useMemo(
    () => pagesProp ?? defaultPages(haptic),
    [pagesProp, haptic]
  );
  const count = pages.length;
  const pagerRef = useAnimatedRef<Animated.ScrollView>();
  const [pageW, setPageW] = useState(0);
  const [active, setActive] = useState(0);
  const position = useSharedValue(0);
  const pageWidth = useSharedValue(1);
  const tabXs = useSharedValue<number[]>(new Array(count).fill(0));
  const tabWs = useSharedValue<number[]>(new Array(count).fill(0));
  const tabBoxes = useRef({
    xs: new Array<number>(count).fill(0),
    ws: new Array<number>(count).fill(0),
  });

  const onPage = useLatest((index: number) => {
    if (index !== active) {
      haptic.select();
      setActive(index);
      onChange?.(index);
    }
  });

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      position.value = e.contentOffset.x / pageWidth.value;
    },
    onMomentumEnd: (e) => {
      runOnJS(onPage)(Math.round(e.contentOffset.x / pageWidth.value));
    },
  });

  const measureTab = (index: number) => (e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    // Accumulate on the JS side; reading the shared value back right after a write can be stale.
    tabBoxes.current.xs[index] = x + TAB_PAD;
    tabBoxes.current.ws[index] = width - TAB_PAD * 2;
    tabXs.value = [...tabBoxes.current.xs];
    tabWs.value = [...tabBoxes.current.ws];
  };

  const goTo = (index: number) => {
    haptic.select();
    if (index !== active) {
      onChange?.(index);
    }
    setActive(index);
    pagerRef.current?.scrollTo({ x: index * pageW, animated: true });
  };

  const indicatorStyle = useAnimatedStyle(() => {
    const input = tabXs.value.map((_, i) => i);
    if (input.length < 2) {
      return {
        width: tabWs.value[0] ?? 0,
        transform: [{ translateX: tabXs.value[0] ?? 0 }],
      };
    }
    return {
      width: interpolate(position.value, input, tabWs.value, 'clamp'),
      transform: [
        {
          translateX: interpolate(position.value, input, tabXs.value, 'clamp'),
        },
      ],
    };
  });

  return (
    <View
      style={[styles.root, style]}
      onLayout={(e) => {
        const w = e.nativeEvent.layout.width;
        setPageW(w);
        pageWidth.value = Math.max(1, w);
      }}
    >
      <View style={styles.tabs} accessibilityRole="tablist">
        {pages.map(({ title: label }, i) => (
          <TabLabel
            key={label}
            label={label}
            index={i}
            selected={i === active}
            position={position}
            onPress={() => goTo(i)}
            onMeasure={measureTab(i)}
          />
        ))}
        <Animated.View style={[styles.indicator, indicatorStyle]} />
      </View>
      <Animated.ScrollView
        ref={pagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.pager}
      >
        {pages.map((page) => (
          <ScrollView
            key={page.title}
            style={{ width: pageW }}
            contentContainerStyle={styles.page}
          >
            <Text style={styles.pageTitle}>{page.title}</Text>
            {page.content}
          </ScrollView>
        ))}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tabs: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  tab: { paddingHorizontal: TAB_PAD, paddingVertical: space.md },
  tabText: { fontSize: 15, fontWeight: '700' },
  indicator: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  pager: { flex: 1 },
  page: { padding: space.xl, gap: space.lg, paddingBottom: space.xxl * 2 },
  pageTitle: { ...type.title, fontSize: 24 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.xs,
  },
  statValue: { ...type.title, fontSize: 24 },
  caption: { ...type.caption },
  body: { ...type.body, fontWeight: '600' },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
});
