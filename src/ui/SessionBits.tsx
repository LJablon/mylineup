import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { DSRT_ID, dsrtBase, dsrtCrowdFactor } from '../lib/dsrt';
import { dollars } from '../lib/format';
import type { Session } from '../lib/types';
import { Button, Legal } from './kit';
import { colors, fonts } from './theme';

export function CrowdFactor({ side }: { side: { capacity?: number; spots?: number; offered?: boolean } }) {
  const crowd = dsrtCrowdFactor(side);
  if (!crowd) return null;
  return (
    <View style={{ gap: 4, marginTop: 8 }} accessibilityLabel={`Crowd factor ${crowd.booked} of ${crowd.capacity} booked`}>
      <Text style={styles.crowdLabel}>Crowd factor</Text>
      <Text style={styles.crowdValue}>
        {crowd.booked}/{crowd.capacity} <Text style={styles.crowdBooked}>booked</Text>
      </Text>
      <View style={styles.meter}>
        <View style={[styles.meterFill, { width: `${(100 * crowd.booked) / crowd.capacity}%` }]} />
      </View>
    </View>
  );
}

/** The DSRT side the guest chose, with a way back to the left/right picker. */
export function SelectedSide({ session }: { session: Session }) {
  return (
    <View style={styles.side}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={styles.sideSmall}>Your selected side</Text>
          <Text style={styles.sideValue}>
            {session.direction} · {session.zone}
          </Text>
        </View>
        <Button variant="text" label="Change side" onPress={() => router.replace(`/direction/${encodeURIComponent(dsrtBase(session).id)}`)} />
      </View>
      <CrowdFactor side={session} />
    </View>
  );
}

export function SessionExtras({ session }: { session: Session }) {
  if (session.parkId === DSRT_ID) return <SelectedSide session={session} />;
  if (session.profileId?.startsWith('pssc-')) return <CrowdFactor side={session} />;
  return null;
}

export function DsrtPriceNote({ session }: { session: Session }) {
  if (session.parkId !== DSRT_ID) return null;
  return (
    <Legal style={{ marginTop: 10 }}>
      {session.pricePeriod === 'weekend-fallback' ? 'Weekend reference rate used for this weekday session. ' : ''}
      Reference pricing; confirm current rates, fees and taxes with DSRT.
      {session.residentPrice != null ? `\nCoachella Valley residents: ${dollars(session.residentPrice)} · Eligibility and terms confirmed by DSRT. This rate is not applied automatically.` : ''}
    </Legal>
  );
}

const styles = StyleSheet.create({
  crowdLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  crowdValue: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  crowdBooked: { fontFamily: fonts.regular, fontSize: 12 },
  meter: { height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' },
  meterFill: { height: 5, backgroundColor: colors.blue },
  side: { borderWidth: 1, borderColor: '#cfe5ef', backgroundColor: colors.pale, borderRadius: 14, padding: 12, marginTop: 12 },
  sideSmall: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  sideValue: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
});
