import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Hint, haptic } from '../../shared';
import { colors, radius, space, type } from '../../theme';

const HEADLINE = 'Small details are what make an interface feel alive';
const PARAGRAPH = 'Good motion explains what just changed, guides the eye to what matters next, and then gets quietly out of the way.';

const SPEEDS = [
  { label: 'Slow', word: 150, letter: 32 },
  { label: 'Normal', word: 85, letter: 18 },
  { label: 'Fast', word: 40, letter: 8 },
] as const;

/** One word or letter that fades and rises into place after `delay` ms. Replays whenever `run` changes. */
function Piece({ text, delay, run, rise, style }: { text: string; delay: number; run: number; rise: number; style: TextStyle }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(delay, withSpring(1, { damping: 16, stiffness: 120 }));
  }, [run, delay, progress]);

  const animated = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: Math.min(1, Math.max(0, p)),
      transform: [{ translateY: (1 - p) * rise }, { scale: 0.94 + 0.06 * p }],
    };
  });

  return <Animated.Text style={[style, animated]}>{text}</Animated.Text>;
}

export default function StaggeredWords() {
  const [run, setRun] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(1);
  const speed = SPEEDS[speedIndex];

  const words = HEADLINE.split(' ');
  const paragraphWords = PARAGRAPH.split(' ');
  const paragraphStart = words.length * speed.word + 250;

  const replay = () => {
    haptic.light();
    setRun((r) => r + 1);
  };

  const pickSpeed = (index: number) => {
    haptic.select();
    setSpeedIndex(index);
    setRun((r) => r + 1);
  };

  // Running letter index across the whole paragraph, so the stagger flows across word breaks.
  let letterIndex = 0;

  return (
    <View style={styles.root}>
      <View style={styles.copy} accessible accessibilityLabel={`${HEADLINE}. ${PARAGRAPH}`}>
        <Text style={styles.kicker}>Motion notes</Text>
        <View style={styles.wrap}>
          {words.map((word, i) => (
            <Piece key={`${word}-${i}`} text={word} delay={i * speed.word} run={run} rise={18} style={styles.headlineWord} />
          ))}
        </View>
        <View style={styles.wrap}>
          {paragraphWords.map((word, w) => (
            <View key={`${word}-${w}`} style={styles.letterWord}>
              {word.split('').map((letter, l) => {
                const delay = paragraphStart + letterIndex * speed.letter;
                letterIndex += 1;
                return <Piece key={l} text={letter} delay={delay} run={run} rise={8} style={styles.letter} />;
              })}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.controls}>
        <View style={styles.segment} accessibilityRole="radiogroup">
          {SPEEDS.map((s, i) => {
            const selected = i === speedIndex;
            return (
              <Pressable
                key={s.label}
                onPress={() => pickSpeed(i)}
                accessibilityRole="radio"
                accessibilityLabel={`${s.label} speed`}
                accessibilityState={{ selected }}
                style={[styles.segmentItem, selected && styles.segmentItemOn]}
              >
                <Text style={[styles.segmentText, selected && styles.segmentTextOn]}>{s.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable
          onPress={replay}
          accessibilityRole="button"
          accessibilityLabel="Replay animation"
          style={({ pressed }) => [styles.replay, pressed && { opacity: 0.75 }]}
        >
          <MaterialIcons name="replay" size={18} color="#fff" />
          <Text style={styles.replayText}>Replay</Text>
        </Pressable>
        <Hint>Words rise in one by one, then the paragraph types itself letter by letter.</Hint>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: space.xl, justifyContent: 'space-between', paddingBottom: space.xxl },
  copy: { gap: space.lg, maxWidth: 560, width: '100%', alignSelf: 'center', marginTop: space.xl },
  kicker: { ...type.caption, color: colors.accent, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 },
  headlineWord: { ...type.title, fontSize: 32, lineHeight: 40 },
  letterWord: { flexDirection: 'row' },
  letter: { ...type.body, fontSize: 17, lineHeight: 26, color: colors.textMuted },
  controls: { gap: space.md, alignItems: 'center' },
  segment: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: space.xs },
  segmentItem: { paddingVertical: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill },
  segmentItemOn: { backgroundColor: colors.surfaceRaised },
  segmentText: { ...type.caption, fontWeight: '600' },
  segmentTextOn: { color: colors.text },
  replay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.accent,
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
  },
  replayText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
