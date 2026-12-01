import { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import {
  BackdropBlur,
  Blur,
  Canvas,
  Circle,
  Fill,
  Group,
  Paint,
  RoundedRect,
  Skia,
} from '@shopify/react-native-skia';
import {
  Icon,
  useHaptic,
  useLatest,
  type HapticsHandler,
  type IconName,
} from '../shared';
import { colors, radius, space, type } from '../theme';

interface OrbSpec {
  color: string;
  home: [number, number];
  speed: [number, number];
  phase: number;
}

const ORBS: OrbSpec[] = [
  { color: '#6C8CFF', home: [0.28, 0.28], speed: [0.21, 0.17], phase: 0 },
  { color: '#EC4899', home: [0.74, 0.34], speed: [0.16, 0.23], phase: 1.7 },
  { color: '#14B8A6', home: [0.3, 0.72], speed: [0.19, 0.14], phase: 3.1 },
  { color: '#F59E0B', home: [0.72, 0.7], speed: [0.13, 0.2], phase: 4.4 },
];

/** Where orb `i` drifts to at time `t` (seconds), in canvas coordinates. */
function driftPos(
  i: number,
  t: number,
  w: number,
  h: number
): { x: number; y: number } {
  'worklet';
  const o = ORBS[i]!;
  const amp = Math.min(w, h) * 0.16;
  return {
    x:
      o.home[0] * w +
      Math.sin(t * o.speed[0] * Math.PI * 2 * 0.3 + o.phase) * amp,
    y:
      o.home[1] * h +
      Math.cos(t * o.speed[1] * Math.PI * 2 * 0.3 + o.phase) * amp,
  };
}

const DEFAULT_ORB_COLORS = ORBS.map((o) => o.color);
const DEFAULT_HINT =
  'Drag anywhere to pull the nearest light toward your finger.';

export interface BlurOrbsProps {
  /** Title on the frosted card. */
  title?: string;
  /** Line under the title. */
  subtitle?: string;
  /** Material Icons name above the title. */
  icon?: IconName;
  /** Colours of the four orbs (missing entries keep the defaults). */
  orbColors?: string[];
  haptics?: HapticsHandler;
  /** Instruction line at the bottom. `null` hides it. */
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
}

/** Four drifting glowing orbs behind a frosted glass card; drag to pull the nearest one. */
export function BlurOrbs({
  title = 'Evening Wind-down',
  subtitle = 'Soft rain and low piano, 42 minutes',
  icon = 'nights-stay',
  orbColors = DEFAULT_ORB_COLORS,
  haptics,
  hint = DEFAULT_HINT,
  style,
}: BlurOrbsProps) {
  const haptic = useHaptic(haptics);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w, h } = size;
  const time = useSharedValue(0);
  const active = useSharedValue(-1);
  const touchX = useSharedValue(0);
  const touchY = useSharedValue(0);
  const grabbed = useLatest(() => haptic.light());

  useFrameCallback((f) => {
    time.value = f.timeSinceFirstFrame / 1000;
  });

  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      'worklet';
      let best = 0;
      let bestD = Number.MAX_VALUE;
      for (let i = 0; i < ORBS.length; i++) {
        const p = driftPos(i, time.value, w, h);
        const d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      touchX.value = e.x;
      touchY.value = e.y;
      active.value = best;
      runOnJS(grabbed)();
    },
    onUpdate: (e) => {
      'worklet';
      touchX.value = e.x;
      touchY.value = e.y;
    },
    onFinalize: () => {
      'worklet';
      active.value = -1;
    },
  });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };

  const cardW = Math.min(w - space.xl * 2, 360);
  const cardH = 190;
  const cardX = (w - cardW) / 2;
  const cardY = (h - cardH) / 2;
  const card = Skia.RRectXY(
    Skia.XYWHRect(cardX, cardY, Math.max(0, cardW), cardH),
    radius.xl,
    radius.xl
  );
  const orbR = Math.min(w, h) * 0.24;

  return (
    <GestureDetector gesture={pan}>
      <View
        collapsable={false}
        style={[styles.root, style]}
        onLayout={onLayout}
      >
        {w > 0 ? (
          <>
            <Canvas style={StyleSheet.absoluteFill}>
              <Group
                layer={
                  <Paint>
                    <Blur blur={orbR * 0.45} />
                  </Paint>
                }
              >
                {ORBS.map((o, i) => (
                  <Orb
                    key={o.color}
                    index={i}
                    color={orbColors[i] ?? o.color}
                    r={orbR}
                    w={w}
                    h={h}
                    time={time}
                    active={active}
                    touchX={touchX}
                    touchY={touchY}
                  />
                ))}
              </Group>
              <BackdropBlur blur={22} clip={card}>
                <Fill color="rgba(255,255,255,0.08)" />
              </BackdropBlur>
              <RoundedRect
                rect={card}
                style="stroke"
                strokeWidth={1}
                color="rgba(255,255,255,0.22)"
              />
            </Canvas>
            <View
              pointerEvents="none"
              style={[
                styles.card,
                { left: cardX, top: cardY, width: cardW, height: cardH },
              ]}
            >
              <Icon name={icon} size={28} color={colors.text} />
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.sub}>{subtitle}</Text>
            </View>
          </>
        ) : null}
        {hint ? (
          <Text style={styles.hint} pointerEvents="none">
            {hint}
          </Text>
        ) : null}
      </View>
    </GestureDetector>
  );
}

interface OrbProps {
  index: number;
  color: string;
  r: number;
  w: number;
  h: number;
  time: SharedValue<number>;
  active: SharedValue<number>;
  touchX: SharedValue<number>;
  touchY: SharedValue<number>;
}

function Orb({
  index,
  color,
  r,
  w,
  h,
  time,
  active,
  touchX,
  touchY,
}: OrbProps) {
  const pull = useSharedValue(0);

  useAnimatedReaction(
    () => active.value === index,
    (isActive, prev) => {
      if (isActive !== prev) {
        pull.value = withSpring(isActive ? 1 : 0, {
          damping: 14,
          stiffness: 90,
        });
      }
    }
  );

  const cx = useDerivedValue(() => {
    const p = driftPos(index, time.value, w, h);
    return p.x + (touchX.value - p.x) * pull.value * 0.9;
  });
  const cy = useDerivedValue(() => {
    const p = driftPos(index, time.value, w, h);
    return p.y + (touchY.value - p.y) * pull.value * 0.9;
  });
  const radiusSV = useDerivedValue(() => r * (1 + pull.value * 0.12));

  return <Circle cx={cx} cy={cy} r={radiusSV} color={color} opacity={0.85} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  card: {
    position: 'absolute',
    padding: space.xl,
    justifyContent: 'flex-end',
    gap: space.xs,
  },
  title: { ...type.title },
  sub: { ...type.body, color: 'rgba(243,244,246,0.75)' },
  hint: {
    ...type.caption,
    position: 'absolute',
    left: space.xl,
    right: space.xl,
    bottom: space.xl,
    textAlign: 'center',
  },
});
