import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Hint, Stage, haptic, useLatest } from '../../shared';
import { colors, radius, space, spring } from '../../theme';

const HOLD_MS = 1200;
const HEIGHT = 58;

export default function HoldToDelete() {
  const { width } = useWindowDimensions();
  const buttonWidth = Math.min(width - space.xl * 2, 320);
  const [deleted, setDeleted] = useState(false);
  const fill = useSharedValue(0);
  const flip = useSharedValue(0);
  const shakeX = useSharedValue(0);

  const complete = useLatest(() => {
    haptic.success();
    setDeleted(true);
    shakeX.value = withSequence(
      withTiming(-8, { duration: 45 }),
      withTiming(8, { duration: 55 }),
      withTiming(-5, { duration: 55 }),
      withSpring(0, { damping: 8, stiffness: 320 }),
    );
    flip.value = withSpring(1, { damping: 16, stiffness: 140 });
  });

  const onPressIn = () => {
    if (deleted) {
      return;
    }
    haptic.light();
    // Continue from wherever the bar currently is so a quick re-press does not restart from zero.
    // Read on the UI thread: a JS-side read right after Undo can still see the old full value.
    runOnUI(() => {
      'worklet';
      const remaining = HOLD_MS * (1 - fill.value);
      fill.value = withTiming(1, { duration: remaining, easing: Easing.linear }, (finished) => {
        if (finished) {
          runOnJS(complete)();
        }
      });
    })();
  };

  const onPressOut = () => {
    if (deleted) {
      return;
    }
    cancelAnimation(fill);
    if (fill.value < 1) {
      fill.value = withSpring(0, spring);
    }
  };

  const undo = () => {
    haptic.select();
    setDeleted(false);
    fill.value = 0;
    flip.value = withSpring(0, { damping: 16, stiffness: 140 });
  };

  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));
  const fillStyle = useAnimatedStyle(() => ({ width: fill.value * buttonWidth }));
  const front = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateX: `${flip.value * 180}deg` }],
  }));
  const back = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateX: `${flip.value * 180 + 180}deg` }],
  }));
  const fileStyle = useAnimatedStyle(() => ({
    opacity: interpolate(flip.value, [0, 1], [1, 0.35]),
    transform: [{ scale: interpolate(flip.value, [0, 1], [1, 0.96]) }],
  }));

  return (
    <Stage>
      <Animated.View style={[styles.file, { width: buttonWidth }, fileStyle]}>
        <View style={styles.fileIcon}>
          <MaterialIcons name="description" size={22} color={colors.accent} />
        </View>
        <View style={styles.fileText}>
          <Text style={styles.fileName} numberOfLines={1}>
            Quarterly budget review.pdf
          </Text>
          <Text style={styles.fileMeta}>2.4 MB, edited yesterday</Text>
        </View>
      </Animated.View>
      <Animated.View style={[{ width: buttonWidth, height: HEIGHT }, shake]}>
        <Animated.View style={[styles.face, front]} pointerEvents={deleted ? 'none' : 'auto'}>
          <Pressable
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            accessibilityRole="button"
            accessibilityLabel="Hold to delete file"
            accessibilityHint="Press and hold for about one second"
            style={styles.button}
          >
            <Animated.View style={[styles.fill, fillStyle]} />
            <MaterialIcons name="delete-outline" size={22} color="#fff" />
            <Text style={styles.label}>Hold to delete</Text>
          </Pressable>
        </Animated.View>
        <Animated.View style={[styles.face, styles.backFace, back]} pointerEvents={deleted ? 'auto' : 'none'}>
          <MaterialIcons name="check" size={20} color={colors.textMuted} />
          <Text style={styles.deletedLabel}>Deleted</Text>
          <Pressable onPress={undo} accessibilityRole="button" accessibilityLabel="Undo delete" hitSlop={12}>
            <Text style={styles.undo}>Undo</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
      <Hint>Press and hold. Let go early to cancel.</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  file: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fileIcon: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  fileText: { flex: 1 },
  fileName: { color: colors.text, fontSize: 15, fontWeight: '600' },
  fileMeta: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  face: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backfaceVisibility: 'hidden', borderRadius: radius.pill, overflow: 'hidden' },
  backFace: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    backgroundColor: 'rgba(244,63,94,0.28)',
  },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: colors.danger },
  label: { color: '#fff', fontSize: 16, fontWeight: '700' },
  deletedLabel: { color: colors.textMuted, fontSize: 16, fontWeight: '600' },
  undo: { color: colors.accent, fontSize: 16, fontWeight: '700', marginLeft: space.sm },
});
