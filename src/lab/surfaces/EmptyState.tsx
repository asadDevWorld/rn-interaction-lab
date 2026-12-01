import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { haptic } from '../../shared';
import { colors, radius, space, type } from '../../theme';

type Mode = 'empty' | 'loading' | 'list';
const MESSAGES = [
  { from: 'Priya Raman', initials: 'PR', color: colors.violet, time: '9:41', subject: 'Site visit moved to Thursday', preview: 'The client asked to push it back a day, does 10am still work?' },
  { from: 'Tom Becker', initials: 'TB', color: colors.teal, time: '9:12', subject: 'Invoice 2041 paid', preview: 'Payment came through this morning. Thanks for the quick turnaround.' },
  { from: 'Studio team', initials: 'ST', color: colors.pink, time: '8:30', subject: 'Cover options for review', preview: 'Three directions attached. We lean towards the second one.' },
  { from: 'Grace Liu', initials: 'GL', color: colors.warning, time: 'Mon', subject: 'Lunch on Friday?', preview: 'There is a new noodle place near the station, my treat.' },
];

function Envelope() {
  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [bob]);
  const env = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(bob.value, [0, 1], [0, -12]) }, { rotate: `${interpolate(bob.value, [0, 1], [-3, 3])}deg` }],
  }));
  // The shadow shrinks and fades as the envelope floats higher.
  const shadow = useAnimatedStyle(() => ({
    opacity: interpolate(bob.value, [0, 1], [0.5, 0.25]),
    transform: [{ scaleX: interpolate(bob.value, [0, 1], [1, 0.75]) }],
  }));
  return (
    <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.envelope, env]}>
        <MaterialIcons name="mail-outline" size={52} color={colors.accent} />
      </Animated.View>
      <Animated.View style={[styles.shadow, shadow]} />
    </View>
  );
}

export function EmptyState() {
  const [mode, setMode] = useState<Mode>('empty');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const refresh = () => {
    setMode('loading');
    haptic.light();
    timer.current = setTimeout(() => {
      setMode('list');
      haptic.success();
    }, 1300);
  };
  const clear = () => {
    haptic.light();
    setMode('empty');
  };

  const loading = mode === 'loading';
  return (
    <View style={styles.root}>
      {mode === 'list' ? (
        <Animated.View key="list" exiting={FadeOut.duration(200)} style={styles.fill}>
          <View style={styles.listHeader}>
            <Text style={type.heading}>Inbox</Text>
            <Pressable onPress={clear} style={styles.clear} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear inbox">
              <MaterialIcons name="done-all" size={18} color={colors.textMuted} />
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            {MESSAGES.map((m, i) => (
              <Animated.View
                key={m.from}
                entering={FadeInDown.delay(i * 90).springify().damping(16)}
                style={styles.message}
              >
                <View style={[styles.avatar, { backgroundColor: m.color }]}>
                  <Text style={styles.avatarText}>{m.initials}</Text>
                </View>
                <View style={styles.flex}>
                  <View style={styles.topLine}>
                    <Text style={styles.from} numberOfLines={1}>{m.from}</Text>
                    <Text style={type.caption}>{m.time}</Text>
                  </View>
                  <Text style={styles.subject} numberOfLines={1}>{m.subject}</Text>
                  <Text style={type.caption} numberOfLines={1}>{m.preview}</Text>
                </View>
              </Animated.View>
            ))}
          </ScrollView>
        </Animated.View>
      ) : (
        <Animated.View key="empty" entering={FadeIn.delay(150)} exiting={FadeOut.duration(150)} style={[styles.fill, styles.center]}>
          <Envelope />
          <Text style={type.heading}>You are all caught up</Text>
          <Text style={styles.text}>New messages will land here. Pull in the latest with Refresh.</Text>
          <Pressable
            onPress={refresh}
            disabled={loading}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Refresh inbox"
            accessibilityState={{ busy: loading, disabled: loading }}
          >
            {loading ? <ActivityIndicator color="#fff" size="small" /> : <MaterialIcons name="refresh" size={18} color="#fff" />}
            <Text style={styles.buttonText}>{loading ? 'Checking' : 'Refresh'}</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { ...StyleSheet.absoluteFill },
  center: { alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  flex: { flex: 1 },
  art: { width: 140, height: 130, alignItems: 'center', justifyContent: 'flex-end', marginBottom: space.md },
  envelope: {
    width: 104,
    height: 84,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: 'rgba(108,140,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.lg,
  },
  shadow: { width: 80, height: 10, borderRadius: 40, backgroundColor: '#000' },
  text: { ...type.caption, textAlign: 'center', maxWidth: 280, lineHeight: 19 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.md,
    minWidth: 150,
    justifyContent: 'center',
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  buttonText: { ...type.body, color: '#fff', fontWeight: '700' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, paddingTop: space.lg },
  clear: { flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.xs },
  clearText: { ...type.body, color: colors.textMuted, fontWeight: '600' },
  list: { padding: space.lg, gap: space.sm },
  message: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '800' },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm },
  from: { ...type.body, fontWeight: '700', flex: 1 },
  subject: { ...type.body, marginVertical: 2 },
});
