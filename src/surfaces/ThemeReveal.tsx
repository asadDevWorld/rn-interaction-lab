import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Icon, useHaptic, type HapticsHandler, type IconName } from '../shared';
import { colors, radius, space } from '../theme';

const TOGGLE = 44;

/** Colours of one ThemeReveal scene. */
export interface ThemeRevealPalette {
  bg: string;
  card: string;
  row: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  toggleBg: string;
  toggleIcon: string;
}

/** The sample profile shown on the settings card. */
export interface ThemeRevealProfile {
  initials: string;
  name: string;
  subtitle: string;
}

const PROFILE: ThemeRevealProfile = {
  initials: 'SR',
  name: 'Sana Rahman',
  subtitle: 'Pro plan · renews 12 Jan',
};

interface Palette extends ThemeRevealPalette {
  name: 'Light' | 'Dark';
  bg: string;
  card: string;
  row: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  toggleBg: string;
  toggleIcon: string;
}
const LIGHT: Palette = {
  name: 'Light',
  bg: '#F3F4F7',
  card: '#FFFFFF',
  row: '#F5F6F9',
  text: '#12141A',
  muted: '#6B7280',
  border: 'rgba(0,0,0,0.07)',
  accent: '#4F6BFF',
  toggleBg: '#FFF2CC',
  toggleIcon: '#E59A00',
};
const DARK: Palette = {
  name: 'Dark',
  bg: colors.bg,
  card: colors.surface,
  row: colors.surfaceRaised,
  text: colors.text,
  muted: colors.textMuted,
  border: colors.border,
  accent: colors.accent,
  toggleBg: '#262A40',
  toggleIcon: '#C7D2FE',
};

interface Prefs {
  alerts: boolean;
  autoplay: boolean;
}
interface SceneProps {
  p: Palette;
  prefs: Prefs;
  onPrefs: (next: Prefs) => void;
  onToggle: () => void;
  onCardLayout?: (e: LayoutChangeEvent) => void;
  title: string;
  profile: ThemeRevealProfile;
  hint: string | null;
}

