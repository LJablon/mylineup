import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StoreProvider } from '../state/store';
import { colors, fonts } from '../ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const sheet = (title: string) => ({
  title,
  presentation: 'modal' as const,
  headerShown: true,
  headerTitleStyle: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.blue,
  contentStyle: { backgroundColor: colors.bg },
});

// Deep links straight into a sheet (wave, booking, compare…) still open over the tabs.
export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const [loaded, error] = useFonts({ BarlowCondensed_700Bold, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="wave/[id]" options={sheet('Know your wave')} />
        <Stack.Screen name="direction/[id]" options={sheet('Choose your direction')} />
        <Stack.Screen name="reserve/[id]" options={sheet('Book your session')} />
        <Stack.Screen name="compare" options={sheet('Compare your waves')} />
        <Stack.Screen name="log" options={sheet('Log a session')} />
        <Stack.Screen name="pool/[id]" options={sheet('Pool details')} />
        <Stack.Screen name="info/[topic]" options={sheet('MyLineup')} />
      </Stack>
    </StoreProvider>
  );
}
