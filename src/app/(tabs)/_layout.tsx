import { Tabs } from 'expo-router';
import { Text, View, type ColorValue } from 'react-native';
import { TopBar } from '../../ui/Chrome';
import { colors, fonts } from '../../ui/theme';

const icon = (glyph: string) =>
  function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return (
      <View style={{ width: 58, height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? colors.pale : 'transparent' }}>
        <Text style={{ fontSize: 22, color, lineHeight: 26 }}>{glyph}</Text>
      </View>
    );
  };

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        header: () => <TopBar />,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 10 },
        tabBarStyle: { backgroundColor: 'rgba(255,255,255,0.97)', borderTopColor: colors.line, height: 84, paddingTop: 8 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="(discover)" options={{ title: 'Discover', tabBarIcon: icon('⌕') }} />
      <Tabs.Screen name="lineup" options={{ title: 'My Lineup', tabBarIcon: icon('≋') }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: icon('○') }} />
    </Tabs>
  );
}