function Scene({
  p,
  prefs,
  onPrefs,
  onToggle,
  onCardLayout,
  title,
  profile,
  hint,
}: SceneProps) {
  const dark = p.name === 'Dark';
  const toggleRow = (label: string, icon: IconName, key: keyof Prefs) => (
    <View style={[styles.row, { backgroundColor: p.row }]}>
      <Icon name={icon} size={20} color={p.muted} />
      <Text style={[styles.rowText, { color: p.text }]}>{label}</Text>
      <Switch
        value={prefs[key]}
        onValueChange={(v) => onPrefs({ ...prefs, [key]: v })}
        trackColor={{ false: dark ? '#3A3F4B' : '#D9DCE3', true: p.accent }}
        thumbColor="#fff"
        accessibilityLabel={label}
      />
    </View>
  );
  return (
    <View style={[styles.scene, { backgroundColor: p.bg }]}>
      <View
        style={[
          styles.card,
          { backgroundColor: p.card, borderColor: p.border },
        ]}
        onLayout={onCardLayout}
      >
        <Text style={[styles.title, { color: p.text }]}>{title}</Text>
        <Text
          style={[styles.caption, { color: p.muted }]}
        >{`${p.name} theme`}</Text>
        <Pressable
          onPress={onToggle}
          style={[styles.toggle, { backgroundColor: p.toggleBg }]}
          accessibilityRole="switch"
          accessibilityLabel="Dark theme"
          accessibilityState={{ checked: dark }}
        >
          <Icon
            name={dark ? 'dark-mode' : 'light-mode'}
            size={22}
            color={p.toggleIcon}
          />
        </Pressable>

        <View style={styles.profile}>
          <View style={[styles.avatar, { backgroundColor: p.accent }]}>
            <Text style={styles.avatarText}>{profile.initials}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={[styles.name, { color: p.text }]}>{profile.name}</Text>
            <Text style={[styles.caption, { color: p.muted }]}>
              {profile.subtitle}
            </Text>
          </View>
        </View>
        {toggleRow('Notifications', 'notifications-none', 'alerts')}
        {toggleRow('Autoplay videos', 'play-circle-outline', 'autoplay')}
        <View style={[styles.row, { backgroundColor: p.row }]}>
          <Icon name="format-size" size={20} color={p.muted} />
          <Text style={[styles.rowText, { color: p.text }]}>Text size</Text>
          <Text style={[styles.caption, { color: p.muted }]}>Medium</Text>
          <Icon name="chevron-right" size={20} color={p.muted} />
        </View>
      </View>
      {hint ? (
        <Text style={[styles.caption, styles.hint, { color: p.muted }]}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export interface ThemeRevealProps {
  /** Start on the dark theme. */
  initialDark?: boolean;
  /** Called with the new value each time the theme flips. */
  onChange?: (dark: boolean) => void;
  /** Title of the settings card. */
  title?: string;
  /** Sample profile on the card. */
  profile?: ThemeRevealProfile;
  /** Colour overrides for the light scene. */
  lightPalette?: Partial<ThemeRevealPalette>;
  /** Colour overrides for the dark scene. */
  darkPalette?: Partial<ThemeRevealPalette>;
  /** Instruction line under the card. null hides it. */
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

/** A settings card whose theme toggle reveals the other theme in a growing circle. */
export function ThemeReveal({
  initialDark = false,
  onChange,
  title = 'Appearance',
  profile = PROFILE,
  lightPalette,
  darkPalette,
  hint = 'Tap the sun or moon to switch themes.',
  haptics,
  style,
}: ThemeRevealProps) {
  const haptic = useHaptic(haptics);
  const light: Palette = { ...LIGHT, ...lightPalette, name: 'Light' };
  const darkP: Palette = { ...DARK, ...darkPalette, name: 'Dark' };
  const [dark, setDark] = useState(initialDark);
  const [prefs, setPrefs] = useState<Prefs>({ alerts: true, autoplay: false });
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [card, setCard] = useState({ x: 0, y: 0, w: 0 });
  const r = useSharedValue(0);

  // The toggle sits at a fixed spot in the card's top-right corner, so its centre follows from the card frame.
  const cx = card.x + card.w - space.lg - TOGGLE / 2;
  const cy = card.y + space.lg + TOGGLE / 2;
  const maxR = Math.hypot(Math.max(cx, box.w - cx), Math.max(cy, box.h - cy));

  // Keep the dark layer covering everything if the area resizes (rotation, split view).
  // Runs on size changes only: reacting to `dark` too would skip the reveal animation.
  useEffect(() => {
    if (dark) {
      r.value = maxR;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxR]);

  const toggle = () => {
    const next = !dark;
    setDark(next);
    haptic.medium();
    onChange?.(next);
    r.value = withTiming(next ? maxR : 0, {
      duration: 650,
      easing: Easing.bezier(0.65, 0, 0.35, 1),
    });
  };

  const clip = useAnimatedStyle(() => ({
    left: cx - r.value,
    top: cy - r.value,
    width: r.value * 2,
    height: r.value * 2,
    borderRadius: r.value,
  }));
  const inner = useAnimatedStyle(() => ({
    left: r.value - cx,
    top: r.value - cy,
  }));

  return (
    <View
      style={[styles.root, style]}
      onLayout={(e) =>
        setBox({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }
    >
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents={dark ? 'none' : 'auto'}
      >
        <Scene
          p={light}
          title={title}
          profile={profile}
          hint={hint}
          prefs={prefs}
          onPrefs={setPrefs}
          onToggle={toggle}
          onCardLayout={(e) => {
            const { x, y, width } = e.nativeEvent.layout;
            setCard({ x, y, w: width });
          }}
        />
      </View>
      <Animated.View
        style={[styles.clip, clip]}
        pointerEvents={dark ? 'auto' : 'none'}
      >
        <Animated.View
          style={[styles.inner, { width: box.w, height: box.h }, inner]}
        >
          <Scene
            p={darkP}
            title={title}
            profile={profile}
            hint={hint}
            prefs={prefs}
            onPrefs={setPrefs}
            onToggle={toggle}
          />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  scene: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: space.xl,
    gap: space.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    padding: space.lg,
    gap: space.sm,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  caption: { fontSize: 13 },
  hint: { textAlign: 'center' },
  toggle: {
    position: 'absolute',
    top: space.lg,
    right: space.lg,
    width: TOGGLE,
    height: TOGGLE,
    borderRadius: TOGGLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    marginVertical: space.md,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  flex: { flex: 1 },
  name: { fontSize: 16, fontWeight: '700' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
  },
  rowText: { flex: 1, fontSize: 15 },
  clip: { position: 'absolute', overflow: 'hidden' },
  inner: { position: 'absolute' },
});
