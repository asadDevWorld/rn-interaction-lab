import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  FadeIn,
  ZoomIn,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Hint, Stage, haptic, useLatest } from '../../shared';
import { colors, radius, space, spring, type } from '../../theme';

type Phase = 'confirm' | 'loading' | 'done';
const HIDDEN = 600;

export function ConfirmDrawer() {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('confirm');
  const height = useSharedValue(HIDDEN);
  const ty = useSharedValue(HIDDEN);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const onClosed = useLatest(() => {
    setOpen(false);
    setPhase('confirm');
  });

  const show = () => {
    setOpen(true);
    haptic.medium();
    ty.value = withSpring(0, spring);
  };
  const close = () => {
    ty.value = withSpring(height.value + 40, spring, (finished) => {
      if (finished) {
        runOnJS(onClosed)();
      }
    });
  };
  const remove = () => {
    setPhase('loading');
    later(() => {
      setPhase('done');
      haptic.success();
      later(close, 1300);
    }, 1400);
  };

  const pan = usePanGesture({
    enabled: phase === 'confirm',
    activeOffsetY: [-8, 8],
    onUpdate: (e) => {
      'worklet';
      ty.value = e.translationY > 0 ? e.translationY : e.translationY * 0.2;
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > height.value * 0.35 || e.velocityY > 800) {
        ty.value = withSpring(height.value + 40, { ...spring, velocity: e.velocityY }, (finished) => {
          if (finished) {
            runOnJS(onClosed)();
          }
        });
      } else {
        ty.value = withSpring(0, { ...spring, velocity: e.velocityY });
      }
    },
  });

  const onLayout = (e: LayoutChangeEvent) => {
    height.value = e.nativeEvent.layout.height;
  };

  const drawerStyle = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(-24, ty.value) }] }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ty.value, [0, height.value], [0.6, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.root}>
      <Stage>
        <View style={styles.profile}>
          <MaterialIcons name="account-circle" size={56} color={colors.textMuted} />
          <Text style={type.heading}>Jordan Ellis</Text>
          <Text style={type.caption}>Member since March 2021</Text>
        </View>
        <Pressable
          onPress={show}
          style={({ pressed }) => [styles.dangerOutline, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Delete account"
          accessibilityState={{ expanded: open }}
        >
          <MaterialIcons name="delete-outline" size={20} color={colors.danger} />
          <Text style={styles.dangerOutlineText}>Delete account</Text>
        </Pressable>
        <Hint>Drag the drawer down, or fling it, to dismiss.</Hint>
      </Stage>

      <Animated.View style={[styles.backdrop, backdropStyle]} pointerEvents={open ? 'auto' : 'none'}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={phase === 'confirm' ? close : undefined}
          accessibilityRole="button"
          accessibilityLabel="Dismiss drawer"
        />
      </Animated.View>

      <Animated.View style={[styles.drawer, drawerStyle]} onLayout={onLayout} pointerEvents={open ? 'auto' : 'none'}>
        <GestureDetector gesture={pan}>
          <View collapsable={false} style={styles.dragArea}>
            <View style={styles.handle} />
            {phase === 'done' ? (
              <Animated.View entering={FadeIn} style={styles.body}>
                <Animated.View entering={ZoomIn.springify()} style={[styles.badge, styles.badgeSuccess]}>
                  <MaterialIcons name="check" size={30} color={colors.success} />
                </Animated.View>
                <Text style={type.heading}>Account deleted</Text>
                <Text style={styles.text}>We have removed your data. Sorry to see you go.</Text>
              </Animated.View>
            ) : (
              <View style={styles.body}>
                <View style={[styles.badge, styles.badgeDanger]}>
                  <MaterialIcons name="warning-amber" size={30} color={colors.danger} />
                </View>
                <Text style={type.heading}>Delete your account?</Text>
                <Text style={styles.text}>
                  Your projects, 142 photos and billing history will be removed for good. This cannot be undone.
                </Text>
              </View>
            )}
          </View>
        </GestureDetector>
        <View style={[styles.actions, phase === 'done' && styles.hidden]} pointerEvents={phase === 'confirm' ? 'auto' : 'none'}>
          <Pressable onPress={close} style={[styles.btn, styles.btnGhost]} accessibilityRole="button" accessibilityLabel="Cancel">
            <Text style={styles.btnGhostText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={remove}
            style={[styles.btn, styles.btnDanger]}
            accessibilityRole="button"
            accessibilityLabel="Delete account permanently"
            accessibilityState={{ busy: phase === 'loading' }}
          >
            {phase === 'loading' ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnDangerText}>Delete</Text>}
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  profile: { alignItems: 'center', gap: space.xs },
  dangerOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(244,63,94,0.45)',
    backgroundColor: 'rgba(244,63,94,0.08)',
  },
  dangerOutlineText: { ...type.body, color: colors.danger, fontWeight: '700' },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  drawer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -24,
    paddingBottom: space.xl + 24,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dragArea: { paddingHorizontal: space.xl, paddingTop: space.md },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.textFaint, marginBottom: space.lg },
  body: { alignItems: 'center', gap: space.sm, minHeight: 170, paddingBottom: space.lg, maxWidth: 420, alignSelf: 'center' },
  badge: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  badgeDanger: { backgroundColor: 'rgba(244,63,94,0.15)' },
  badgeSuccess: { backgroundColor: 'rgba(34,197,94,0.15)' },
  text: { ...type.caption, textAlign: 'center', lineHeight: 19 },
  actions: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.xl, maxWidth: 460, width: '100%', alignSelf: 'center' },
  hidden: { opacity: 0 },
  btn: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  btnGhost: { backgroundColor: colors.surface },
  btnGhostText: { ...type.body, fontWeight: '600', color: colors.text },
  btnDanger: { backgroundColor: colors.danger },
  btnDangerText: { ...type.body, fontWeight: '700', color: '#fff' },
});
