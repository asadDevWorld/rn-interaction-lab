import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, space, type } from './theme';

/** Moments a component reports so the app can play a matching haptic (the package plays none itself). */
export type HapticEvent = 'light' | 'medium' | 'select' | 'success' | 'error';

/** Called by components at meaningful moments. Wire it to expo-haptics or any haptics library. */
export type HapticsHandler = (event: HapticEvent) => void;

/** A Material Icons glyph name, e.g. `"check"` or `"delete-outline"`. */
export type IconName = string;

export interface RenderIconProps {
  name: IconName;
  size: number;
  color: string;
}

/** Draws one icon. Components ask for Material Icons glyph names. */
export type RenderIcon = (props: RenderIconProps) => ReactNode;

interface LabContextValue {
  renderIcon?: RenderIcon;
  haptics?: HapticsHandler;
}

const LabContext = createContext<LabContextValue>({});

export interface InteractionLabProviderProps {
  /** Draws the icons the components use (Material Icons names). Without it, Material Icons from @expo/vector-icons are used. */
  renderIcon?: RenderIcon;
  /** Default haptics handler for every component below. A component's own `haptics` prop wins. */
  haptics?: HapticsHandler;
  children: ReactNode;
}

/**
 * Optional. Supplies an icon renderer and a default haptics handler to every interaction below it.
 */
export function InteractionLabProvider({
  renderIcon,
  haptics,
  children,
}: InteractionLabProviderProps) {
  const value = useMemo(() => ({ renderIcon, haptics }), [renderIcon, haptics]);
  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

/** Renders an icon through the provider's `renderIcon`, or with Material Icons from @expo/vector-icons when there is none. */
export function Icon({ name, size, color }: RenderIconProps) {
  const { renderIcon } = useContext(LabContext);
  if (renderIcon) {
    return <>{renderIcon({ name, size, color })}</>;
  }
  return (
    <MaterialIcons name={name as MaterialIconName} size={size} color={color} />
  );
}

export interface Haptic {
  light: () => void;
  medium: () => void;
  select: () => void;
  success: () => void;
  error: () => void;
}

/**
 * Stable haptic helpers that forward to `handler`, or to the provider's handler when it is not set.
 * The returned functions never change identity, so worklets can call them through runOnJS.
 */
export function useHaptic(handler?: HapticsHandler): Haptic {
  const fromContext = useContext(LabContext).haptics;
  const ref = useRef<HapticsHandler | undefined>(handler ?? fromContext);
  ref.current = handler ?? fromContext;
  return useMemo(() => {
    const fire = (event: HapticEvent) => () => {
      ref.current?.(event);
    };
    return {
      light: fire('light'),
      medium: fire('medium'),
      select: fire('select'),
      success: fire('success'),
      error: fire('error'),
    };
  }, []);
}

/** Centres its children in the lab area with standard padding. Most labs start with this. */
export function Stage({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.stage, style]}>{children}</View>;
}

/** Small grey instruction line, e.g. "Hold to delete". Renders nothing for null or an empty string. */
export function Hint({ children }: { children?: ReactNode }) {
  if (children === null || children === undefined || children === '') {
    return null;
  }
  return <Text style={styles.hint}>{children}</Text>;
}

/**
 * A stable function that always calls the latest `fn`. Gesture worklets keep the callbacks they were
 * built with, so anything they call through runOnJS should go through one of these.
 */
export function useLatest<A extends unknown[], R>(
  fn: (...args: A) => R
): (...args: A) => R {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args: A) => ref.current(...args), []);
}

export function clamp(v: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, v));
}

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
    gap: space.lg,
  },
  hint: { ...type.caption, color: colors.textMuted, textAlign: 'center' },
});
