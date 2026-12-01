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
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  Hint,
  Icon,
  useHaptic,
  useLatest,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, spring, type } from '../theme';

const CARD_H = 80;
const GAP = 10;
const PEEK = 10;

/** One notification card. `icon` is a Material Icons name drawn on a `tint` square. */
export interface Notification {
  id: string;
  app: string;
  icon: IconName;
  tint: string;
  title: string;
  body: string;
  time: string;
}

const NOTES: Notification[] = [
  {
    id: 'msg',
    app: 'Messages',
    icon: 'chat-bubble',
    tint: colors.success,
    title: 'Rosa Alvarez',
    body: 'Running ten minutes late, save me a seat by the window?',
    time: 'now',
  },
  {
    id: 'cal',
    app: 'Calendar',
    icon: 'event',
    tint: colors.danger,
    title: 'Design review in 15 minutes',
    body: 'Room 4B, bring the onboarding prototype',
    time: '5m',
  },
  {
    id: 'ship',
    app: 'Deliveries',
    icon: 'local-shipping',
    tint: colors.warning,
    title: 'Your parcel is out for delivery',
    body: 'Expected between 2pm and 4pm today',
    time: '22m',
  },
  {
    id: 'pay',
    app: 'Wallet',
    icon: 'payments',
    tint: colors.accent,
    title: 'Dan sent you $18.50',
    body: 'For the pizza on Friday',
    time: '1h',
  },
  {
    id: 'fit',
    app: 'Fitness',
    icon: 'fitness-center',
    tint: colors.pink,
    title: 'You closed your move goal',
    body: '7 day streak, nice work',
    time: '3h',
  },
];

