import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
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
import {
  Hint,
  Icon,
  useHaptic,
  useLatest,
  type Haptic,
  type HapticsHandler,
} from '../shared';
import { colors, radius, space } from '../theme';

const ROW_H = 64;

export interface SwipeRowItem {
  id: string;
  title: string;
  meta?: string;
  done: boolean;
}

type Todo = SwipeRowItem;

export interface SwipeRowsProps {
  initialItems?: SwipeRowItem[];
  /** Called when a row is swiped right, with the item's new state. */
  onToggle?: (item: SwipeRowItem) => void;
  /** Called when a row is swiped left and removed. */
  onDelete?: (item: SwipeRowItem) => void;
  /** Called after every change with the current list. */
  onChange?: (items: SwipeRowItem[]) => void;
  doneLabel?: string;
  undoLabel?: string;
  deleteLabel?: string;
  emptyLabel?: string;
  /** Link under the empty state that restores the starting list. Pass null to hide it. */
  restoreLabel?: string | null;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

interface RowLabels {
  done: string;
  undo: string;
  remove: string;
}

const DEFAULT_HINT = 'Swipe right to complete, left to delete.';

const TODOS: Todo[] = [
  {
    id: 'a',
    title: 'Send the invoice to Harbour Studio',
    meta: 'Work, due today',
    done: false,
  },
  {
    id: 'b',
    title: 'Call the plumber about the leak',
    meta: 'Home, 10:30',
    done: false,
  },
  { id: 'c', title: 'Buy oat milk and lemons', meta: 'Errands', done: true },
  {
    id: 'd',
    title: 'Review onboarding screens',
    meta: 'Work, Thursday',
    done: false,
  },
  {
    id: 'e',
    title: 'Book train tickets for Leeds',
    meta: 'Travel',
    done: false,
  },
  {
    id: 'f',
    title: 'Return library books',
    meta: 'Errands, Friday',
    done: false,
  },
];

function Row({
  todo,
  width,
  onToggle,
  onRemove,
  haptic,
  labels,
}: {
  todo: Todo;
  width: number;
  onToggle: () => void;
  onRemove: () => void;
  haptic: Haptic;
  labels: RowLabels;
}) {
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
        x.value = withTiming(
          -width,
          { duration: 200, easing: Easing.out(Easing.quad) },
          () => {
            height.value = withTiming(
              0,
              { duration: 220, easing: Easing.inOut(Easing.cubic) },
              (finished) => {
                if (finished) {
                  runOnJS(remove)();
                }
              }
            );
          }
        );
      } else {
        x.value = withSpring(0, { damping: 18, stiffness: 200 });
      }
      armed.value = 0;
    },
  });

  const rowStyle = useAnimatedStyle(() => ({
    height: height.value,
    opacity: interpolate(height.value, [0, ROW_H], [0, 1]),
  }));
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }],
  }));
  // Icons bounce up once the swipe passes the point where releasing will act.
  const pop = useDerivedValue(() =>
    withSpring(armed.value ? 1.18 : 1, { damping: 10, stiffness: 300 })
  );
  const bgStyle = useAnimatedStyle(() => ({
    backgroundColor: x.value >= 0 ? colors.success : colors.danger,
    opacity: Math.abs(x.value) < 0.5 ? 0 : 1,
  }));
  const leftStyle = useAnimatedStyle(() => ({
    opacity: x.value > 0 ? 1 : 0,
    transform: [
      {
        scale:
          interpolate(x.value, [0, threshold], [0.6, 1], 'clamp') * pop.value,
      },
    ],
  }));
  const rightStyle = useAnimatedStyle(() => ({
    opacity: x.value < 0 ? 1 : 0,
    transform: [
      {
        scale:
          interpolate(-x.value, [0, threshold], [0.6, 1], 'clamp') * pop.value,
      },
    ],
  }));

  return (
    <Animated.View
      layout={LinearTransition.springify().damping(18)}
      style={[styles.rowWrap, rowStyle]}
    >
      <Animated.View style={[styles.actions, bgStyle]}>
        <Animated.View
          style={[styles.actionInner, styles.actionLeft, leftStyle]}
        >
          <Icon name={todo.done ? 'undo' : 'check'} size={22} color="#fff" />
          <Text style={styles.actionText}>
            {todo.done ? labels.undo : labels.done}
          </Text>
        </Animated.View>
        <Animated.View
          style={[styles.actionInner, styles.actionRight, rightStyle]}
        >
          <Text style={styles.actionText}>{labels.remove}</Text>
          <Icon name="delete" size={22} color="#fff" />
        </Animated.View>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          collapsable={false}
          style={[styles.card, cardStyle]}
          accessibilityLabel={`${todo.title}${todo.done ? ', done' : ''}`}
          accessibilityActions={[
            {
              name: 'toggle',
              label: todo.done ? 'Mark not done' : 'Mark done',
            },
            { name: 'delete', label: labels.remove },
          ]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'toggle') {
              onToggle();
            } else {
              onRemove();
            }
          }}
        >
          <Icon
            name={todo.done ? 'check-circle' : 'radio-button-unchecked'}
            size={22}
            color={todo.done ? colors.success : colors.textFaint}
          />
          <View style={styles.text}>
            <Text
              style={[styles.title, todo.done && styles.titleDone]}
              numberOfLines={1}
            >
              {todo.title}
            </Text>
            {todo.meta ? <Text style={styles.meta}>{todo.meta}</Text> : null}
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

