import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Hint,
  Icon,
  Stage,
  useHaptic,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, type } from '../theme';

const DOT = 18;
const MID = 84;
/** One row of the DotSheet menu. `done` is the confirmation shown after picking it. */
export interface DotSheetItem {
  icon: IconName;
  label: string;
  done: string;
}

const ITEMS: DotSheetItem[] = [
  { icon: 'ios-share', label: 'Share link', done: 'Link copied to clipboard' },
  {
    icon: 'favorite-border',
    label: 'Add to favourites',
    done: 'Added to favourites',
  },
  {
    icon: 'download',
    label: 'Save for offline',
    done: 'Saved for offline listening',
  },
  {
    icon: 'flag',
    label: 'Report a problem',
    done: 'Thanks, we will take a look',
  },
];

export interface DotSheetProps {
  /** Menu rows. */
  items?: DotSheetItem[];
  /** Small uppercase title at the top of the sheet. */
  sheetTitle?: string;
  /** Title of the content behind the dot. */
  title?: string;
  /** Line under the title. */
  subtitle?: string;
  /** Called when a row is picked. */
  onSelect?: (item: DotSheetItem) => void;
  /** Instruction line. null hides it. */
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

/** A glowing dot that grows into a menu sheet. */
export function DotSheet({
  items = ITEMS,
  sheetTitle = 'Episode options',
  title = 'Evening Field Recordings',
  subtitle = 'Episode 12 · 34 min',
  onSelect,
  hint = 'Tap the glowing dot at the bottom. Tap outside the sheet to close it.',
  haptics,
  style,
}: DotSheetProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const p = useSharedValue(0);
  const pulse = useSharedValue(0);
  const sheetW = Math.min(width - space.lg * 2, 420);
  const sheetH = 76 + items.length * 56;

  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }),
      -1,
      true
    );
  }, [pulse]);

  const expand = () => {
    setOpen(true);
    haptic.light();
    p.value = withSpring(1, { damping: 20, stiffness: 160 });
  };
  const collapse = () => {
    setOpen(false);
    p.value = withSpring(0, { damping: 22, stiffness: 200 });
  };
  const choose = (item: DotSheetItem) => {
    haptic.select();
    setLast(item.done);
    collapse();
    onSelect?.(item);
  };

  // The shape first grows as a circle (0 to 0.35), then stretches into the sheet.
  const shape = useAnimatedStyle(() => {
    const v = p.value;
    return {
      width: interpolate(
        v,
        [0, 0.35, 1],
        [DOT, MID, sheetW],
        Extrapolation.CLAMP
      ),
      height: interpolate(v, [0, 0.35, 1], [DOT, MID, sheetH]),
      borderRadius: interpolate(
        v,
        [0, 0.35, 1],
        [DOT / 2, MID / 2, radius.xl],
        Extrapolation.CLAMP
      ),
      backgroundColor: interpolateColor(
        v,
        [0, 0.4],
        [colors.accent, colors.surfaceRaised]
      ),
    };
  });
  const glow = useAnimatedStyle(() => ({
    opacity: interpolate(
      p.value,
      [0, 0.15],
      [0.55 - pulse.value * 0.35, 0],
      Extrapolation.CLAMP
    ),
    transform: [{ scale: 1.6 + pulse.value * 1.2 }],
  }));
  const content = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0.8, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(
          p.value,
          [0.8, 1],
          [10, 0],
          Extrapolation.CLAMP
        ),
      },
    ],
  }));
  const backdrop = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 1], [0, 0.55], Extrapolation.CLAMP),
  }));

  return (
    <View style={[styles.root, style]}>
      <Stage>
        <View style={styles.track}>
          <Icon name="graphic-eq" size={40} color={colors.accent} />
          <Text style={type.heading}>{title}</Text>
          <Text style={type.caption}>{subtitle}</Text>
        </View>
        {last ? (
          <Animated.Text key={last} entering={FadeIn} style={styles.done}>
            {last}
          </Animated.Text>
        ) : null}
        <Hint>{hint}</Hint>
      </Stage>

      <Animated.View
        style={[styles.backdrop, backdrop]}
        pointerEvents={open ? 'auto' : 'none'}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={collapse}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
        />
      </Animated.View>

      <View style={styles.anchor} pointerEvents="box-none">
        <Animated.View style={[styles.glow, glow]} pointerEvents="none" />
        <Animated.View style={[styles.shape, shape]}>
          {open ? null : (
            <Pressable
              onPress={expand}
              hitSlop={22}
              style={StyleSheet.absoluteFill}
              accessibilityRole="button"
              accessibilityLabel="Open episode menu"
              accessibilityState={{ expanded: false }}
            />
          )}
          <Animated.View
            style={[styles.content, { width: sheetW }, content]}
            pointerEvents={open ? 'auto' : 'none'}
          >
            <Text style={styles.sheetTitle}>{sheetTitle}</Text>
            {items.map((item) => (
              <Pressable
                key={item.label}
                onPress={() => choose(item)}
                style={({ pressed }) => [
                  styles.item,
                  pressed && styles.itemPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.label}
              >
                <Icon name={item.icon} size={22} color={colors.text} />
                <Text style={styles.itemText}>{item.label}</Text>
              </Pressable>
            ))}
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  track: { alignItems: 'center', gap: space.xs },
  done: { ...type.body, color: colors.success },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: space.xxl,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  glow: {
    position: 'absolute',
    bottom: 0,
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    backgroundColor: colors.accent,
  },
  shape: {
    overflow: 'hidden',
    alignItems: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 6,
  },
  content: { position: 'absolute', top: 0, padding: space.lg, gap: space.xs },
  sheetTitle: {
    ...type.caption,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: space.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    height: 52,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
  },
  itemPressed: { backgroundColor: colors.surface },
  itemText: type.body,
});
