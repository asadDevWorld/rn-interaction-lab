import { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Hint, Icon, useHaptic, type HapticsHandler } from '../shared';
import { colors, radius, space, type } from '../theme';

export interface CardTier {
  label: string;
  color: string;
}

const TIERS: Record<string, CardTier> = {
  '3': { label: 'Travel', color: '#14B8A6' },
  '4': { label: 'Classic', color: '#3B6CFF' },
  '5': { label: 'Prime', color: '#F97316' },
  '6': { label: 'Store', color: '#A855F7' },
};
const NEUTRAL: CardTier = { label: 'Card', color: '#4B5160' };

export interface CardDetails {
  /** Digits only, up to 16. */
  number: string;
  name: string;
  /** "MM/YY" as typed so far. */
  expiry: string;
}

export interface CardNumberProps {
  /** Card tier keyed by the first digit of the number. */
  tiers?: Record<string, CardTier>;
  /** Tier shown before a known first digit is typed. */
  defaultTier?: CardTier;
  /** Called on every edit of any field. */
  onChange?: (card: CardDetails) => void;
  /** Called once the 16th digit is typed. */
  onComplete?: (card: CardDetails) => void;
  hint?: string | null;
  haptics?: HapticsHandler;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HINT = 'Start with 3, 4, 5 or 6 to change the card tier colour.';

export function formatExpiry(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2
    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
    : digits;
}

/** A digit that drops onto the card with a short flip the moment it mounts. */
function TypedDigit({ char, size }: { char: string; size: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withSpring(1, { damping: 12, stiffness: 220 });
  }, [progress]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 1.6),
    // A flat flip (scaleY) rather than rotateX: 3D-transformed layers intersect the card's gradient
    // layers on iOS and cut holes through the card.
    transform: [
      { translateY: (1 - progress.value) * -10 },
      { scaleY: progress.value },
      { scale: 0.6 + 0.4 * progress.value },
    ],
  }));
  return (
    <Animated.Text style={[styles.cardDigit, { fontSize: size }, style]}>
      {char}
    </Animated.Text>
  );
}

function DigitSlot({ char, size }: { char: string | undefined; size: number }) {
  return (
    <View style={[styles.slot, { width: size * 0.66, height: size * 1.3 }]}>
      {char ? (
        <TypedDigit key={char} char={char} size={size} />
      ) : (
        <View style={styles.dot} />
      )}
    </View>
  );
}

function Field(props: {
  label: string;
  value: string;
  placeholder: string;
  onChangeText: (text: string) => void;
  keyboardType?: 'number-pad' | 'default';
  maxLength: number;
  autoCapitalize?: 'characters' | 'words';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{props.label}</Text>
      <TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={colors.textFaint}
        keyboardType={props.keyboardType ?? 'default'}
        maxLength={props.maxLength}
        autoCapitalize={props.autoCapitalize ?? 'none'}
        autoCorrect={false}
        accessibilityLabel={props.label}
        style={styles.input}
      />
    </View>
  );
}