export function SwipeRows({
  initialItems = TODOS,
  onToggle,
  onDelete,
  onChange,
  doneLabel = 'Done',
  undoLabel = 'Undo',
  deleteLabel = 'Delete',
  emptyLabel = 'Nothing left. Nice.',
  restoreLabel = 'Restore list',
  hint = DEFAULT_HINT,
  haptics,
  style,
}: SwipeRowsProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const listW = Math.min(width - space.lg * 2, 520);
  const [todos, setTodos] = useState(initialItems);
  const labels: RowLabels = {
    done: doneLabel,
    undo: undoLabel,
    remove: deleteLabel,
  };

  const toggle = (id: string) => {
    const item = todos.find((t) => t.id === id);
    const wasDone = item?.done ?? false;
    if (wasDone) {
      haptic.light();
    } else {
      haptic.success();
    }
    const next = todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    setTodos((list) =>
      list.map((t) => (t.id === id ? { ...t, done: !t.done } : t))
    );
    if (item) {
      onToggle?.({ ...item, done: !item.done });
    }
    onChange?.(next);
  };

  const remove = (id: string) => {
    haptic.medium();
    const item = todos.find((t) => t.id === id);
    setTodos((list) => list.filter((t) => t.id !== id));
    if (item) {
      onDelete?.(item);
    }
    onChange?.(todos.filter((t) => t.id !== id));
  };

  const restore = () => {
    setTodos(initialItems);
    onChange?.(initialItems);
  };

  return (
    <View style={[styles.screen, style]}>
      <View style={[styles.list, { width: listW }]}>
        {todos.map((t) => (
          <Row
            key={t.id}
            todo={t}
            width={listW}
            haptic={haptic}
            labels={labels}
            onToggle={() => toggle(t.id)}
            onRemove={() => remove(t.id)}
          />
        ))}
        {todos.length === 0 && (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <Icon name="inbox" size={36} color={colors.textFaint} />
            <Text style={styles.emptyText}>{emptyLabel}</Text>
            {restoreLabel ? (
              <Pressable
                onPress={restore}
                accessibilityRole="button"
                accessibilityLabel={restoreLabel}
                hitSlop={10}
              >
                <Text style={styles.restore}>{restoreLabel}</Text>
              </Pressable>
            ) : null}
          </Animated.View>
        )}
      </View>
      <Hint>{hint}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    paddingTop: space.xl,
    paddingBottom: space.xl,
    gap: space.lg,
  },
  list: { gap: 0 },
  rowWrap: { overflow: 'hidden', justifyContent: 'center' },
  actions: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 0,
    right: 0,
    borderRadius: radius.md,
    justifyContent: 'center',
  },
  actionInner: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
  },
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
