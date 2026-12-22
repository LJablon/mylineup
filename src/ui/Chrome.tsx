// App chrome: the logo top bar, the floating compare tray and a scroll container.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '../state/store';
import { useCompact } from './kit';
import { colors, fonts } from './theme';

export function TopBar() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.topbar, { paddingTop: insets.top + 8 }]}>
      <Pressable accessibilityRole="link" accessibilityLabel="MyLineup home" onPress={() => router.navigate('/')}>
        <Image source={require('../../assets/logo.png')} style={styles.brand} contentFit="contain" />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/info/about')} style={styles.pill}>
        <Text style={styles.pillText}>Pilot preview ↗</Text>
      </Pressable>
    </View>
  );
}

export function CompareTray() {
  const { state, dispatch } = useStore();
  const compact = useCompact();
  if (!state.compare.length) return null;
  return (
    <View style={styles.tray} testID="compare-tray">
      <Text style={styles.trayText}>{state.compare.length} of 3{compact ? '' : ' to compare'}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginLeft: 'auto' }}>
        <Pressable accessibilityRole="button" onPress={() => dispatch({ type: 'clearCompare' })}>
          <Text style={styles.trayClear}>Clear</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/compare')} style={styles.trayButton}>
          <Text style={styles.trayButtonText}>Compare waves</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function Screen({ children, tray = true, scrollEnabled = true }: { children: ReactNode; tray?: boolean; scrollEnabled?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView scrollEnabled={scrollEnabled} contentContainerStyle={{ padding: 24, paddingBottom: 110 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {tray ? <CompareTray /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 10, backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.line },
  brand: { width: 150, height: 50 },
  pill: { backgroundColor: colors.pale, borderRadius: 30, paddingHorizontal: 12, paddingVertical: 9 },
  pillText: { color: colors.blue, fontFamily: fonts.bold, fontSize: 10 },
  tray: { position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: colors.deep, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, elevation: 6 },
  trayText: { color: colors.white, fontFamily: fonts.medium, fontSize: 13 },
  trayClear: { color: colors.white, fontFamily: fonts.bold, fontSize: 13 },
  trayButton: { backgroundColor: colors.white, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9 },
  trayButtonText: { color: colors.blue, fontFamily: fonts.bold, fontSize: 13 },
});
