import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { haptic } from '../../shared';
import { colors, radius, space, spring, type } from '../../theme';

const LAYOUT = LinearTransition.springify().damping(20).stiffness(200);

const FAQS: { q: string; a: string }[] = [
  {
    q: 'Can I change my delivery day?',
    a: 'Yes. Open Plan settings and pick any weekday up to 48 hours before your next box ships. The new day applies from the following week onward.',
  },
  {
    q: 'How do I skip a week?',
    a: 'From the Upcoming tab, tap the week you want to skip and choose Skip this box. You will not be charged, and you can undo it until the order cut-off.',
  },
  {
    q: 'What if an ingredient is missing?',
    a: 'Report it from the order screen within three days of delivery. We credit the cost of the recipe straight back to your account, usually within a few minutes.',
  },
  {
    q: 'Is the packaging recyclable?',
    a: 'The box, paper bags and insulation liners can go in household recycling. Ice packs are filled with plant-based gel that can be emptied down the sink.',
  },
  {
    q: 'Can I pause my plan while travelling?',
    a: 'You can pause for up to eight weeks at a time. Your saved recipes and preferences stay exactly as they are for when you come back.',
  },
];

function FaqCard({ q, a, open, onPress }: { q: string; a: string; open: boolean; onPress: () => void }) {
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.value = withSpring(open ? 1 : 0, spring);
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));

  return (
    <Animated.View layout={LAYOUT} style={[styles.card, open && styles.cardOpen]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={q}
        accessibilityState={{ expanded: open }}
        style={styles.row}
      >
        <Text style={styles.question}>{q}</Text>
        <Animated.View style={chevron}>
          <MaterialIcons name="expand-more" size={24} color={open ? colors.accent : colors.textMuted} />
        </Animated.View>
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.delay(80).duration(220)} exiting={FadeOut.duration(120)}>
          <Text style={styles.answer}>{a}</Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export default function ExpandingList() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (index: number) => {
    haptic.select();
    setOpenIndex((current) => (current === index ? null : index));
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Animated.View layout={LAYOUT} style={styles.intro}>
        <Text style={styles.title}>Questions about your plan</Text>
        <Text style={styles.caption}>Tap a question to open it. Only one stays open at a time.</Text>
      </Animated.View>
      {FAQS.map((item, i) => (
        <FaqCard key={item.q} q={item.q} a={item.a} open={openIndex === i} onPress={() => toggle(i)} />
      ))}
      <Animated.View layout={LAYOUT} style={styles.footer}>
        <MaterialIcons name="chat-bubble" size={16} color={colors.textMuted} />
        <Text style={styles.caption}>Still stuck? Our support team replies within an hour.</Text>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.xl, gap: space.md, maxWidth: 620, width: '100%', alignSelf: 'center', paddingBottom: space.xxl * 2 },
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
  cardOpen: { backgroundColor: colors.surfaceRaised, borderColor: colors.accentSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  question: { ...type.body, fontWeight: '700', flex: 1 },
  answer: { ...type.body, color: colors.textMuted, lineHeight: 22, paddingHorizontal: space.lg, paddingBottom: space.lg },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
});
