import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { comparisonMedia, findSession, mediaCaption, parkById, priceKind, profileFor, waveName, zoneLabel } from '../../lib/catalog';
import { DSRT_ID, dsrtVideoPresentation, needsDsrtDirection } from '../../lib/dsrt';
import { dollars, formatDate, time } from '../../lib/format';
import { useStore } from '../../state/store';
import { Button, Card, Empty, Eyebrow, H2, H3, Legal, LinkButton, Notice, P, POOL_IMAGES, PoolLogo } from '../../ui/kit';
import { PriceText } from '../../ui/PoolCard';
import { DsrtPriceNote, SessionExtras } from '../../ui/SessionBits';
import { colors, fonts } from '../../ui/theme';
import { WaveVideo } from '../../ui/WaveVideo';

export default function WaveDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { state, dispatch } = useStore();
  const session = findSession(String(id));
  if (!session)
    return (
      <View style={{ padding: 24 }}>
        <Empty title="This session has passed." body="Sample schedules move day by day. Choose another session from Discover." action={<Button label="Find a session" onPress={() => router.dismissTo('/sessions')} />} />
      </View>
    );
  if (needsDsrtDirection(session)) return <Redirect href={`/direction/${encodeURIComponent(session.id)}`} />;

  const park = parkById(session.parkId)!;
  const profile = profileFor(session);
  const media = comparisonMedia(profile, park.id, true);
  const presentation = dsrtVideoPresentation(session);
  const saved = state.savedSessions.some((x) => x.id === session.id);
  const canBook = !!session.spots && session.price != null;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }}>
        <WaveVideo
          media={media}
          poster={session.parkId === DSRT_ID && media?.posterUrl ? media.posterUrl : POOL_IMAGES[park.id].photo}
          mirrored={!!presentation?.mirrored}
          label={`${park.name} ${waveName(session)} preview`}
        />
        <Text style={styles.caption}>{mediaCaption(session, media, profile)}</Text>
        {media ? <LinkButton label="Video source" url={media.watchUrl || media.sourceUrl} /> : null}
        {session.parkId === DSRT_ID ? <Legal>{presentation?.note || 'Official setting preview. The video may show the opposite direction.'}</Legal> : null}

        <Eyebrow style={{ marginTop: 10 }}>
          {session.level} · {session.direction}
          {session.parkId === DSRT_ID ? ` · ${session.zone}` : ''}
        </Eyebrow>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <H2 style={{ fontSize: 34, lineHeight: 36, flex: 1 }}>{waveName(session)}</H2>
          <Button
            variant="secondary"
            label={saved ? '♥ Saved' : '♡ Favorite'}
            accessibilityLabel={saved ? 'Remove session from favorites' : 'Favorite this session'}
            style={{ minHeight: 38, paddingHorizontal: 12 }}
            onPress={() => dispatch({ type: 'toggleSavedSession', session })}
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <PoolLogo parkId={park.id} />
          <View>
            <Text style={styles.poolName}>{park.name}</Text>
            <Text style={styles.small}>
              {formatDate(session.date)} · {zoneLabel(park)} time
            </Text>
          </View>
        </View>

        <View style={styles.facts}>
          <Fact value={time(session.hour)} label="Session start" />
          <Fact value={`${session.duration} min`} label={session.parkId === DSRT_ID && session.surfDuration !== session.duration ? 'Including land lesson' : 'In the water'} />
          <Fact value={session.spots ? String(session.spots) : 'Sold out'} label={session.parkId === DSRT_ID ? 'Spots available' : 'Sample spots left'} />
        </View>
        <SessionExtras session={session} />

        <Card style={{ marginTop: 16 }}>
          <H3>From the pool</H3>
          <P>{profile?.description || park.description}</P>
          {profile?.operatorTip ? <P style={{ marginTop: 8 }}>{profile.operatorTip}</P> : null}
          <LinkButton label="Read the operator’s description ↗" url={profile?.sourceUrl || park.officialUrl} />
          <Legal>Summarized from the pool’s website. Confirm current requirements with the operator.</Legal>
        </Card>
        <Card style={{ marginTop: 12, backgroundColor: colors.pale, borderColor: '#cfe5ef' }}>
          <H3>≋ Local knowledge</H3>
          <P>Honest wave notes, from people who have surfed it.</P>
          <Legal>No firsthand review published for this setting yet. Jake or a trusted surfer will share their experience here.</Legal>
        </Card>
        {session.deal ? (
          <Text style={styles.deal}>🔥 Daily deal preview · Save {dollars(session.originalPrice! - session.price!)} per surfer. This sample discount is not offered at the pool’s checkout.</Text>
        ) : null}
        <DsrtPriceNote session={session} />
        <Notice style={{ marginTop: 12 }}>Sample schedule. Live availability and the final price are confirmed when you book.</Notice>
      </ScrollView>
      <View style={[styles.reserveBar, { paddingBottom: insets.bottom + 12 }]}>
        <View>
          <PriceText session={session} size={22} />
          <Text style={styles.small}>{priceKind(session)} / surfer</Text>
        </View>
        <Button
          label={session.price == null ? 'Price to be confirmed' : session.spots ? 'Book this session' : 'Sold out'}
          disabled={!canBook}
          style={{ flex: 1, marginLeft: 16 }}
          onPress={() => router.push(`/reserve/${encodeURIComponent(session.id)}`)}
        />
      </View>
    </View>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={styles.factValue}>{value}</Text>
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caption: { fontFamily: fonts.regular, fontSize: 10, color: colors.muted, marginTop: 6 },
  poolName: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  small: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: 2, textAlign: 'center' },
  facts: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 14, marginTop: 16 },
  factValue: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  deal: { fontFamily: fonts.medium, fontSize: 12, color: colors.deal, backgroundColor: colors.dealBg, padding: 12, borderRadius: 10, marginTop: 12, overflow: 'hidden' },
  reserveBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.white },
});
