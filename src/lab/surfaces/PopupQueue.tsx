import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Hint, Stage, haptic, useLatest } from '../../shared';
import { colors, radius, space, spring, type } from '../../theme';

type Kind = 'success' | 'error' | 'info';
interface Popup {
  id: number;
  kind: Kind;
  title: string;
  body: string;
}

const DURATION = 2500;
const KINDS: Record<Kind, { icon: keyof typeof MaterialIcons.glyphMap; color: string; label: string }> = {
  success: { icon: 'check-circle', color: colors.success, label: 'Success' },
  error: { icon: 'error', color: colors.danger, label: 'Error' },
  info: { icon: 'info', color: colors.accent, label: 'Info' },
};
const MESSAGES: Record<Kind, [string, string][]> = {
  success: [
    ['Payment sent', '£24.50 to Maya Chen'],
    ['Photo uploaded', 'Added to the album "Lisbon trip"'],
    ['Settings saved', 'Your changes are live'],
  ],
  error: [
    ['Upload failed', 'Check your connection and try again'],
    ['Card declined', 'Try a different payment method'],
    ['Could not sync', 'Two notes are waiting to upload'],
  ],
  info: [
    ['New version ready', 'Restart to update in a few seconds'],
    ['Back online', 'Syncing 3 changes now'],
    ['Reminder', 'Team stand-up starts in 10 minutes'],
  ],
};

function PopupCard({ popup, onDone }: { popup: Popup; onDone: () => void }) {
  const ty = useSharedValue(-140);
  const progress = useSharedValue(1);
  const leaving = useSharedValue(false);
  const meta = KINDS[popup.kind];

  const dismiss = (velocity = 0) => {
    'worklet';
    if (leaving.value) {
      return;
    }
    leaving.value = true;
    cancelAnimation(progress);
    ty.value = withSpring(-160, { ...spring, velocity }, (finished) => {
      if (finished) {
        runOnJS(onDone)();
      }
    });
  };

  const runTimer = () => {
    'worklet';
    progress.value = withTiming(0, { duration: DURATION * progress.value, easing: Easing.linear }, (finished) => {
      if (finished) {
        dismiss();
      }
    });
  };

  useEffect(() => {
    ty.value = withSpring(0, spring);
    runTimer();
    // Runs once per popup: each popup gets a fresh component (keyed by id).
  }, []);

  const pan = usePanGesture({
    onBegin: () => {
      'worklet';
      cancelAnimation(progress);
    },
    onUpdate: (e) => {
      'worklet';
      // Free upwards, heavy resistance downwards.
      ty.value = e.translationY < 0 ? e.translationY : e.translationY * 0.15;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY < -36 || e.velocityY < -500) {
        dismiss(e.velocityY);
      } else {
        ty.value = withSpring(0, spring);
      }
    },
    onFinalize: () => {
      'worklet';
      if (!leaving.value) {
        runTimer();
      }
    },
  });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }],
    opacity: ty.value < -60 ? Math.max(0, 1 + (ty.value + 60) / 80) : 1,
  }));
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View collapsable={false} style={[styles.card, cardStyle]} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <View style={[styles.iconWrap, { backgroundColor: `${meta.color}26` }]}>
          <MaterialIcons name={meta.icon} size={22} color={meta.color} />
        </View>
        <View style={styles.cardText}>
          <Text style={styles.cardTitle}>{popup.title}</Text>
          <Text style={styles.cardBody} numberOfLines={1}>{popup.body}</Text>
        </View>
        <View style={styles.track}>
          <Animated.View style={[styles.bar, { backgroundColor: meta.color }, barStyle]} />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export function PopupQueue() {
  const [queue, setQueue] = useState<Popup[]>([]);
  const nextId = useRef(0);
  const counts = useRef<Record<Kind, number>>({ success: 0, error: 0, info: 0 });

  const push = (kind: Kind) => {
    const list = MESSAGES[kind];
    const [title, body] = list[counts.current[kind] % list.length];
    counts.current[kind] += 1;
    nextId.current += 1;
    setQueue((q) => [...q, { id: nextId.current, kind, title, body }]);
    if (kind === 'error') {
      haptic.error();
    } else {
      haptic.light();
    }
  };
  const shift = useLatest(() => setQueue((q) => q.slice(1)));
  const current = queue[0];
  const waiting = Math.max(0, queue.length - 1);

  return (
    <View style={styles.root}>
      <Stage>
        <View style={styles.buttons}>
          {(Object.keys(KINDS) as Kind[]).map((kind) => (
            <Pressable
              key={kind}
              onPress={() => push(kind)}
              style={({ pressed }) => [styles.button, { borderColor: `${KINDS[kind].color}55` }, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`Show ${KINDS[kind].label.toLowerCase()} popup`}
            >
              <MaterialIcons name={KINDS[kind].icon} size={18} color={KINDS[kind].color} />
              <Text style={styles.buttonText}>{KINDS[kind].label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.waiting} accessibilityLiveRegion="polite">
          {waiting > 0 ? `${waiting} waiting in the queue` : 'Queue is empty'}
        </Text>
        <Hint>Tap a few quickly to fill the queue. Swipe a popup up to dismiss it early.</Hint>
      </Stage>
      <View style={styles.layer} pointerEvents="box-none">
        {current ? <PopupCard key={current.id} popup={current} onDone={shift} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  layer: { position: 'absolute', top: space.md, left: space.lg, right: space.lg, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    paddingBottom: space.md + 4,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  iconWrap: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  cardText: { flex: 1, gap: 2 },
  cardTitle: { ...type.body, fontWeight: '700' },
  cardBody: type.caption,
  track: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  bar: { flex: 1, transformOrigin: 'left' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  buttonText: { ...type.body, fontWeight: '600' },
  waiting: { ...type.caption, color: colors.textFaint },
});
