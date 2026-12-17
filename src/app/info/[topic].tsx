import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { surfStats } from '../../lib/lineup';
import { formatMoney } from '../../lib/rewards';
import { useStore } from '../../state/store';
import { Eyebrow, H2, H3, Legal, Notice, P } from '../../ui/kit';
import { colors, fonts } from '../../ui/theme';

const TITLES: Record<string, string> = {
  about: 'Welcome to MyLineup',
  privacy: 'Your data in MyLineup',
  rewards: 'MyLineup rewards',
  savings: 'Your savings',
};

export default function Info() {
  const { topic } = useLocalSearchParams<{ topic: string }>();
  const navigation = useNavigation();
  useLayoutEffect(() => navigation.setOptions({ title: TITLES[topic] ?? 'MyLineup' }), [navigation, topic]);
  return <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48, gap: 10 }}>{topic === 'privacy' ? <Privacy /> : topic === 'rewards' ? <Rewards /> : topic === 'savings' ? <Savings /> : <About />}</ScrollView>;
}

function About() {
  return (
    <>
      <Eyebrow>More waves. One lineup.</Eyebrow>
      <H2>A better way to find your next surf.</H2>
      <P>This pilot brings Palm Springs Surf Club, DSRT Surf and Revel Surf into one app.</P>
      <H3>What you can do now</H3>
      <P>
        Explore schedules, compare up to three wave settings side by side with operator videos, book Palm Springs Surf Club and Revel Surf sessions through FareHarbor with card payment, save favorite pools and sessions, and keep a personal surf log with your Flowstate or Surfeye clips.
      </P>
      <H3>What comes next</H3>
      <P>Approved connections to each pool’s booking system will supply live inventory and final pricing on every screen. Pilot participation is still being finalized.</P>
      <Notice>Schedules shown while browsing are samples. Provider videos may show a general overview rather than the exact setting; each one is labeled.</Notice>
    </>
  );
}

function Privacy() {
  return (
    <>
      <H2>Your surf story stays yours.</H2>
      <P>Your favorite pools and sessions, session history, notes and video links are stored on this device.</P>
      <P>Your current location is used only to measure approximate straight-line distances to pools. It is not saved.</P>
      <P>Operator videos load from their providers when you open a comparison or press play. Share links open the video provider in your browser.</P>
      <P>Card details are entered in Stripe’s secure payment sheet and never pass through MyLineup.</P>
      <Notice>For data deletion requests, contact the MyLineup pilot administrator. Removing the app deletes the data stored on this device.</Notice>
    </>
  );
}

function Rewards() {
  return (
    <>
      <Eyebrow>More surf. More back.</Eyebrow>
      <H2>Your next wave has perks.</H2>
      <View style={styles.example}>
        <Text style={styles.big}>50 points</Text>
        <Text style={styles.big}>=</Text>
        <Text style={styles.big}>$5.00</Text>
      </View>
      <P>Earn points on eligible MyLineup purchases. The amount earned varies by pool and offer.</P>
      <P>
        <Text style={styles.bold}>Earn: </Text>Points become available once your booking and MyLineup’s earnings are confirmed.
      </P>
      <P>
        <Text style={styles.bold}>Use: </Text>Turn on “Use reward points” at checkout to apply your available points, up to the session total. There’s no minimum balance and points don’t expire.
      </P>
      <P>
        <Text style={styles.bold}>Keep track: </Text>Find your balance in Account. Refunds and cancellations may adjust your points.
      </P>
      <Notice>Rewards are a pilot preview. Earning is not connected yet.</Notice>
    </>
  );
}

function Savings() {
  const { state } = useStore();
  const stats = surfStats(state.records);
  return (
    <>
      <Eyebrow>More waves for your money</Eyebrow>
      <H2>Your savings, together.</H2>
      <View style={styles.breakdown}>
        <Line label="Daily deals" value={formatMoney(stats.savings.dealsCents)} />
        <Line label="Rewards used" value={formatMoney(stats.savings.rewardsCents)} />
        <Line label="Other MyLineup offers" value={formatMoney(stats.savings.otherCents)} />
        <Line label="Total saved" value={formatMoney(stats.savingsCents)} total />
      </View>
      <P>Based on past bookings made through MyLineup. Each discount is counted once.</P>
      <Legal>Unused points, taxes and fees aren’t included. Cancelled or refunded purchases are excluded.</Legal>
    </>
  );
}

function Line({ label, value, total }: { label: string; value: string; total?: boolean }) {
  return (
    <View style={[styles.line, total && { borderBottomWidth: 0 }]}>
      <Text style={[styles.lineText, total && styles.bold]}>{label}</Text>
      <Text style={[styles.lineText, styles.bold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  example: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: colors.pale, borderRadius: 14, padding: 16 },
  big: { fontFamily: fonts.display, fontSize: 26, color: colors.ink },
  bold: { fontFamily: fonts.bold },
  breakdown: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  lineText: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink },
});