export function CardNumber({
  tiers = TIERS,
  defaultTier = NEUTRAL,
  onChange,
  onComplete,
  hint = DEFAULT_HINT,
  haptics,
  style,
}: CardNumberProps) {
  const haptic = useHaptic(haptics);
  const { width } = useWindowDimensions();
  const [digits, setDigits] = useState('');
  const [name, setName] = useState('');
  const [expiry, setExpiry] = useState('');
  const tier = tiers[digits.charAt(0)] ?? defaultTier;
  const tint = useSharedValue<string>(defaultTier.color);

  const cardWidth = Math.min(width - space.xl * 2, 380);
  const digitSize = Math.floor(cardWidth / 17);

  useEffect(() => {
    tint.value = withTiming(tier.color, { duration: 380 });
  }, [tier.color, tint]);

  const tintStyle = useAnimatedStyle(() => ({ backgroundColor: tint.value }));

  const onNumber = (text: string) => {
    const next = text.replace(/\D/g, '').slice(0, 16);
    if (next.length > digits.length) {
      if (next.length === 16) {
        haptic.success();
        onComplete?.({ number: next, name, expiry });
      } else {
        haptic.select();
      }
    }
    setDigits(next);
    onChange?.({ number: next, name, expiry });
  };

  const onName = (text: string) => {
    setName(text);
    onChange?.({ number: digits, name: text, expiry });
  };

  const onExpiry = (text: string) => {
    const next = formatExpiry(text);
    setExpiry(next);
    onChange?.({ number: digits, name, expiry: next });
  };

  const grouped = digits.replace(/(\d{4})(?=\d)/g, '$1 ');

  return (
    <ScrollView
      style={style}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View
        style={[styles.card, { width: cardWidth, height: cardWidth / 1.586 }]}
        accessible
        accessibilityLabel="Card preview"
      >
        <LinearGradient
          colors={['#2A2F3B', '#111318']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.tint, tintStyle]}
        />
        <View
          style={[
            styles.glow,
            {
              width: cardWidth * 0.9,
              height: cardWidth * 0.9,
              right: -cardWidth * 0.35,
            },
          ]}
        />
        <View style={styles.cardTop}>
          <View style={styles.chip} />
          <Icon name="contactless" size={22} color="rgba(255,255,255,0.8)" />
          <View style={{ flex: 1 }} />
          <Animated.View style={[styles.tierPill, tintStyle]}>
            <Text style={styles.tierText}>{tier.label}</Text>
          </Animated.View>
        </View>
        <View style={styles.number}>
          {[0, 1, 2, 3].map((group) => (
            <View key={group} style={styles.group}>
              {[0, 1, 2, 3].map((i) => (
                <DigitSlot
                  key={i}
                  char={digits[group * 4 + i]}
                  size={digitSize}
                />
              ))}
            </View>
          ))}
        </View>
        <View style={styles.cardBottom}>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardCaption}>Card holder</Text>
            <Text style={styles.cardValue} numberOfLines={1}>
              {name.trim() ? name.toUpperCase() : 'YOUR NAME'}
            </Text>
          </View>
          <View>
            <Text style={styles.cardCaption}>Expires</Text>
            <Text style={styles.cardValue}>{expiry || 'MM/YY'}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.form, { width: cardWidth }]}>
        <Field
          label="Card number"
          value={grouped}
          placeholder="4242 4242 4242 4242"
          onChangeText={onNumber}
          keyboardType="number-pad"
          maxLength={19}
        />
        <View style={styles.formRow}>
          <View style={{ flex: 2 }}>
            <Field
              label="Name on card"
              value={name}
              placeholder="Sam Rivera"
              onChangeText={onName}
              maxLength={22}
              autoCapitalize="words"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Expiry"
              value={expiry}
              placeholder="08/29"
              onChangeText={onExpiry}
              keyboardType="number-pad"
              maxLength={5}
            />
          </View>
        </View>
        <Hint>{hint}</Hint>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    padding: space.xl,
    gap: space.xl,
    paddingBottom: space.xxl * 2,
  },
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    padding: space.lg,
    justifyContent: 'space-between',
  },
  tint: { opacity: 0.32 },
  glow: {
    position: 'absolute',
    top: -60,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chip: { width: 38, height: 28, borderRadius: 6, backgroundColor: '#D6B56A' },
  tierPill: {
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  tierText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  number: { flexDirection: 'row', justifyContent: 'space-between' },
  group: { flexDirection: 'row' },
  slot: { alignItems: 'center', justifyContent: 'center' },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  cardDigit: {
    color: '#fff',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: space.lg },
  cardCaption: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  cardValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
  },
  form: { gap: space.md },
  formRow: { flexDirection: 'row', gap: space.md },
  field: { gap: space.xs },
  fieldLabel: { ...type.caption },
  input: {
    ...type.body,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontVariant: ['tabular-nums'],
  },
});
