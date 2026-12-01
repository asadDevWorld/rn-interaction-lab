import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { runOnJS, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { Canvas, Circle, DashPathEffect, Path, Skia } from '@shopify/react-native-skia';
import { MaterialIcons } from '@expo/vector-icons';
import { Hint, Stage, clamp, haptic, useLatest } from '../../shared';
import { colors, radius, space, spring, type } from '../../theme';

const PERSPECTIVE = 900;
const MAX_ANGLE = 88;

export default function PaperFold() {
  const { width, height } = useWindowDimensions();
  const cardW = Math.min(width - space.xl * 2, 420);
  const panelH = clamp(height * 0.17, 110, 170);

  // 0 = fully open, 1 = folded flat.
  const fold = useSharedValue(0);
  const startFold = useSharedValue(0);
  const settled = useLatest(() => haptic.light());

  const theta = useDerivedValue(() => clamp(fold.value, 0, 1) * MAX_ANGLE);
  // Projected height of one tilted panel, including perspective shrink of the receding edge.
  const tiltedH = useDerivedValue(() => {
    const rad = (theta.value * Math.PI) / 180;
    return (panelH * Math.cos(rad) * PERSPECTIVE) / (PERSPECTIVE + panelH * Math.sin(rad));
  });

  const settle = (target: number, velocity: number) => {
    'worklet';
    fold.value = withSpring(target, { ...spring, velocity }, (finished) => {
      if (finished) {
        runOnJS(settled)();
      }
    });
  };

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onActivate: () => {
      'worklet';
      startFold.value = fold.value;
    },
    onUpdate: (e) => {
      'worklet';
      fold.value = clamp(startFold.value - e.translationY / (panelH * 2), 0, 1);
    },
    onDeactivate: (e) => {
      'worklet';
      const v = e.velocityY;
      const target = v < -300 ? 1 : v > 300 ? 0 : fold.value > 0.5 ? 1 : 0;
      settle(target, -v / (panelH * 2));
    },
  });

  const tap = useTapGesture({
    maxDuration: 300,
    onActivate: () => {
      'worklet';
      settle(fold.value > 0.5 ? 0 : 1, 0);
    },
  });

  const gesture = useCompetingGestures(pan, tap);

  const containerStyle = useAnimatedStyle(() => ({ height: panelH + tiltedH.value * 2 }));
  const middleStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: PERSPECTIVE }, { rotateX: `${-theta.value}deg` }],
  }));
  const bottomStyle = useAnimatedStyle(() => ({
    top: panelH + tiltedH.value * 2 - panelH,
    transform: [{ perspective: PERSPECTIVE }, { rotateX: `${theta.value}deg` }],
  }));

  return (
    <Stage>
      <GestureDetector gesture={gesture}>
        <Animated.View
          collapsable={false}
          style={[{ width: cardW }, containerStyle]}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Trail map. Tap to fold or unfold."
        >
          <Animated.View style={[styles.panel, styles.middle, { top: panelH, height: panelH }, middleStyle]}>
            <RouteMap width={cardW} height={panelH} />
            <Shade theta={theta} strength={0.55} />
          </Animated.View>
          <Animated.View style={[styles.panel, styles.bottom, { height: panelH }, bottomStyle]}>
            <TrailStats />
            <Shade theta={theta} strength={0.3} />
          </Animated.View>
          <View style={[styles.panel, styles.top, { height: panelH }]}>
            <TrailHeader />
          </View>
        </Animated.View>
      </GestureDetector>
      <Hint>Drag up to fold the map, down to open it. Tap to toggle.</Hint>
    </Stage>
  );
}

function Shade({ theta, strength }: { theta: SharedValue<number>; strength: number }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.sin((theta.value * Math.PI) / 180) * strength }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, style]} />;
}

function TrailHeader() {
  return (
    <View style={styles.header}>
      <View style={styles.badge}>
        <MaterialIcons name="hiking" size={26} color={colors.bg} />
      </View>
      <View style={styles.headerText}>
        <Text style={styles.title}>Coastal Ridge Trail</Text>
        <Text style={styles.sub}>12.4 km loop, about 4 h 10 min</Text>
      </View>
      <MaterialIcons name="unfold-more" size={24} color="#6B5E4B" />
    </View>
  );
}

function RouteMap({ width, height }: { width: number; height: number }) {
  const contours = Skia.Path.MakeFromSVGString(
    [0.25, 0.45, 0.65]
      .map((k) => {
        const cx = width * 0.62;
        const cy = height * 0.5;
        const rx = width * 0.5 * k;
        const ry = height * 0.6 * k;
        return `M ${cx - rx} ${cy} C ${cx - rx} ${cy - ry} ${cx + rx} ${cy - ry * 1.2} ${cx + rx} ${cy} C ${cx + rx} ${cy + ry} ${cx - rx} ${cy + ry * 0.8} ${cx - rx} ${cy} Z`;
      })
      .join(' '),
  );
  const route = Skia.Path.MakeFromSVGString(
    `M ${width * 0.08} ${height * 0.8} C ${width * 0.3} ${height * 0.9} ${width * 0.28} ${height * 0.2} ${width * 0.5} ${height * 0.25} S ${width * 0.8} ${height * 0.7} ${width * 0.92} ${height * 0.3}`,
  );
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      {contours ? <Path path={contours} style="stroke" strokeWidth={1.2} color="rgba(107,94,75,0.35)" /> : null}
      {route ? (
        <Path path={route} style="stroke" strokeWidth={3} strokeCap="round" color="#E4572E">
          <DashPathEffect intervals={[8, 6]} />
        </Path>
      ) : null}
      <Circle cx={width * 0.08} cy={height * 0.8} r={6} color="#2E7D5B" />
      <Circle cx={width * 0.92} cy={height * 0.3} r={6} color="#E4572E" />
    </Canvas>
  );
}

function TrailStats() {
  const stats: { label: string; value: string }[] = [
    { label: 'Climb', value: '+640 m' },
    { label: 'Level', value: 'Moderate' },
    { label: 'Best', value: 'Spring' },
  ];
  return (
    <View style={styles.stats}>
      {stats.map((s) => (
        <View key={s.label} style={styles.stat}>
          <Text style={styles.statValue}>{s.value}</Text>
          <Text style={styles.statLabel}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

const PAPER = '#F4ECDD';

const styles = StyleSheet.create({
  panel: { position: 'absolute', left: 0, right: 0, backgroundColor: PAPER, overflow: 'hidden' },
  top: { top: 0, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  middle: { transformOrigin: 'top', backgroundColor: '#EFE5D2' },
  bottom: { transformOrigin: 'bottom', borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  shade: { backgroundColor: '#000' },
  header: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  badge: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: '#F2B134', alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1 },
  title: { ...type.heading, color: '#2B241A', fontSize: 20 },
  sub: { ...type.caption, color: '#6B5E4B', marginTop: 2 },
  stats: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: space.lg },
  stat: { alignItems: 'center', gap: 2 },
  statValue: { ...type.heading, color: '#2B241A' },
  statLabel: { ...type.caption, color: '#6B5E4B' },
});
