import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { TopBar } from '../../ui/Chrome';
import { colors, fonts } from '../../ui/theme';

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Text style={{ fontSize: 22, color, lineHeight: 26 }}>{glyph}</Text>;
  };

function PersonIcon({ color }: { color: ColorValue }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color as string} strokeWidth={1.8} strokeLinecap="round">
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4.5 20.5c0-4 3.4-6.5 7.5-6.5s7.5 2.5 7.5 6.5" />
    </Svg>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        header: () => <TopBar />,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarActiveBackgroundColor: colors.pale,
        tabBarItemStyle: { borderRadius: 12, overflow: 'hidden', marginHorizontal: 14, marginTop: 6, marginBottom: 4 },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 10 },
        tabBarStyle: { backgroundColor: 'rgba(255,255,255,0.97)', borderTopColor: colors.line, height: insets.bottom + 62 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="(discover)" options={{ title: 'Discover', tabBarIcon: icon('⌕') }} />
      <Tabs.Screen name="lineup" options={{ title: 'My Lineup', tabBarIcon: icon('≋') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: PersonIcon }} />
    </Tabs>
  );
}
