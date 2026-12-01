import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ZoomIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { MaterialIcons } from '@expo/vector-icons';
import { Hint, Stage, haptic } from '../../shared';
import { colors, radius, space, spring } from '../../theme';

type Phase = 'idle' | 'loading' | 'success' | 'paid' | 'error' | 'retry';

const HEIGHT = 56;
const LOADING_MS = 1400;

function Spinner() {
  const rotation = useSharedValue(0);
  useEffect(() => {
    rotation.value = withRepeat(withTiming(360, { duration: 800, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(rotation);
  }, [rotation]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  return <Animated.View entering={FadeIn.delay(120)} exiting={FadeOut.duration(120)} style={[styles.spinner, style]} />;
}

function PayButton({ wide, amount, failsFirst }: { wide: number; amount: string; failsFirst: boolean }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const failNext = useRef(failsFirst);
  const width = useSharedValue(wide);
  const bg = useSharedValue<string>(colors.accent);
  const shakeX = useSharedValue(0);
  const scale = useSharedValue(1);

  // Drives the state machine forward: each phase schedules the next one.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const collapsed = phase === 'loading' || phase === 'success' || phase === 'error';
    width.value = withSpring(collapsed ? HEIGHT : wide, spring);
    if (phase === 'idle' || phase === 'loading') {
      bg.value = withTiming(colors.accent, { duration: 250 });
    }
    if (phase === 'loading') {
      timer = setTimeout(() => {
        const fails = failNext.current;
        failNext.current = false;
        setPhase(fails ? 'error' : 'success');
      }, LOADING_MS);
    } else if (phase === 'success') {
      bg.value = withTiming(colors.success, { duration: 250 });
      haptic.success();
      timer = setTimeout(() => setPhase('paid'), 900);
    } else if (phase === 'error') {
      bg.value = withTiming(colors.danger, { duration: 200 });
      haptic.error();
      shakeX.value = withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 60 }),
        withTiming(-7, { duration: 60 }),
        withTiming(7, { duration: 60 }),
        withSpring(0, { damping: 8, stiffness: 300 }),
      );
      timer = setTimeout(() => setPhase('retry'), 900);
    }
    return () => {
      if (timer) {
        clearTimeout(timer);
      }
    };
  }, [phase, wide, width, bg, shakeX]);

  const onPress = () => {
    scale.value = withSequence(withTiming(0.95, { duration: 70 }), withSpring(1, spring));
    if (phase === 'idle' || phase === 'retry') {
      haptic.light();
      setPhase('loading');
    } else if (phase === 'paid') {
      failNext.current = failsFirst;
      setPhase('idle');
    }
  };

  const style = useAnimatedStyle(() => ({
    width: width.value,
    backgroundColor: bg.value,
    transform: [{ translateX: shakeX.value }, { scale: scale.value }],
  }));

  const label = phase === 'paid' ? 'Paid' : phase === 'retry' ? 'Try again' : `Pay ${amount}`;
  const busy = phase === 'loading' || phase === 'success' || phase === 'error';

  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
    >
      <Animated.View style={[styles.button, style]}>
        {phase === 'loading' && <Spinner />}
        {phase === 'success' && (
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <MaterialIcons name="check" size={28} color="#fff" />
          </Animated.View>
        )}
        {phase === 'error' && (
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <MaterialIcons name="close" size={28} color="#fff" />
          </Animated.View>
        )}
        {!busy && (
          <Animated.View key={phase} entering={FadeIn.delay(160)} style={styles.row}>
            {phase === 'paid' && <MaterialIcons name="check-circle" size={20} color="#fff" />}
            {phase === 'retry' && <MaterialIcons name="refresh" size={20} color="#fff" />}
            <Text style={styles.label} numberOfLines={1}>
              {label}
            </Text>
          </Animated.View>
        )}
      </Animated.View>
    </Pressable>
  );
}

export default function LoadingButton() {
  const { width } = useWindowDimensions();
  const wide = Math.min(width - space.xl * 2, 340);
  return (
    <Stage>
      <View style={styles.block}>
        <Text style={styles.caption}>Succeeds</Text>
        <PayButton wide={wide} amount="$24.00" failsFirst={false} />
      </View>
      <View style={styles.block}>
        <Text style={styles.caption}>Card declined first, then succeeds</Text>
        <PayButton wide={wide} amount="$24.00" failsFirst />
      </View>
      <Hint>Tap to pay. Tap "Paid" to reset.</Hint>
    </Stage>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: 'center', gap: space.sm, marginBottom: space.lg },
  caption: { fontSize: 12, fontWeight: '600', color: colors.textFaint, textTransform: 'uppercase', letterSpacing: 0.8 },
  button: {
    height: HEIGHT,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  label: { color: '#fff', fontSize: 17, fontWeight: '700' },
  spinner: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.95)',
    borderTopColor: 'transparent',
    borderRightColor: 'rgba(255,255,255,0.25)',
  },
});
