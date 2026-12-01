import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import { Hint, Icon, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space, type } from '../theme';

const HEADLINE = 'Small details are what make an interface feel alive';
const PARAGRAPH =
  'Good motion explains what just changed, guides the eye to what matters next, and then gets quietly out of the way.';

const KICKER = 'Motion notes';

/** One speed option: ms between headline words and between paragraph letters. */
export interface StaggerSpeed {
  label: string;
  word: number;
  letter: number;
}

const SPEEDS: StaggerSpeed[] = [
  { label: 'Slow', word: 150, letter: 32 },
  { label: 'Normal', word: 85, letter: 18 },
  { label: 'Fast', word: 40, letter: 8 },
];

export interface StaggeredWordsProps {
  /** Small coloured label above the headline. */
  kicker?: string;
  /** Rises in word by word. */
  headline?: string;
  /** Types itself letter by letter after the headline. */
  paragraph?: string;
  /** Speed choices shown in the segmented control. */
  speeds?: StaggerSpeed[];
  /** Index into `speeds` selected at first. */
  initialSpeedIndex?: number;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT =
  'Words rise in one by one, then the paragraph types itself letter by letter.';

/** One word or letter that fades and rises into place after `delay` ms. Replays whenever `run` changes. */
function Piece({
  text,
  delay,
  run,
  rise,
  style,
}: {
  text: string;
  delay: number;
  run: number;
  rise: number;
  style: TextStyle;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      delay,
      withSpring(1, { damping: 16, stiffness: 120 })
    );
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

export function StaggeredWords({
  kicker = KICKER,
  headline = HEADLINE,
  paragraph = PARAGRAPH,
  speeds = SPEEDS,
  initialSpeedIndex = 1,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: StaggeredWordsProps) {
  const haptic = useHaptic(haptics);
  const [run, setRun] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(initialSpeedIndex);
  const speed = speeds[speedIndex] ?? speeds[0] ?? SPEEDS[1]!;

  const words = headline.split(' ');
  const paragraphWords = paragraph.split(' ');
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
    <View style={[styles.root, style]}>
      <View
        style={styles.copy}
        accessible
        accessibilityLabel={`${headline}. ${paragraph}`}
      >
        <Text style={styles.kicker}>{kicker}</Text>
        <View style={styles.wrap}>
          {words.map((word, i) => (
            <Piece
              key={`${word}-${i}`}
              text={word}
              delay={i * speed.word}
              run={run}
              rise={18}
              style={styles.headlineWord}
            />
          ))}
        </View>
        <View style={styles.wrap}>
          {paragraphWords.map((word, w) => (
            <View key={`${word}-${w}`} style={styles.letterWord}>
              {word.split('').map((letter, l) => {
                const delay = paragraphStart + letterIndex * speed.letter;
                letterIndex += 1;
                return (
                  <Piece
                    key={l}
                    text={letter}
                    delay={delay}
                    run={run}
                    rise={8}
                    style={styles.letter}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <View style={styles.controls}>
        <View style={styles.segment} accessibilityRole="radiogroup">
          {speeds.map((s, i) => {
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
                <Text
                  style={[styles.segmentText, selected && styles.segmentTextOn]}
                >
                  {s.label}
                </Text>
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
          <Icon name="replay" size={18} color="#fff" />
          <Text style={styles.replayText}>Replay</Text>
        </Pressable>
        <Hint>{hint}</Hint>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    padding: space.xl,
    justifyContent: 'space-between',
    paddingBottom: space.xxl,
  },
  copy: {
    gap: space.lg,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    marginTop: space.xl,
  },
  kicker: {
    ...type.caption,
    color: colors.accent,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.4,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6 },
  headlineWord: { ...type.title, fontSize: 32, lineHeight: 40 },
  letterWord: { flexDirection: 'row' },
  letter: {
    ...type.body,
    fontSize: 17,
    lineHeight: 26,
    color: colors.textMuted,
  },
  controls: { gap: space.md, alignItems: 'center' },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: space.xs,
  },
  segmentItem: {
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
  },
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
