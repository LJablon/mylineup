import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { comparisonMedia, findSession, profileFor, waveName } from '../../lib/catalog';
import { dsrtBase, dsrtVideoPresentation, needsDsrtDirection, selectDsrtDirection } from '../../lib/dsrt';
import { formatDate, time } from '../../lib/format';
import { Button, Empty, ErrorText, Eyebrow, H2, H3, Legal, LinkButton, Notice, P, PoolLogo } from '../../ui/kit';
import { PriceText } from '../../ui/PoolCard';
import { CrowdFactor, DsrtPriceNote } from '../../ui/SessionBits';
import { colors, fonts } from '../../ui/theme';
import { WaveVideo } from '../../ui/WaveVideo';

export default function ChooseDirection() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);
  const found = findSession(String(id));
  const session = found ? dsrtBase(found) : undefined;
  if (!session || !needsDsrtDirection(session))
    return (
      <View style={{ padding: 24 }}>
        <Empty title="This session has passed." body="Choose another DSRT session from Discover." action={<Button label="Back" onPress={() => router.back()} />} />
      </View>
    );
  const profile = profileFor(session);
  const media = comparisonMedia(profile, session.parkId, true);

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 14 }}>
        <PoolLogo parkId={session.parkId} />
        <View>
          <Text style={styles.pool}>DSRT Surf</Text>
          <Text style={styles.muted}>
            {formatDate(session.date)} · {time(session.hour)} · Pacific
          </Text>
        </View>
      </View>
      <Eyebrow>{session.zone} session</Eyebrow>
      <H2 style={{ fontSize: 34, lineHeight: 36 }}>{waveName(session)}</H2>
      <Text style={styles.question}>Which side would you like to surf?</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {session.directionOptions!.map((d) => {
          const disabled = !d.offered || !d.spots;
          return (
            <Pressable
              key={d.id}
              accessibilityRole="button"
              accessibilityLabel={`${d.direction}: ${d.offered ? `${d.spots} spots available` : 'not offered'}`}
              accessibilityState={{ disabled }}
              disabled={disabled}
              onPress={() => {
                try {
                  const picked = selectDsrtDirection(session, d.direction);
                  router.replace(`/wave/${encodeURIComponent(picked.id)}`);
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
              style={[styles.side, disabled && { opacity: 0.5 }]}
            >
              <Text style={styles.sideIcon}>{d.direction === 'Left' ? 'L' : 'R'}</Text>
              <Text style={styles.sideName}>{d.direction}</Text>
              <Text style={styles.muted}>{d.offered ? (d.spots ? `${d.spots} spot${d.spots === 1 ? '' : 's'} available` : '0 spots available · Sold out') : 'Not offered'}</Text>
              {d.offered ? (
                <>
                  <CrowdFactor side={d} />
                  <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                    <PriceText session={session} size={14} />
                    <Text style={styles.muted}>/ surfer</Text>
                  </View>
                </>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <ErrorText>{error}</ErrorText>
      <Legal style={{ marginTop: 10 }}>
        {session.zone === 'Bay'
          ? 'Bay sessions take place in the beginner area. The side shown is the lagoon area, rather than a left- or right-breaking Reef wave.'
          : session.waveSettingId === 'air-camp'
            ? 'Air Camp runs on one side only. This example follows the side shown on DSRT’s calendar.'
            : 'Left and right Reef sessions have separate availability. Your choice follows you into booking.'}
      </Legal>
      {media ? (
        <View style={{ marginTop: 14 }}>
          <Button variant="text" label={`${preview ? '▾' : '▸'} Watch the ${waveName(session)} preview`} onPress={() => setPreview(!preview)} />
          {preview ? (
            <View style={{ gap: 8 }}>
              <WaveVideo media={media} poster={media.posterUrl} label={media.label} />
              <Legal>{dsrtVideoPresentation(session)?.note || 'Official DSRT setting video. Filmed direction may differ.'}</Legal>
              <H3>From the pool</H3>
              <P>{profile?.description}</P>
              {profile?.operatorTip ? <P>{profile.operatorTip}</P> : null}
              <LinkButton label="Read the operator’s description" url={media.sourceUrl} />
            </View>
          ) : null}
        </View>
      ) : null}
      <DsrtPriceNote session={session} />
      <Notice style={{ marginTop: 12 }}>Crowd factor = people booked / maximum spots on that side. Availability and crowd counts shown here are sample data.</Notice>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pool: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  question: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink, marginVertical: 12 },
  side: { flex: 1, borderWidth: 1, borderColor: '#cfe5ef', backgroundColor: colors.white, borderRadius: 14, padding: 12 },
  sideIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.pale, color: colors.blue, textAlign: 'center', lineHeight: 26, fontFamily: fonts.bold, overflow: 'hidden' },
  sideName: { fontFamily: fonts.bold, fontSize: 20, color: colors.ink, marginTop: 8 },
});
