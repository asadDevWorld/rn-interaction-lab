import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, {
  Extrapolation,
  FadeInDown,
  LinearTransition,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Hint, haptic } from '../../shared';
import { colors, radius, space, spring, type } from '../../theme';

const FAB = { w: 136, h: 52 };
const CARD_H = 250;

export function MorphModal() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState([
    { id: 2, text: 'Groceries for Sunday' },
    { id: 1, text: 'Ideas for the balcony garden' },
  ]);
  const t = useSharedValue(0);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  const show = () => {
    setOpen(true);
    haptic.light();
    t.value = withSpring(1, { ...spring, damping: 20 });
  };
  const hide = () => {
    Keyboard.dismiss();
    setOpen(false);
    t.value = withSpring(0, { ...spring, damping: 22 });
  };
  const save = () => {
    const clean = title.trim();
    if (clean.length > 0) {
      setNotes((n) => [{ id: Date.now(), text: clean }, ...n].slice(0, 5));
      haptic.success();
    }
    setTitle('');
    hide();
  };

  const cardW = Math.min(size.w - space.xl * 2, 380);
  const from = { x: size.w - FAB.w - space.xl, y: size.h - FAB.h - space.xl, w: FAB.w, h: FAB.h, r: FAB.h / 2 };
  const to = { x: (size.w - cardW) / 2, y: Math.max(space.lg, size.h * 0.4 - CARD_H / 2), w: cardW, h: CARD_H, r: radius.xl };

  const morphStyle = useAnimatedStyle(() => ({
    left: interpolate(t.value, [0, 1], [from.x, to.x]),
    top: interpolate(t.value, [0, 1], [from.y, to.y]),
    width: interpolate(t.value, [0, 1], [from.w, to.w]),
    height: interpolate(t.value, [0, 1], [from.h, to.h]),
    borderRadius: interpolate(t.value, [0, 1], [from.r, to.r], Extrapolation.CLAMP),
    backgroundColor: interpolateColor(t.value, [0, 1], [colors.accent, colors.surfaceRaised]),
  }));
  const fabContent = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.3], [1, 0], Extrapolation.CLAMP),
  }));
  const cardContent = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0.6, 1], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(t.value, [0.6, 1], [12, 0], Extrapolation.CLAMP) }],
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: interpolate(t.value, [0, 1], [0, 0.65], Extrapolation.CLAMP) }));

  return (
    <View style={styles.root} onLayout={onLayout}>
      <View style={styles.page}>
        <Text style={styles.heading}>Notes</Text>
        {notes.map((n) => (
          <Animated.View key={n.id} entering={FadeInDown.springify()} layout={LinearTransition} style={styles.note}>
            <MaterialIcons name="sticky-note-2" size={18} color={colors.textMuted} />
            <Text style={styles.noteText} numberOfLines={1}>{n.text}</Text>
          </Animated.View>
        ))}
        <Hint>Tap the button in the corner to morph it into a card.</Hint>
      </View>

      <Animated.View style={[styles.backdrop, backdrop]} pointerEvents={open ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={hide} accessibilityRole="button" accessibilityLabel="Close new note" />
      </Animated.View>

      {size.w > 0 ? (
        <Animated.View style={[styles.morph, morphStyle]}>
          <Animated.View style={[StyleSheet.absoluteFill, fabContent]} pointerEvents={open ? 'none' : 'auto'}>
            <Pressable
              onPress={show}
              style={styles.fab}
              accessibilityRole="button"
              accessibilityLabel="New note"
              accessibilityState={{ expanded: open }}
            >
              <MaterialIcons name="edit" size={20} color="#fff" />
              <Text style={styles.fabText}>New note</Text>
            </Pressable>
          </Animated.View>
          <Animated.View style={[styles.card, { width: to.w, height: to.h }, cardContent]} pointerEvents={open ? 'auto' : 'none'}>
            <Text style={styles.cardTitle}>New note</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Title"
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              returnKeyType="done"
              onSubmitEditing={save}
              accessibilityLabel="Note title"
            />
            <View style={styles.row}>
              <Pressable onPress={hide} style={[styles.btn, styles.btnGhost]} accessibilityRole="button" accessibilityLabel="Cancel">
                <Text style={styles.btnGhostText}>Cancel</Text>
              </Pressable>
              <Pressable onPress={save} style={[styles.btn, styles.btnPrimary]} accessibilityRole="button" accessibilityLabel="Save note">
                <Text style={styles.btnPrimaryText}>Save</Text>
              </Pressable>
            </View>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  page: { flex: 1, padding: space.xl, gap: space.sm },
  heading: { ...type.title, marginBottom: space.sm },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noteText: { ...type.body, flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  morph: {
    position: 'absolute',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  fab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  fabText: { ...type.body, color: '#fff', fontWeight: '700' },
  card: { position: 'absolute', top: 0, left: 0, padding: space.xl, gap: space.lg, justifyContent: 'space-between' },
  cardTitle: type.heading,
  input: {
    ...type.body,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', gap: space.md },
  btn: { flex: 1, alignItems: 'center', paddingVertical: space.md + 2, borderRadius: radius.md },
  btnGhost: { backgroundColor: colors.surface },
  btnGhostText: { ...type.body, fontWeight: '600', color: colors.textMuted },
  btnPrimary: { backgroundColor: colors.accent },
  btnPrimaryText: { ...type.body, fontWeight: '700', color: '#fff' },
});
