import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  LinearTransition,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { MaterialIcons } from '@expo/vector-icons';
import { Hint, haptic, useLatest } from '../../shared';
import { colors, radius, space } from '../../theme';

const ROW_H = 64;

interface Todo {
  id: string;
  title: string;
  meta: string;
  done: boolean;
}

const TODOS: Todo[] = [
  { id: 'a', title: 'Send the invoice to Harbour Studio', meta: 'Work, due today', done: false },
  { id: 'b', title: 'Call the plumber about the leak', meta: 'Home, 10:30', done: false },
  { id: 'c', title: 'Buy oat milk and lemons', meta: 'Errands', done: true },
  { id: 'd', title: 'Review onboarding screens', meta: 'Work, Thursday', done: false },
  { id: 'e', title: 'Book train tickets for Leeds', meta: 'Travel', done: false },
  { id: 'f', title: 'Return library books', meta: 'Errands, Friday', done: false },
];

function Row({ todo, width, onToggle, onRemove }: { todo: Todo; width: number; onToggle: () => void; onRemove: () => void }) {
  const x = useSharedValue(0);
  const height = useSharedValue(ROW_H);
  const armed = useSharedValue(0);
  const threshold = width * 0.32;

  const toggle = useLatest(onToggle);
  const remove = useLatest(onRemove);
  const buzz = useLatest(() => haptic.select());

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      x.value = e.translationX;
      const isArmed = Math.abs(e.translationX) > threshold ? 1 : 0;
      if (isArmed !== armed.value) {
        armed.value = isArmed;
        runOnJS(buzz)();
      }
    },
    onDeactivate: () => {
      'worklet';
      if (x.value > threshold) {
        runOnJS(toggle)();
        x.value = withSpring(0, { damping: 18, stiffness: 200 });
      } else if (x.value < -threshold) {
        // Slide out, then collapse the gap, then tell React to drop the row.
        x.value = withTiming(-width, { duration: 200, easing: Easing.out(Easing.quad) }, () => {
          height.value = withTiming(0, { duration: 220, easing: Easing.inOut(Easing.cubic) }, (finished) => {
            if (finished) {
              runOnJS(remove)();
            }
          });
        });
      } else {
        x.value = withSpring(0, { damping: 18, stiffness: 200 });
      }
      armed.value = 0;
    },
  });

  const rowStyle = useAnimatedStyle(() => ({ height: height.value, opacity: interpolate(height.value, [0, ROW_H], [0, 1]) }));
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  // Icons bounce up once the swipe passes the point where releasing will act.
  const pop = useDerivedValue(() => withSpring(armed.value ? 1.18 : 1, { damping: 10, stiffness: 300 }));
  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor: x.value >= 0 ? colors.success : colors.danger,
    opacity: Math.abs(x.value) < 0.5 ? 0 : 1,
  }));
  const leftStyle = useAnimatedStyle(() => ({
    opacity: x.value > 0 ? 1 : 0,
    transform: [{ scale: interpolate(x.value, [0, threshold], [0.6, 1], 'clamp') * pop.value }],
  }));
  const rightStyle = useAnimatedStyle(() => ({
    opacity: x.value < 0 ? 1 : 0,
    transform: [{ scale: interpolate(-x.value, [0, threshold], [0.6, 1], 'clamp') * pop.value }],
  }));

  return (
    <Animated.View layout={LinearTransition.springify().damping(18)} style={[styles.rowWrap, rowStyle]}>
      <Animated.View style={[styles.actions, bgStyle]}>
        <Animated.View style={[styles.actionInner, styles.actionLeft, leftStyle]}>
          <MaterialIcons name={todo.done ? 'undo' : 'check'} size={22} color="#fff" />
          <Text style={styles.actionText}>{todo.done ? 'Undo' : 'Done'}</Text>
        </Animated.View>
        <Animated.View style={[styles.actionInner, styles.actionRight, rightStyle]}>
          <Text style={styles.actionText}>Delete</Text>
          <MaterialIcons name="delete" size={22} color="#fff" />
        </Animated.View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          collapsable={false}
          style={[styles.card, cardStyle]}
          accessibilityLabel={`${todo.title}${todo.done ? ', done' : ''}`}
          accessibilityActions={[
            { name: 'toggle', label: todo.done ? 'Mark not done' : 'Mark done' },
            { name: 'delete', label: 'Delete' },
          ]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'toggle') {
              onToggle();
            } else {
              onRemove();
            }
          }}
        >
          <MaterialIcons name={todo.done ? 'check-circle' : 'radio-button-unchecked'} size={22} color={todo.done ? colors.success : colors.textFaint} />
          <View style={styles.text}>
            <Text style={[styles.title, todo.done && styles.titleDone]} numberOfLines={1}>
              {todo.title}
            </Text>
            <Text style={styles.meta}>{todo.meta}</Text>
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

export default function SwipeRows() {
  const { width } = useWindowDimensions();
  const listW = Math.min(width - space.lg * 2, 520);
  const [todos, setTodos] = useState(TODOS);

  const toggle = (id: string) => {
    const wasDone = todos.find((t) => t.id === id)?.done ?? false;
    if (wasDone) {
      haptic.light();
    } else {
      haptic.success();
    }
    setTodos((list) => list.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const remove = (id: string) => {
    haptic.medium();
    setTodos((list) => list.filter((t) => t.id !== id));
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.list, { width: listW }]}>
        {todos.map((t) => (
          <Row key={t.id} todo={t} width={listW} onToggle={() => toggle(t.id)} onRemove={() => remove(t.id)} />
        ))}
        {todos.length === 0 && (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <MaterialIcons name="inbox" size={36} color={colors.textFaint} />
            <Text style={styles.emptyText}>Nothing left. Nice.</Text>
            <Pressable onPress={() => setTodos(TODOS)} accessibilityRole="button" accessibilityLabel="Restore list" hitSlop={10}>
              <Text style={styles.restore}>Restore list</Text>
            </Pressable>
          </Animated.View>
        )}
      </View>
      <Hint>Swipe right to complete, left to delete.</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', paddingTop: space.xl, paddingBottom: space.xl, gap: space.lg },
  list: { gap: 0 },
  rowWrap: { overflow: 'hidden', justifyContent: 'center' },
  actions: { position: 'absolute', top: 4, bottom: 4, left: 0, right: 0, borderRadius: radius.md, justifyContent: 'center' },
  actionInner: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xl },
  actionLeft: { left: 0 },
  actionRight: { right: 0 },
  actionText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  card: {
    height: ROW_H - 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: { flex: 1 },
  title: { fontSize: 15, fontWeight: '600', color: colors.text },
  titleDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
  emptyText: { fontSize: 15, color: colors.textMuted },
  restore: { color: colors.accent, fontSize: 15, fontWeight: '600' },
});
