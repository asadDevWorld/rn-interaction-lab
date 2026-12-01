import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Hint, haptic } from '../../shared';
import { colors, radius, space } from '../../theme';

const OPTION_HEIGHT = 52;
const ZONES = [
  { id: 'la', city: 'Los Angeles', offset: 'UTC-8', standup: '01:30' },
  { id: 'ny', city: 'New York', offset: 'UTC-5', standup: '04:30' },
  { id: 'lon', city: 'London', offset: 'UTC+0', standup: '09:30' },
  { id: 'dxb', city: 'Dubai', offset: 'UTC+4', standup: '13:30' },
  { id: 'kar', city: 'Karachi', offset: 'UTC+5', standup: '14:30' },
  { id: 'tyo', city: 'Tokyo', offset: 'UTC+9', standup: '18:30' },
];
const LIST_HEIGHT = ZONES.length * OPTION_HEIGHT + space.sm * 2;

function Option({
  zone,
  index,
  open,
  selected,
  onPick,
}: {
  zone: (typeof ZONES)[number];
  index: number;
  open: SharedValue<number>;
  selected: boolean;
  onPick: () => void;
}) {
  const start = 0.1 + index * 0.07;
  const style = useAnimatedStyle(() => {
    const p = interpolate(open.value, [start, start + 0.45], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ translateY: (1 - p) * -12 }] };
  });
  return (
    <Animated.View style={style}>
      <Pressable
        onPress={onPick}
        accessibilityRole="menuitem"
        accessibilityLabel={`${zone.city}, ${zone.offset}`}
        accessibilityState={{ selected }}
        style={({ pressed }) => [styles.option, (pressed || selected) && styles.optionActive]}
      >
        <Text style={[styles.city, selected && styles.citySelected]}>{zone.city}</Text>
        <Text style={styles.offset}>{zone.offset}</Text>
        <View style={styles.tick}>{selected && <MaterialIcons name="check" size={18} color={colors.accent} />}</View>
      </Pressable>
    </Animated.View>
  );
}

export default function SmoothDropdown() {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const progress = useSharedValue(0);
  const selected = ZONES.find((z) => z.id === selectedId) ?? null;

  const setMenu = (next: boolean) => {
    setOpen(next);
    progress.value = withSpring(next ? 1 : 0, { damping: 22, stiffness: 210, overshootClamping: true });
  };

  const pick = (id: string) => {
    haptic.select();
    setSelectedId(id);
    setTimeout(() => setMenu(false), 140);
  };

  const listStyle = useAnimatedStyle(() => ({
    height: progress.value * LIST_HEIGHT,
    opacity: interpolate(progress.value, [0, 0.15], [0, 1], Extrapolation.CLAMP),
  }));
  const chevronStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${progress.value * 180}deg` }] }));

  return (
    <View style={styles.screen}>
      <View style={styles.column}>
        <Text style={styles.fieldLabel}>Timezone</Text>
        <Pressable
          onPress={() => {
            haptic.light();
            setMenu(!open);
          }}
          accessibilityRole="combobox"
          accessibilityLabel={selected ? `Timezone: ${selected.city}` : 'Choose a timezone'}
          accessibilityState={{ expanded: open }}
          style={[styles.field, open && styles.fieldOpen]}
        >
          <MaterialIcons name="public" size={20} color={selected ? colors.accent : colors.textFaint} />
          <Animated.Text key={selectedId ?? 'none'} entering={FadeIn.duration(200)} style={[styles.value, !selected && styles.placeholder]}>
            {selected ? `${selected.city} (${selected.offset})` : 'Choose a timezone'}
          </Animated.Text>
          <Animated.View style={chevronStyle}>
            <MaterialIcons name="expand-more" size={24} color={colors.textMuted} />
          </Animated.View>
        </Pressable>
        <Animated.View style={[styles.list, listStyle]} pointerEvents={open ? 'auto' : 'none'}>
          {ZONES.map((z, i) => (
            <Option key={z.id} zone={z} index={i} open={progress} selected={z.id === selectedId} onPick={() => pick(z.id)} />
          ))}
        </Animated.View>
        <View style={styles.note}>
          <MaterialIcons name="event" size={18} color={colors.textMuted} />
          <Text style={styles.noteText}>
            {selected ? `Daily standup is at ${selected.standup} in ${selected.city}.` : 'Pick a timezone to see the standup time.'}
          </Text>
        </View>
      </View>
      <Hint>Open the field, then pick a city.</Hint>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.xl, paddingTop: space.xxl, alignItems: 'center', gap: space.lg },
  column: { width: '100%', maxWidth: 440, gap: space.sm },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginLeft: space.xs },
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
  option: { height: OPTION_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, gap: space.md, marginHorizontal: space.sm, borderRadius: radius.sm },
  optionActive: { backgroundColor: colors.accentSoft },
  city: { flex: 1, fontSize: 15, color: colors.text },
  citySelected: { fontWeight: '700' },
  offset: { fontSize: 13, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  tick: { width: 20, alignItems: 'center' },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm, paddingHorizontal: space.xs },
  noteText: { flex: 1, fontSize: 14, color: colors.textMuted },
});
