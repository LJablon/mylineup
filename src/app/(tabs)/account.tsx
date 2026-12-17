import { router } from 'expo-router';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { surfStats } from '../../lib/lineup';
import { formatMoney, formatPoints } from '../../lib/rewards';
import { useStore } from '../../state/store';
import { Screen } from '../../ui/Chrome';
import { Button, Card, Eyebrow, H1, H2, H3, Legal, P } from '../../ui/kit';
import { colors, fonts } from '../../ui/theme';

export default function Account() {
  const { state } = useStore();
  const stats = surfStats(state.records);
  const name = state.contact.name || 'Surfer';
  return (
    <Screen tray={false}>
      <Eyebrow>Make it yours</Eyebrow>
      <H1>Your account</H1>
      <Card style={styles.profile}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <H3 style={{ fontSize: 20, marginBottom: 2 }}>{name}</H3>
          <Text style={styles.muted}>{state.contact.email || 'Saved on this device'}</Text>
        </View>
      </Card>

      <View style={styles.rewards}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.rewardsTitle}>MyLineup rewards</Text>
          <View style={styles.star}>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="none" stroke={colors.white} strokeWidth={1.6} strokeLinejoin="round" />
            </Svg>
          </View>
        </View>
        <Text style={styles.balance}>
          {formatPoints(state.rewardsCents / 10)} <Text style={styles.points}>points</Text>
        </Text>
        <Text style={styles.credit}>{formatMoney(state.rewardsCents)} in surf credit</Text>
        <View style={styles.rewardsFoot}>
          <Text style={styles.credit}>10 points = $1</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/info/rewards')}>
            <Text style={[styles.credit, { fontFamily: fonts.bold, textDecorationLine: 'underline' }]}>How it works</Text>
          </Pressable>
        </View>
      </View>
      <Legal style={{ marginTop: 8 }}>Rewards are not live in this pilot. Eligible purchases will earn points when booking and earnings are confirmed.</Legal>

      <Eyebrow style={{ marginTop: 26 }}>Your time in the water</Eyebrow>
      <H2>Your surf stats</H2>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Stat icon="◷" value={new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(stats.surfMinutes / 60)} title="Hours surfed" body="Time in past sessions" />
        <Stat icon="⌖" value={String(stats.poolsSurfed)} title="Pools surfed" body="Each pool counts once" />
      </View>
      <Card style={{ marginTop: 12, gap: 6 }}>
        <Text style={styles.statIcon}>▭</Text>
        <H3 style={{ marginBottom: 0 }}>Total savings</H3>
        <Text style={styles.statNumber}>{formatMoney(stats.savingsCents)}</Text>
        <P style={{ color: colors.muted, fontSize: 12 }}>Deals, rewards used & MyLineup offers</P>
        <Button variant="secondary" label="View breakdown" onPress={() => router.push('/info/savings')} />
      </Card>
      <Legal style={{ marginTop: 10 }}>Based on past bookings and your surf logs. A group booking counts as one surf for your account.</Legal>
      {stats.missingDuration ? (
        <Text style={[styles.muted, { color: colors.deal, marginTop: 6 }]}>
          Add a duration to {stats.missingDuration} past {stats.missingDuration === 1 ? 'surf' : 'surfs'} to complete your hours.
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center', marginTop: 12 }}>
        <Button variant="secondary" label="View My Lineup" onPress={() => router.navigate('/lineup')} />
        <Button variant="text" label="Add a past surf" onPress={() => router.push('/log')} />
      </View>

      <Card style={{ marginTop: 24, paddingVertical: 4 }}>
        <AccountLink label="Share MyLineup" glyph="↗" onPress={() => Share.share({ message: 'Find your next wave with MyLineup.' }).catch(() => {})} />
        <AccountLink label="About this pilot" glyph="→" onPress={() => router.push('/info/about')} />
        <AccountLink label="Your account & session data" glyph="→" onPress={() => router.push('/info/privacy')} last />
      </Card>
      <Legal style={{ marginTop: 14 }}>MyLineup · Mobile pilot{'\n'}California + Arizona. More waves ahead.</Legal>
    </Screen>
  );
}

function Stat({ icon, value, title, body }: { icon: string; value: string; title: string; body: string }) {
  return (
    <Card style={{ flex: 1, gap: 4 }}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={styles.statNumber}>{value}</Text>
      <H3 style={{ marginBottom: 0, fontSize: 14 }}>{title}</H3>
      <Text style={styles.muted}>{body}</Text>
    </Card>
  );
}

function AccountLink({ label, glyph, onPress, last }: { label: string; glyph: string; onPress: () => void; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.link, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.linkText}>{label}</Text>
      <Text style={styles.linkText}>{glyph}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bold, fontSize: 22, color: colors.blue },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  rewards: { marginTop: 20, borderRadius: 20, padding: 22, backgroundColor: '#1f4e75' },
  rewardsTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.white },
  star: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)', width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  balance: { fontFamily: fonts.bold, fontSize: 48, color: colors.white, marginTop: 10 },
  points: { fontSize: 16, fontFamily: fonts.regular },
  credit: { fontFamily: fonts.regular, fontSize: 15, color: colors.white },
  rewardsFoot: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.25)', paddingTop: 12, marginTop: 14 },
  statIcon: { fontSize: 18, color: colors.blue },
  statNumber: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
  link: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  linkText: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink },
});
