import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  ZoomIn,
  ZoomOut,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon, useHaptic, useLatest, type HapticsHandler } from '../shared';
import { colors, radius, space, spring, type } from '../theme';

const COLS = 4;
const ROWS = 6;
const GAP = 6;
const HUES = [12, 28, 44, 160, 186, 204, 222, 248, 268, 290, 320, 340];

// Deterministic two-stop gradients so the grid looks like a camera roll of colourful shots.
const FALLBACK_TILE: [string, string] = [colors.surfaceRaised, colors.surface];

const TILES = Array.from({ length: COLS * ROWS }, (_, i) => {
  const hue = HUES[(i * 5) % HUES.length]!;
  const shift = 30 + ((i * 17) % 40);
  return [`hsl(${hue}, 75%, 62%)`, `hsl(${(hue + shift) % 360}, 65%, 38%)`] as [
    string,
    string,
  ];
});

function Tile({
  colorsPair,
  content,
  size,
  selected,
  selecting,
  onPress,
}: {
  colorsPair: [string, string];
  content: ReactNode;
  size: number;
  selected: boolean;
  selecting: boolean;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withSpring(selected ? 0.84 : 1, spring);
  }, [selected, scale]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPress={onPress}
      disabled={!selecting}
      accessibilityRole="checkbox"
      accessibilityLabel="Photo"
      accessibilityState={{ checked: selected }}
      style={{ width: size, height: size }}
    >
      <Animated.View style={[styles.tile, style]}>
        {content ?? (
          <LinearGradient
            colors={colorsPair}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}
      </Animated.View>
      {selected ? (
        <Animated.View
          entering={ZoomIn.springify()}
          exiting={ZoomOut.duration(120)}
          style={styles.badge}
        >
          <Icon name="check-circle" size={22} color={colors.accent} />
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

export interface SelectGridProps {
  /** Number of tiles. Defaults to `tiles.length`. */
  count?: number;
  /** Two-colour gradients drawn in tiles that `renderTile` does not fill. */
  tiles?: [string, string][];
  /** Tiles per row. Rows follow from the tile count. */
  columns?: number;
  /** Draws a tile's content (for example a React Native Image filling the tile). Return null to keep the gradient. */
  renderTile?: (index: number, size: number) => ReactNode;
  /** Heading shown while nothing is being selected. */
  title?: string;
  /** Small line next to the heading. */
  idleHint?: string;
  /** Called with the selected tile indexes, in ascending order, after every change. */
  onSelectionChange?: (indexes: number[]) => void;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

export function SelectGrid({
  tiles = TILES,
  count = tiles.length,
  columns = COLS,
  renderTile,
  title = 'Recent photos',
  idleHint = 'Long press, then drag',
  onSelectionChange,
  haptics,
  style,
}: SelectGridProps) {
  const haptic = useHaptic(haptics);
  const rows = Math.max(1, Math.ceil(count / columns));
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [selecting, setSelecting] = useState(false);
  const commit = (next: Set<number>) => {
    setSelected(next);
    onSelectionChange?.([...next].sort((a, b) => a - b));
  };
  const cell = useSharedValue(0);
  const lastIndex = useSharedValue(-1);
  const drag = useRef<{
    anchor: number;
    adding: boolean;
    base: Set<number>;
  } | null>(null);

  const size = Math.max(
    0,
    Math.floor(
      Math.min(
        (area.w - GAP * (columns - 1)) / columns,
        (area.h - GAP * (rows - 1)) / rows
      )
    )
  );
  useEffect(() => {
    cell.value = size + GAP;
  }, [size, cell]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setArea({ w: width, h: height });
  };

  const startRange = useLatest((index: number) => {
    haptic.medium();
    setSelecting(true);
    const adding = !selected.has(index);
    drag.current = { anchor: index, adding, base: new Set(selected) };
    extendRange(index);
  });
  const extendRange = useLatest((index: number) => {
    const d = drag.current;
    if (!d) {
      return;
    }
    const next = new Set(d.base);
    const from = Math.min(d.anchor, index);
    const to = Math.max(d.anchor, index);
    for (let i = from; i <= to; i += 1) {
      if (d.adding) {
        next.add(i);
      } else {
        next.delete(i);
      }
    }
    haptic.select();
    commit(next);
  });
  const endRange = useLatest(() => {
    drag.current = null;
  });

  const indexAt = (x: number, y: number) => {
    'worklet';
    if (cell.value <= 0) {
      return -1;
    }
    const col = Math.min(columns - 1, Math.max(0, Math.floor(x / cell.value)));
    const row = Math.min(rows - 1, Math.max(0, Math.floor(y / cell.value)));
    return Math.min(count - 1, row * columns + col);
  };

  const pan = usePanGesture({
    activateAfterLongPress: 320,
    onActivate: (e) => {
      'worklet';
      const i = indexAt(e.x, e.y);
      lastIndex.value = i;
      if (i >= 0) {
        runOnJS(startRange)(i);
      }
    },
    onUpdate: (e) => {
      'worklet';
      const i = indexAt(e.x, e.y);
      if (i >= 0 && i !== lastIndex.value) {
        lastIndex.value = i;
        runOnJS(extendRange)(i);
      }
    },
    onFinalize: () => {
      'worklet';
      lastIndex.value = -1;
      runOnJS(endRange)();
    },
  });

  const toggle = (index: number) => {
    haptic.select();
    const next = new Set(selected);
    if (next.has(index)) {
      next.delete(index);
    } else {
      next.add(index);
    }
    commit(next);
  };
  const clear = () => {
    haptic.light();
    commit(new Set());
    setSelecting(false);
  };

  const gridW = size * columns + GAP * (columns - 1);

  return (
    <View style={[styles.root, style]}>
      <View style={styles.bar}>
        {selecting ? (
          <Animated.View
            key="sel"
            entering={FadeIn}
            exiting={FadeOut}
            style={styles.barRow}
          >
            <Text style={styles.barTitle}>{`${selected.size} selected`}</Text>
            <Pressable
              onPress={clear}
              accessibilityRole="button"
              accessibilityLabel="Clear selection"
              style={styles.clear}
              hitSlop={8}
            >
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          </Animated.View>
        ) : (
          <Animated.View
            key="idle"
            entering={FadeIn}
            exiting={FadeOut}
            style={styles.barRow}
          >
            <Text style={styles.barTitle}>{title}</Text>
            <Text style={styles.barHint}>{idleHint}</Text>
          </Animated.View>
        )}
      </View>
      <View style={styles.area} onLayout={onLayout}>
        <GestureDetector gesture={pan}>
          <View collapsable={false} style={[styles.grid, { width: gridW }]}>
            {Array.from({ length: count }, (_, i) => (
              <Tile
                key={i}
                colorsPair={
                  tiles[i % Math.max(1, tiles.length)] ?? FALLBACK_TILE
                }
                content={renderTile?.(i, size)}
                size={size}
                selected={selected.has(i)}
                selecting={selecting}
                onPress={() => toggle(i)}
              />
            ))}
          </View>
        </GestureDetector>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: space.lg, paddingBottom: space.xl },
  bar: { height: 56, justifyContent: 'center' },
  barRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  barTitle: { ...type.heading },
  barHint: { ...type.caption },
  clear: {
    backgroundColor: colors.accentSoft,
    paddingVertical: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  clearText: { color: colors.accent, fontWeight: '700' },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { flex: 1, borderRadius: radius.sm, overflow: 'hidden' },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
