import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Extrapolation,
  FadeInDown,
  FadeOutUp,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Hint,
  Icon,
  Stage,
  useHaptic,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, spring } from '../theme';

export interface SplitButtonAction {
  id: string;
  label: string;
  /** Material Icons glyph name. */
  icon: IconName;
  /** Status line shown after the action runs. */
  done: string;
}

type Action = SplitButtonAction;

export interface SplitButtonProps {
  /** All actions; one is the main button, the rest sit in the menu. */
  actions?: SplitButtonAction[];
  /** Id of the action that starts as the main one. Defaults to the first action. */
  initialPrimaryId?: string;
  /** Called when the main button is pressed. */
  onAction?: (action: SplitButtonAction) => void;
  /** Called when a menu pick makes another action the main one. */
  onPrimaryChange?: (action: SplitButtonAction) => void;
  /** Accessibility label of the arrow button. */
  menuLabel?: string;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT =
  'Tap the arrow for more options. Pick one to make it the main action.';

const ACTIONS: Action[] = [
  {
    id: 'send',
    label: 'Send',
    icon: 'send',
    done: 'Message sent to the design team',
  },
  {
    id: 'schedule',
    label: 'Schedule',
    icon: 'event',
    done: 'Scheduled for Monday at 9:00',
  },
  {
    id: 'later',
    label: 'Send later',
    icon: 'schedule-send',
    done: 'Will send when you are back online',
  },
  { id: 'draft', label: 'Save draft', icon: 'drafts', done: 'Draft saved' },
];

function MenuItem({
  action,
  index,
  open,
  onPick,
}: {
  action: Action;
  index: number;
  open: SharedValue<number>;
  onPick: () => void;
}) {
  // Each item starts a little later than the one above it.
  const start = index * 0.12;
  const style = useAnimatedStyle(() => {
    const p = interpolate(
      open.value,
      [start, start + 0.6],
      [0, 1],
      Extrapolation.CLAMP
    );
    return { opacity: p, transform: [{ translateY: (1 - p) * -10 }] };
  });
  return (
    <Animated.View style={style}>
      <Pressable
        onPress={onPick}
        accessibilityRole="menuitem"
        accessibilityLabel={action.label}
        style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
      >
        <Icon name={action.icon} size={20} color={colors.textMuted} />
        <Text style={styles.itemLabel}>{action.label}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function SplitButton({
  actions = ACTIONS,
  initialPrimaryId,
  onAction,
  onPrimaryChange,
  menuLabel = 'More send options',
  hint = DEFAULT_HINT,
  haptics,
  style,
}: SplitButtonProps) {
  const haptic = useHaptic(haptics);
  const [primaryId, setPrimaryId] = useState(
    initialPrimaryId ?? actions[0]?.id ?? ''
  );
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ key: number; text: string } | null>(
    null
  );
  const progress = useSharedValue(0);
  const press = useSharedValue(1);

  const primary = actions.find((a) => a.id === primaryId) ?? actions[0]!;
  const others = actions.filter((a) => a.id !== primary.id);

  const setMenu = (next: boolean) => {
    setOpen(next);
    progress.value = withSpring(next ? 1 : 0, { damping: 20, stiffness: 260 });
  };

  const onPrimary = () => {
    haptic.medium();
    press.value = withSpring(0.94, spring, () => {
      press.value = withSpring(1, spring);
    });
    setMenu(false);
    setStatus({ key: Date.now(), text: primary.done });
    onAction?.(primary);
  };

  const onPick = (action: SplitButtonAction) => {
    haptic.select();
    setPrimaryId(action.id);
    setMenu(false);
    onPrimaryChange?.(action);
  };

  const menuStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.3], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: (1 - progress.value) * -14 },
      { scaleY: interpolate(progress.value, [0, 1], [0.6, 1]) },
    ],
  }));
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));
  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: press.value }],
  }));

  return (
    <Stage style={style}>
      {open && (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setMenu(false)}
          accessibilityLabel="Close menu"
        />
      )}
      <View style={styles.anchor}>
        <Animated.View style={[styles.split, buttonStyle]}>
          <Pressable
            onPress={onPrimary}
            accessibilityRole="button"
            accessibilityLabel={primary.label}
            style={styles.primary}
          >
            <Animated.View
              key={primary.id}
              entering={FadeInDown.springify().damping(16)}
              exiting={FadeOutUp.duration(120)}
              style={styles.primaryInner}
            >
              <Icon name={primary.icon} size={20} color="#fff" />
              <Text style={styles.primaryLabel}>{primary.label}</Text>
            </Animated.View>
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            onPress={() => {
              haptic.light();
              setMenu(!open);
            }}
            accessibilityRole="button"
            accessibilityLabel={menuLabel}
            accessibilityState={{ expanded: open }}
            style={styles.chevron}
          >
            <Animated.View style={chevronStyle}>
              <Icon name="expand-more" size={24} color="#fff" />
            </Animated.View>
          </Pressable>
        </Animated.View>
        <Animated.View
          pointerEvents={open ? 'auto' : 'none'}
          style={[styles.menu, menuStyle]}
        >
          {others.map((action, i) => (
            <MenuItem
              key={action.id}
              action={action}
              index={i}
              open={progress}
              onPick={() => onPick(action)}
            />
          ))}
        </Animated.View>
      </View>
      <View style={styles.statusArea}>
        {status && (
          <Animated.View
            key={status.key}
            entering={FadeInDown.springify()}
            style={styles.status}
          >
            <Icon name="check-circle" size={18} color={colors.success} />
            <Text style={styles.statusText}>{status.text}</Text>
          </Animated.View>
        )}
      </View>
      <Hint>{hint}</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  anchor: { zIndex: 2, alignItems: 'flex-end' },
  split: {
    flexDirection: 'row',
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    overflow: 'hidden',
    height: 54,
  },
  primary: {
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    minWidth: 170,
  },
  primaryInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primaryLabel: { color: '#fff', fontSize: 16, fontWeight: '700' },
  divider: {
    width: StyleSheet.hairlineWidth * 2,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginVertical: space.md,
  },
  chevron: { width: 52, alignItems: 'center', justifyContent: 'center' },
  menu: {
    position: 'absolute',
    top: 62,
    right: 0,
    minWidth: 220,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: space.xs,
    transformOrigin: 'top right',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  itemPressed: { backgroundColor: colors.accentSoft },
  itemLabel: { color: colors.text, fontSize: 15, fontWeight: '500' },
  statusArea: { height: 40, justifyContent: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  statusText: { color: colors.textMuted, fontSize: 14 },
});
