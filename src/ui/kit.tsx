// Shared building blocks styled after the web pilot.
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, fonts, radius } from './theme';

export const POOL_IMAGES: Record<string, { photo: number; logo: number }> = {
  'palm-springs-surf-club': { photo: require('../../assets/pools/pssc-pool.webp'), logo: require('../../assets/pools/pssc-logo.webp') },
  'dsrt-surf': { photo: require('../../assets/pools/dsrt.jpg'), logo: require('../../assets/pools/dsrt-logo.png') },
  'revel-surf': { photo: require('../../assets/pools/revel-pool.jpg'), logo: require('../../assets/pools/revel-logo.png') },
};

// White-on-transparent logos need a dark tile, as in the web app's media.logoBackground.
const LOGO_BACKGROUND: Record<string, string> = { 'palm-springs-surf-club': '#073c58' };

/** A short message to the guest. Alert.alert is a no-op on react-native-web, so use the browser's alert there. */
export const notify = (message: string) => (Platform.OS === 'web' ? globalThis.alert?.(message) : Alert.alert(message));

export const openLink = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});

/** Larger system text eats a row just like a narrower phone does, so judge the two together. */
export function useCompact() {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale < 360;
}

type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number };

export const H1 = ({ children, style }: TextProps) => <Text style={[s.h1, style]}>{children}</Text>;
export const H2 = ({ children, style }: TextProps) => <Text style={[s.h2, style]}>{children}</Text>;
export const H3 = ({ children, style, numberOfLines }: TextProps) => (
  <Text style={[s.h3, style]} numberOfLines={numberOfLines}>
    {children}
  </Text>
);
export const P = ({ children, style, numberOfLines }: TextProps) => (
  <Text style={[s.p, style]} numberOfLines={numberOfLines}>
    {children}
  </Text>
);
export const Muted = ({ children, style }: TextProps) => <Text style={[s.p, s.muted, style]}>{children}</Text>;
export const Eyebrow = ({ children, style }: TextProps) => <Text style={[s.eyebrow, style]}>{children}</Text>;
export const Legal = ({ children, style }: TextProps) => <Text style={[s.legal, style]}>{children}</Text>;
export const Notice = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[s.notice, style]}>
    <Text style={s.noticeText}>{children}</Text>
  </View>
);
export const ErrorText = ({ children }: { children: ReactNode }) =>
  children ? (
    <Text accessibilityRole="alert" style={s.error}>
      {children}
    </Text>
  ) : null;

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'text';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, style, accessibilityLabel, testID }: ButtonProps) {
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        variant === 'primary' ? s.primary : variant === 'secondary' ? s.secondary : s.textButton,
        off && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? colors.white : colors.blue} />
      ) : (
        <Text style={variant === 'primary' ? s.primaryText : variant === 'secondary' ? s.secondaryText : s.textButtonText}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export const LinkButton = ({ label, url }: { label: string; url: string }) => (
  <Button variant="text" label={label} onPress={() => openLink(url)} />
);

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function PoolLogo({ parkId, size = 43 }: { parkId: string; size?: number }) {
  const img = POOL_IMAGES[parkId];
  if (!img) return null;
  return (
    <Image
      source={img.logo}
      contentFit="contain"
      accessibilityLabel="Pool logo"
      style={{ width: size, height: size, borderRadius: 10, borderWidth: 1, borderColor: colors.line, backgroundColor: LOGO_BACKGROUND[parkId] ?? colors.white, padding: 4 }}
    />
  );
}

export function Heart({ saved, onPress, label, style }: { saved: boolean; onPress: () => void; label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${saved ? 'Unsave' : 'Save'} ${label}`}
      accessibilityState={{ selected: saved }}
      onPress={onPress}
      hitSlop={6}
      style={[s.heart, style]}
    >
      <Text style={[s.heartText, saved && { color: '#e0475b' }]}>{saved ? '♥' : '♡'}</Text>
    </Pressable>
  );
}

export function Checkbox({ checked, label, onPress, accessibilityLabel }: { checked: boolean; label: string; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={6}
      style={s.checkRow}
    >
      <View style={[s.checkBox, checked && s.checkBoxOn]}>{checked ? <Text style={s.checkMark}>✓</Text> : null}</View>
      <Text style={s.checkLabel}>{label}</Text>
    </Pressable>
  );
}

export interface Option<T extends string | number> {
  value: T;
  label: string;
}

/** A select field that opens a bottom sheet of options, standing in for the web <select>. */
export function Select<T extends string | number>({
  label,
  value,
  options,
  onChange,
  compact,
  style,
}: {
  label?: string;
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? String(value);
  return (
    <View style={[{ gap: 6 }, style]}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'Choose'}: ${current}`}
        onPress={() => setOpen(true)}
        style={[s.input, s.selectBox, compact && { minHeight: 42, paddingHorizontal: 10 }]}
      >
        <Text style={[s.inputText, compact && { fontSize: 12 }]} numberOfLines={1}>
          {current}
        </Text>
        <Text style={s.chevron}>⌄</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close options">
          <View style={s.optionSheet}>
            {label ? <Text style={[s.label, { marginBottom: 6 }]}>{label}</Text> : null}
            <ScrollView>
              {options.map((o) => (
                <Pressable
                  key={String(o.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: o.value === value }}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  style={s.option}
                >
                  <Text style={[s.optionText, o.value === value && { color: colors.blue, fontFamily: fonts.bold }]}>{o.label}</Text>
                  {o.value === value ? <Text style={{ color: colors.blue }}>✓</Text> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export function Empty({ title, body, action, symbol }: { title: string; body: string; action?: ReactNode; symbol?: boolean }) {
  return (
    <Card style={{ alignItems: 'center', padding: 24, gap: 10 }}>
      {symbol ? <Text style={{ fontSize: 26, color: colors.blue }}>≋</Text> : null}
      <H2 style={{ textAlign: 'center', marginBottom: 0 }}>{title}</H2>
      <P style={{ textAlign: 'center', color: colors.muted }}>{body}</P>
      {action}
    </Card>
  );
}

export const s = StyleSheet.create({
  h1: { fontFamily: fonts.display, fontSize: 44, lineHeight: 46, color: colors.ink, letterSpacing: -0.5, marginBottom: 10 },
  h2: { fontFamily: fonts.display, fontSize: 30, lineHeight: 32, color: colors.ink, letterSpacing: -0.5, marginBottom: 10 },
  h3: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22, color: colors.ink, marginBottom: 6 },
  p: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22, color: colors.ink },
  muted: { color: colors.muted },
  eyebrow: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 2, color: colors.blue, textTransform: 'uppercase', marginBottom: 8 },
  legal: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.muted },
  notice: { backgroundColor: colors.pale, borderRadius: radius.sm, padding: 12 },
  noticeText: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.muted },
  error: { fontFamily: fonts.medium, fontSize: 13, color: colors.danger, marginVertical: 4 },
  primary: { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.blue, paddingHorizontal: 17, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: colors.white, fontFamily: fonts.bold, fontSize: 15 },
  secondary: { minHeight: 48, borderRadius: radius.md, backgroundColor: colors.pale, borderWidth: 1, borderColor: '#cfe5ef', paddingHorizontal: 17, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.blue, fontFamily: fonts.bold, fontSize: 15 },
  textButton: { minHeight: 40, justifyContent: 'center', paddingVertical: 8 },
  textButtonText: { color: colors.blue, fontFamily: fonts.bold, fontSize: 13 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: 16 },
  heart: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(7,60,88,0.72)', alignItems: 'center', justifyContent: 'center' },
  heartText: { fontSize: 22, color: colors.white, lineHeight: 26 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 },
  checkBox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
  checkBoxOn: { backgroundColor: colors.blue, borderColor: colors.blue },
  checkMark: { color: colors.white, fontSize: 13, fontFamily: fonts.bold },
  checkLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  label: { fontFamily: fonts.bold, fontSize: 12, color: colors.ink },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.white, paddingHorizontal: 12, justifyContent: 'center' },
  inputText: { fontFamily: fonts.regular, fontSize: 15, color: colors.ink, flex: 1 },
  selectBox: { flexDirection: 'row', alignItems: 'center' },
  chevron: { color: colors.muted, fontSize: 16, marginLeft: 6, marginTop: -6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(21,56,76,0.4)', justifyContent: 'flex-end' },
  optionSheet: { backgroundColor: colors.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36, maxHeight: '70%' },
  option: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  optionText: { fontFamily: fonts.regular, fontSize: 16, color: colors.ink },
});
