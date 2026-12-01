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
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { Hint, Icon, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space } from '../theme';

const OPTION_HEIGHT = 52;

export interface SmoothDropdownOption {
  id: string;
  label: string;
  /** Small text on the right of the option and in brackets in the field. */
  detail?: string;
  /** Line shown under the field while this option is selected. */
  note?: string;
}

export interface SmoothDropdownProps {
  options?: SmoothDropdownOption[];
  /** Label above the field. */
  label?: string;
  placeholder?: string;
  /** Line under the field while nothing is selected. */
  emptyNote?: string;
  initialSelectedId?: string | null;
  /** Called when an option is picked. */
  onSelect?: (option: SmoothDropdownOption) => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const ZONES: SmoothDropdownOption[] = [
  {
    id: 'la',
    label: 'Los Angeles',
    detail: 'UTC-8',
    note: 'Daily standup is at 01:30 in Los Angeles.',
  },
  {
    id: 'ny',
    label: 'New York',
    detail: 'UTC-5',
    note: 'Daily standup is at 04:30 in New York.',
  },
  {
    id: 'lon',
    label: 'London',
    detail: 'UTC+0',
    note: 'Daily standup is at 09:30 in London.',
  },
  {
    id: 'dxb',
    label: 'Dubai',
    detail: 'UTC+4',
    note: 'Daily standup is at 13:30 in Dubai.',
  },
  {
    id: 'kar',
    label: 'Karachi',
    detail: 'UTC+5',
    note: 'Daily standup is at 14:30 in Karachi.',
  },
  {
    id: 'tyo',
    label: 'Tokyo',
    detail: 'UTC+9',
    note: 'Daily standup is at 18:30 in Tokyo.',
  },
];
const DEFAULT_HINT = 'Open the field, then pick a city.';

function Option({
  zone,
  index,
  open,
  selected,
  onPick,
}: {
  zone: SmoothDropdownOption;
  index: number;
  open: SharedValue<number>;
  selected: boolean;
  onPick: () => void;
}) {
  const start = 0.1 + index * 0.07;
  const style = useAnimatedStyle(() => {
    const p = interpolate(
      open.value,
      [start, start + 0.45],
      [0, 1],
      Extrapolation.CLAMP
    );
    return { opacity: p, transform: [{ translateY: (1 - p) * -12 }] };
  });
  return (
    <Animated.View style={style}>
      <Pressable
        onPress={onPick}
        accessibilityRole="menuitem"
        accessibilityLabel={
          zone.detail ? `${zone.label}, ${zone.detail}` : zone.label
        }
        accessibilityState={{ selected }}
        style={({ pressed }) => [
          styles.option,
          (pressed || selected) && styles.optionActive,
        ]}
      >
        <Text style={[styles.city, selected && styles.citySelected]}>
          {zone.label}
        </Text>
        {zone.detail ? <Text style={styles.offset}>{zone.detail}</Text> : null}
        <View style={styles.tick}>
          {selected && <Icon name="check" size={18} color={colors.accent} />}
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function SmoothDropdown({
  options = ZONES,
  label = 'Timezone',
  placeholder = 'Choose a timezone',
  emptyNote = 'Pick a timezone to see the standup time.',
  initialSelectedId = null,
  onSelect,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: SmoothDropdownProps) {
  const haptic = useHaptic(haptics);
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId
  );
  const progress = useSharedValue(0);
  const selected = options.find((z) => z.id === selectedId) ?? null;
  const listHeight = options.length * OPTION_HEIGHT + space.sm * 2;

  const setMenu = (next: boolean) => {
    setOpen(next);
    progress.value = withSpring(next ? 1 : 0, {
      damping: 22,
      stiffness: 210,
      overshootClamping: true,
    });
  };

  const pick = (option: SmoothDropdownOption) => {
    haptic.select();
    setSelectedId(option.id);
    onSelect?.(option);
    setTimeout(() => setMenu(false), 140);
  };

  const listStyle = useAnimatedStyle(() => ({
    height: progress.value * listHeight,
    opacity: interpolate(
      progress.value,
      [0, 0.15],
      [0, 1],
      Extrapolation.CLAMP
    ),
  }));
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 180}deg` }],
  }));

  return (
    <View style={[styles.screen, style]}>
      <View style={styles.column}>
        <Text style={styles.fieldLabel}>{label}</Text>
        <Pressable
          onPress={() => {
            haptic.light();
            setMenu(!open);
          }}
          accessibilityRole="combobox"
          accessibilityLabel={
            selected ? `${label}: ${selected.label}` : placeholder
          }
          accessibilityState={{ expanded: open }}
          style={[styles.field, open && styles.fieldOpen]}
        >
          <Icon
            name="public"
            size={20}
            color={selected ? colors.accent : colors.textFaint}
          />
          <Animated.Text
            key={selectedId ?? 'none'}
            entering={FadeIn.duration(200)}
            style={[styles.value, !selected && styles.placeholder]}
          >
            {selected
              ? selected.detail
                ? `${selected.label} (${selected.detail})`
                : selected.label
              : placeholder}
          </Animated.Text>
          <Animated.View style={chevronStyle}>
            <Icon name="expand-more" size={24} color={colors.textMuted} />
          </Animated.View>
        </Pressable>
        <Animated.View
          style={[styles.list, listStyle]}
          pointerEvents={open ? 'auto' : 'none'}
        >
          {options.map((z, i) => (
            <Option
              key={z.id}
              zone={z}
              index={i}
              open={progress}
              selected={z.id === selectedId}
              onPick={() => pick(z)}
            />
          ))}
        </Animated.View>
        <View style={styles.note}>
          <Icon name="event" size={18} color={colors.textMuted} />
          <Text style={styles.noteText}>
            {selected ? (selected.note ?? '') : emptyNote}
          </Text>
        </View>
      </View>
      <Hint>{hint}</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: space.xl,
    paddingTop: space.xxl,
    alignItems: 'center',
    gap: space.lg,
  },
  column: { width: '100%', maxWidth: 440, gap: space.sm },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    marginLeft: space.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    height: 56,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  fieldOpen: { borderColor: colors.accent },
  value: { flex: 1, fontSize: 16, color: colors.text },
  placeholder: { color: colors.textFaint },
  list: {
    overflow: 'hidden',
    paddingVertical: space.sm - 1,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  option: {
    height: OPTION_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    gap: space.md,
    marginHorizontal: space.sm,
    borderRadius: radius.sm,
  },
  optionActive: { backgroundColor: colors.accentSoft },
  city: { flex: 1, fontSize: 15, color: colors.text },
  citySelected: { fontWeight: '700' },
  offset: {
    fontSize: 13,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  tick: { width: 20, alignItems: 'center' },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.sm,
    paddingHorizontal: space.xs,
  },
  noteText: { flex: 1, fontSize: 14, color: colors.textMuted },
});
