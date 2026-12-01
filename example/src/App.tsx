import { useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { MaterialIcons } from '@expo/vector-icons';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn, SlideInRight } from 'react-native-reanimated';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  InteractionLabProvider,
  colors,
  radius,
  space,
  type,
  type HapticEvent,
  type RenderIcon,
} from '@asaddevworld/interaction-lab';
import { LABS, labsByGroup } from './lab';
import type { Lab } from './lab/types';

/** The package plays no haptics itself; the example maps its events to expo-haptics. */
function playHaptic(event: HapticEvent) {
  const done = () => undefined;
  switch (event) {
    case 'light':
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(done);
      break;
    case 'medium':
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(done);
      break;
    case 'select':
      Haptics.selectionAsync().catch(done);
      break;
    case 'success':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        done
      );
      break;
    case 'error':
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        done
      );
      break;
  }
}

/** The components ask for Material Icons glyph names. */
const renderIcon: RenderIcon = ({ name, size, color }) => (
  <MaterialIcons
    name={name as keyof typeof MaterialIcons.glyphMap}
    size={size}
    color={color}
  />
);

function Home({ onOpen }: { onOpen: (lab: Lab) => void }) {
  const insets = useSafeAreaInsets();
  const groups = useMemo(labsByGroup, []);
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + space.lg,
        paddingBottom: insets.bottom + space.xxl,
      }}
    >
      <View style={styles.hero}>
        <Text style={type.title}>Interaction Lab</Text>
        <Text
          style={styles.heroSub}
        >{`${LABS.length} small interactions for React Native, each written from scratch with Reanimated, Gesture Handler and Skia.`}</Text>
      </View>
      {groups.map(({ group, labs }) => (
        <View key={group} style={styles.group}>
          <Text style={styles.groupTitle}>{group}</Text>
          <View style={styles.card}>
            {labs.map((lab, i) => (
              <Pressable
                key={lab.id}
                onPress={() => onOpen(lab)}
                style={({ pressed }) => [
                  styles.row,
                  i > 0 && styles.rowDivider,
                  pressed && styles.rowPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={lab.title}
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{lab.title}</Text>
                  <Text style={styles.rowBlurb} numberOfLines={1}>
                    {lab.blurb}
                  </Text>
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={22}
                  color={colors.textFaint}
                />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function LabScreen({ lab, onBack }: { lab: Lab; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { Component } = lab;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);
  return (
    <Animated.View
      entering={SlideInRight.duration(260)}
      style={[styles.root, { paddingBottom: insets.bottom }]}
    >
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Pressable
          onPress={onBack}
          hitSlop={12}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back to the list"
        >
          <MaterialIcons
            name="arrow-back-ios-new"
            size={20}
            color={colors.text}
          />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {lab.title}
          </Text>
          <Text style={styles.headerBlurb} numberOfLines={2}>
            {lab.blurb}
          </Text>
        </View>
      </View>
      <Animated.View entering={FadeIn.delay(120)} style={styles.labArea}>
        <Component />
      </Animated.View>
    </Animated.View>
  );
}

/** "<anything>/--/lab/<id>" or "<anything>/lab/<id>" opens that lab directly (handy for links in the README). */
function labFromUrl(url: string | null | undefined): Lab | null {
  const id = url?.match(/\/lab\/([a-z0-9-]+)/)?.[1];
  return id ? (LABS.find((l) => l.id === id) ?? null) : null;
}

export default function App() {
  const [open, setOpen] = useState<Lab | null>(null);

  useEffect(() => {
    Linking.getInitialURL()
      .then((url) => {
        const lab = labFromUrl(url);
        if (lab) {
          setOpen(lab);
        }
      })
      .catch(() => undefined);
    const sub = Linking.addEventListener('url', ({ url }) => {
      const lab = labFromUrl(url);
      if (lab) {
        setOpen(lab);
      }
    });
    return () => sub.remove();
  }, []);
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <InteractionLabProvider renderIcon={renderIcon} haptics={playHaptic}>
          <StatusBar style="light" />
          {open ? (
            <LabScreen key={open.id} lab={open} onBack={() => setOpen(null)} />
          ) : (
            <Home onOpen={setOpen} />
          )}
        </InteractionLabProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: space.xl, marginBottom: space.lg, gap: space.sm },
  heroSub: { ...type.caption, lineHeight: 19 },
  group: { marginTop: space.lg, paddingHorizontal: space.lg },
  groupTitle: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginLeft: space.sm,
    marginBottom: space.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    gap: space.md,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowPressed: { backgroundColor: colors.surfaceRaised },
  rowText: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  rowBlurb: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
    gap: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1 },
  headerTitle: { ...type.heading },
  headerBlurb: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  labArea: { flex: 1 },
});
