import { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Icon, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space, spring, type } from '../theme';

const LAYOUT = LinearTransition.springify().damping(20).stiffness(200);

/** One expandable card: the question is always visible, the answer opens below it. */
export interface ExpandingListItem {
  question: string;
  answer: string;
}

const FAQS: ExpandingListItem[] = [
  {
    question: 'Can I change my delivery day?',
    answer:
      'Yes. Open Plan settings and pick any weekday up to 48 hours before your next box ships. The new day applies from the following week onward.',
  },
  {
    question: 'How do I skip a week?',
    answer:
      'From the Upcoming tab, tap the week you want to skip and choose Skip this box. You will not be charged, and you can undo it until the order cut-off.',
  },
  {
    question: 'What if an ingredient is missing?',
    answer:
      'Report it from the order screen within three days of delivery. We credit the cost of the recipe straight back to your account, usually within a few minutes.',
  },
  {
    question: 'Is the packaging recyclable?',
    answer:
      'The box, paper bags and insulation liners can go in household recycling. Ice packs are filled with plant-based gel that can be emptied down the sink.',
  },
  {
    question: 'Can I pause my plan while travelling?',
    answer:
      'You can pause for up to eight weeks at a time. Your saved recipes and preferences stay exactly as they are for when you come back.',
  },
];

function FaqCard({
  q,
  a,
  open,
  onPress,
}: {
  q: string;
  a: string;
  open: boolean;
  onPress: () => void;
}) {
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = withSpring(open ? 1 : 0, spring);
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value * 180}deg` }],
  }));

  return (
    <Animated.View
      layout={LAYOUT}
      style={[styles.card, open && styles.cardOpen]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={q}
        accessibilityState={{ expanded: open }}
        style={styles.row}
      >
        <Text style={styles.question}>{q}</Text>
        <Animated.View style={chevron}>
          <Icon
            name="expand-more"
            size={24}
            color={open ? colors.accent : colors.textMuted}
          />
        </Animated.View>
      </Pressable>
      {open ? (
        <Animated.View
          entering={FadeIn.delay(80).duration(220)}
          exiting={FadeOut.duration(120)}
        >
          <Text style={styles.answer}>{a}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export interface ExpandingListProps {
  /** Cards in order. Only one is open at a time. */
  items?: ExpandingListItem[];
  /** Heading above the cards. */
  title?: string;
  /** Line under the heading; null hides it. */
  caption?: string | null;
  /** Line with a chat icon under the cards; null hides it. */
  footer?: string | null;
  /** Card open at first, or null for all closed. */
  initialOpenIndex?: number | null;
  /** Called with the open card's index, or null when the open card closes. */
  onToggle?: (openIndex: number | null) => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

export function ExpandingList({
  items = FAQS,
  title = 'Questions about your plan',
  caption = 'Tap a question to open it. Only one stays open at a time.',
  footer = 'Still stuck? Our support team replies within an hour.',
  initialOpenIndex = 0,
  onToggle,
  haptics,
  style,
}: ExpandingListProps) {
  const haptic = useHaptic(haptics);
  const [openIndex, setOpenIndex] = useState<number | null>(initialOpenIndex);

  const toggle = (index: number) => {
    haptic.select();
    const next = openIndex === index ? null : index;
    setOpenIndex(next);
    onToggle?.(next);
  };

  return (
    <ScrollView style={style} contentContainerStyle={styles.content}>
      <Animated.View layout={LAYOUT} style={styles.intro}>
        <Text style={styles.title}>{title}</Text>
        {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      </Animated.View>
      {items.map((item, i) => (
        <FaqCard
          key={item.question}
          q={item.question}
          a={item.answer}
          open={openIndex === i}
          onPress={() => toggle(i)}
        />
      ))}
      {footer ? (
        <Animated.View layout={LAYOUT} style={styles.footer}>
          <Icon name="chat-bubble" size={16} color={colors.textMuted} />
          <Text style={styles.caption}>{footer}</Text>
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.xl,
    gap: space.md,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    paddingBottom: space.xxl * 2,
  },
  intro: { gap: space.xs, marginBottom: space.sm },
  title: { ...type.heading, fontSize: 22 },
  caption: { ...type.caption, flexShrink: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardOpen: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.accentSoft,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
  },
  question: { ...type.body, fontWeight: '700', flex: 1 },
  answer: {
    ...type.body,
    color: colors.textMuted,
    lineHeight: 22,
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.sm,
  },
});