function NoteCard(props: {
  note: Notification;
  index: number;
  expanded: boolean;
  swipeable: boolean;
  onDismiss: (id: string) => void;
}) {
  const { note, index, expanded, swipeable, onDismiss } = props;
  const { width } = useWindowDimensions();
  const open = useSharedValue(expanded ? 1 : 0);
  const slot = useSharedValue(index);
  const swipeX = useSharedValue(0);

  useEffect(() => {
    open.value = withDelay(
      expanded ? index * 30 : 0,
      withSpring(expanded ? 1 : 0, spring)
    );
  }, [expanded, index, open]);
  useEffect(() => {
    slot.value = withSpring(index, spring);
  }, [index, slot]);

  const dismiss = useLatest(() => onDismiss(note.id));
  const pan = usePanGesture({
    enabled: swipeable,
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      swipeX.value = e.translationX;
    },
    onDeactivate: (e) => {
      'worklet';
      if (
        Math.abs(e.translationX) > width * 0.35 ||
        Math.abs(e.velocityX) > 900
      ) {
        const dir = e.translationX > 0 ? 1 : -1;
        swipeX.value = withTiming(dir * width, { duration: 200 }, (done) => {
          if (done) {
            runOnJS(dismiss)();
          }
        });
      } else {
        swipeX.value = withSpring(0, spring);
      }
    },
  });

  const style = useAnimatedStyle(() => {
    const depth = Math.min(slot.value, 3);
    const collapsedY = depth * PEEK;
    const expandedY = slot.value * (CARD_H + GAP);
    const o = open.value;
    const collapsedOpacity = slot.value >= 3 ? 0 : 1 - depth * 0.3;
    return {
      opacity: collapsedOpacity + (1 - collapsedOpacity) * o,
      transform: [
        { translateX: swipeX.value },
        { translateY: collapsedY + (expandedY - collapsedY) * o },
        { scale: 1 - depth * 0.05 * (1 - o) },
      ],
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        collapsable={false}
        style={[styles.card, { zIndex: 100 - index }, style]}
      >
        <View style={[styles.icon, { backgroundColor: note.tint }]}>
          <Icon name={note.icon} size={20} color="#fff" />
        </View>
        <View style={styles.cardText}>
          <View style={styles.cardMeta}>
            <Text style={styles.app}>{note.app}</Text>
            <Text style={styles.time}>{note.time}</Text>
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {note.title}
          </Text>
          <Text style={styles.body} numberOfLines={1}>
            {note.body}
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export interface NotificationStackProps {
  /** Notifications from newest (top of the stack) to oldest. */
  notifications?: Notification[];
  /** Heading; the count is appended in brackets. */
  title?: string;
  /** Called after a notification is swiped away. */
  onDismiss?: (notification: Notification) => void;
  /** Called when the stack fans out or collapses. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Called when Restore brings the notifications back after the last one is dismissed. */
  onRestore?: () => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

export function NotificationStack({
  notifications = NOTES,
  title = 'Notifications',
  onDismiss,
  onExpandedChange,
  onRestore,
  haptics,
  style,
}: NotificationStackProps) {
  const haptic = useHaptic(haptics);
  const [notes, setNotes] = useState<Notification[]>(notifications);
  const [expanded, setExpanded] = useState(false);
  const height = useSharedValue(CARD_H + PEEK * 2);

  const count = notes.length;
  useEffect(() => {
    const target =
      count === 0
        ? 0
        : expanded
          ? count * (CARD_H + GAP) - GAP
          : CARD_H + Math.min(count - 1, 2) * PEEK;
    height.value = withSpring(target, spring);
  }, [count, expanded, height]);

  const heightStyle = useAnimatedStyle(() => ({ height: height.value }));

  const dismiss = useLatest((id: string) => {
    haptic.light();
    const gone = notes.find((n) => n.id === id);
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    if (next.length <= 1 && expanded) {
      setExpanded(false);
      onExpandedChange?.(false);
    }
    if (gone) {
      onDismiss?.(gone);
    }
  });

  const toggle = (value: boolean) => {
    haptic.select();
    setExpanded(value);
    onExpandedChange?.(value);
  };

  const restore = () => {
    setNotes(notifications);
    onRestore?.();
  };

  return (
    <ScrollView style={style} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.heading}>{`${title} (${count})`}</Text>
        {expanded ? (
          <Animated.View entering={FadeIn} exiting={FadeOut}>
            <Pressable
              onPress={() => toggle(false)}
              accessibilityRole="button"
              accessibilityLabel="Show less"
              style={styles.less}
              hitSlop={8}
            >
              <Icon name="unfold-less" size={18} color={colors.text} />
              <Text style={styles.lessText}>Show less</Text>
            </Pressable>
          </Animated.View>
        ) : null}
      </View>

      <Animated.View style={[styles.stack, heightStyle]}>
        {notes.map((note, i) => (
          <NoteCard
            key={note.id}
            note={note}
            index={i}
            expanded={expanded}
            swipeable={expanded || count === 1}
            onDismiss={dismiss}
          />
        ))}
        {!expanded && count > 1 ? (
          <Pressable
            onPress={() => toggle(true)}
            accessibilityRole="button"
            accessibilityLabel={`Expand ${count} notifications`}
            accessibilityState={{ expanded: false }}
            style={[StyleSheet.absoluteFill, { zIndex: 200 }]}
          />
        ) : null}
      </Animated.View>

      {count === 0 ? (
        <Animated.View entering={FadeIn} style={styles.emptyWrap}>
          <Text style={styles.empty}>You are all caught up</Text>
          <Pressable
            onPress={restore}
            accessibilityRole="button"
            accessibilityLabel="Restore notifications"
            style={styles.restore}
          >
            <Icon name="restart-alt" size={18} color="#fff" />
            <Text style={styles.restoreText}>Restore</Text>
          </Pressable>
        </Animated.View>
      ) : (
        <Hint>
          {expanded
            ? 'Swipe a notification sideways to dismiss it.'
            : `Tap the stack to see all ${count}.`}
        </Hint>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.xl,
    gap: space.lg,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: space.xxl * 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
  },
  heading: { ...type.heading },
  less: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.surfaceRaised,
    paddingVertical: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  lessText: { ...type.caption, color: colors.text, fontWeight: '600' },
  stack: { width: '100%' },
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: CARD_H,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: { flex: 1, gap: 1 },
  cardMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  app: {
    ...type.caption,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  time: { ...type.caption, fontSize: 12 },
  title: { ...type.body, fontWeight: '700' },
  body: { ...type.caption, color: '#C5C9D2' },
  emptyWrap: { alignItems: 'center', gap: space.md, paddingTop: space.xl },
  empty: { ...type.heading, color: colors.textMuted },
  restore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.accent,
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
  },
  restoreText: { color: '#fff', fontWeight: '700' },
});
