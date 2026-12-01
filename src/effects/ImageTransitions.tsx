import { useMemo, useRef, useState } from 'react';
import {
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import {
  Easing,
  runOnJS,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  Canvas,
  Fill,
  ImageShader,
  Shader,
  Skia,
  type SkImage,
} from '@shopify/react-native-skia';
import { Icon, useHaptic, useLatest, type HapticsHandler } from '../shared';
import { colors, radius, space, type } from '../theme';

const STYLES = ['Fade', 'Wipe', 'Circle', 'Pixelate'] as const;

/** A transition style; each maps to one branch of the shader. */
export type TransitionMode = (typeof STYLES)[number];

/**
 * A photo for ImageTransitions. `image` is a Skia image (drawn with fit "cover"), or a function that
 * paints one for the frame size in points and the pixel ratio (drawn with fit "fill").
 */
export interface TransitionPhoto {
  title: string;
  place: string;
  image:
    | SkImage
    | null
    | ((width: number, height: number, scale: number) => SkImage | null);
}

export interface ImageTransitionsProps {
  /** Photos to cycle through. Only the first four are used (the shader binds four images). */
  photos: TransitionPhoto[];
  /** Transition style selected at start. */
  initialMode?: TransitionMode;
  /** Transition styles offered as chips. */
  modes?: TransitionMode[];
  /** Transition length in milliseconds. */
  duration?: number;
  /** Called with the index of the photo now shown, after each transition finishes. */
  onChange?: (index: number) => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const SLOTS = [0, 1, 2, 3];

// Four photos are bound as child shaders; `fromI` / `toI` pick which two are mixed, so swapping
// slides never has to re-render the React tree mid-transition.
const SKSL = `
uniform shader p0;
uniform shader p1;
uniform shader p2;
uniform shader p3;
uniform float fromI;
uniform float toI;
uniform float progress;
uniform float mode;
uniform float2 size;

half4 pick(float i, float2 xy) {
  if (i < 0.5) { return p0.eval(xy); }
  if (i < 1.5) { return p1.eval(xy); }
  if (i < 2.5) { return p2.eval(xy); }
  return p3.eval(xy);
}

half4 main(float2 xy) {
  float t = progress;
  if (mode < 0.5) {
    return mix(pick(fromI, xy), pick(toI, xy), t);
  }
  if (mode < 1.5) {
    float2 uv = xy / size;
    float edge = mix(-0.15, 1.15, t);
    float m = 1.0 - smoothstep(edge - 0.06, edge + 0.06, uv.x * 0.85 + uv.y * 0.15);
    return mix(pick(fromI, xy), pick(toI, xy), m);
  }
  if (mode < 2.5) {
    float2 c = size * 0.5;
    float d = length(xy - c) / length(c);
    float r = t * 1.15;
    float m = 1.0 - smoothstep(r - 0.05, r, d);
    return mix(pick(fromI, xy), pick(toI, xy), m);
  }
  float cell = max(1.0, size.x * 0.09 * (1.0 - abs(2.0 * t - 1.0)));
  float2 q = (floor(xy / cell) + 0.5) * cell;
  return mix(pick(fromI, q), pick(toI, q), smoothstep(0.4, 0.6, t));
}
`;

const effect = Skia.RuntimeEffect.Make(SKSL);

/** A photo frame that moves to the next photo with a Fade, Wipe, Circle or Pixelate shader transition. */
export function ImageTransitions({
  photos,
  initialMode = 'Fade',
  modes = [...STYLES],
  duration = 1000,
  onChange,
  haptics,
  style,
}: ImageTransitionsProps) {
  const haptic = useHaptic(haptics);
  const { width, height } = useWindowDimensions();
  const w = Math.min(width - space.xl * 2, 440);
  const h = Math.min(w * 1.15, height * 0.48);

  const count = Math.min(photos.length, SLOTS.length);
  const images = useMemo(
    () =>
      photos
        .slice(0, SLOTS.length)
        .map((p) =>
          typeof p.image === 'function'
            ? p.image(w, h, PixelRatio.get())
            : p.image
        ),
    [photos, w, h]
  );
  // The shader always has four inputs; with fewer photos they repeat.
  const bound = count > 0 ? SLOTS.map((i) => images[i % count] ?? null) : [];
  const fits =
    count > 0
      ? SLOTS.map((i) =>
          typeof photos[i % count]?.image === 'function'
            ? ('fill' as const)
            : ('cover' as const)
        )
      : [];
  const initialModeIndex = Math.max(0, STYLES.indexOf(initialMode));

  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState(initialModeIndex);
  const busy = useRef(false);

  const fromI = useSharedValue(0);
  const toI = useSharedValue(0);
  const progress = useSharedValue(0);
  const modeSV = useSharedValue(initialModeIndex);

  const finished = useLatest((next: number) => {
    busy.current = false;
    setIndex(next);
    onChange?.(next);
  });

  const uniforms = useDerivedValue(() => ({
    fromI: fromI.value,
    toI: toI.value,
    progress: progress.value,
    mode: modeSV.value,
    size: [w, h],
  }));

  const next = () => {
    if (busy.current || count < 2) {
      return;
    }
    busy.current = true;
    haptic.light();
    const target = (index + 1) % count;
    toI.value = target;
    progress.value = 0;
    progress.value = withTiming(
      1,
      { duration, easing: Easing.inOut(Easing.cubic) },
      (done) => {
        if (done) {
          fromI.value = target;
          progress.value = 0;
          runOnJS(finished)(target);
        }
      }
    );
  };

  const pickMode = (i: number) => {
    haptic.select();
    setMode(i);
    modeSV.value = i;
  };

  const scene = photos[index];
  const ready =
    effect !== null && bound.length > 0 && bound.every((img) => img !== null);

  return (
    <View style={[styles.root, style]}>
      <View style={[styles.frame, { width: w, height: h }]}>
        {ready && effect ? (
          <Canvas
            style={{ width: w, height: h }}
            accessibilityLabel={`Photo: ${scene?.title ?? ''}`}
          >
            <Fill>
              <Shader source={effect} uniforms={uniforms}>
                {bound.map((img, i) => (
                  <ImageShader
                    key={i}
                    image={img}
                    fit={fits[i] ?? 'cover'}
                    rect={{ x: 0, y: 0, width: w, height: h }}
                  />
                ))}
              </Shader>
            </Fill>
          </Canvas>
        ) : (
          <Text style={styles.fallback}>
            This device could not build the transition shader.
          </Text>
        )}
      </View>

      <View style={styles.caption}>
        <View style={styles.captionText}>
          <Text style={styles.title}>{scene?.title}</Text>
          <Text style={styles.place}>{scene?.place}</Text>
        </View>
        <Pressable
          onPress={next}
          style={styles.next}
          accessibilityRole="button"
          accessibilityLabel="Next photo"
        >
          <Text style={styles.nextText}>Next</Text>
          <Icon name="arrow-forward" size={20} color={colors.bg} />
        </Pressable>
      </View>

      <View style={styles.chips}>
        {modes.map((label) => {
          const i = STYLES.indexOf(label);
          return (
            <Pressable
              key={label}
              onPress={() => pickMode(i)}
              style={[styles.chip, mode === i && styles.chipOn]}
              accessibilityRole="button"
              accessibilityLabel={`${label} transition`}
              accessibilityState={{ selected: mode === i }}
            >
              <Text style={[styles.chipText, mode === i && styles.chipTextOn]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    gap: space.lg,
  },
  frame: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  fallback: { ...type.caption, textAlign: 'center', padding: space.xl },
  caption: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 440,
    gap: space.md,
  },
  captionText: { flex: 1 },
  title: { ...type.heading },
  place: { ...type.caption },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    backgroundColor: colors.text,
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  nextText: { ...type.body, color: colors.bg, fontWeight: '700' },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.sm,
  },
  chip: {
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.accentSoft },
  chipText: { ...type.body, color: colors.textMuted },
  chipTextOn: { color: colors.accent, fontWeight: '700' },
});
