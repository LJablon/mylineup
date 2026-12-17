import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { comparisonMedia, MEDIA, parkById, priceKind, profileFor, waveName, zoneLabel } from '../lib/catalog';
import { DSRT_ID, dsrtCrowdFactor, dsrtVideoPresentation, needsDsrtDirection } from '../lib/dsrt';
import { formatDate, time } from '../lib/format';
import type { Session } from '../lib/types';
import { useStore } from '../state/store';
import { Button, Empty, H2, H3, Legal, LinkButton, Notice, P, PoolLogo, POOL_IMAGES } from '../ui/kit';
import { PriceText } from '../ui/PoolCard';
import { colors, fonts } from '../ui/theme';
import { WaveVideo } from '../ui/WaveVideo';

export default function Compare() {
  const { state, dispatch } = useStore();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(340, width * 0.84);
  if (!state.compare.length)
    return (
      <View style={{ padding: 24 }}>
        <Empty title="Nothing to compare yet." body="Tick Compare on up to 3 sessions to see them side by side." action={<Button label="Find sessions" onPress={() => router.back()} />} />
      </View>
    );
  return (
    <ScrollView contentContainerStyle={{ paddingVertical: 18, paddingBottom: 40 }}>
      <View style={{ paddingHorizontal: 18 }}>
        <H2>See the waves. Find your fit.</H2>
        <P style={{ color: colors.muted }}>Previews start muted. Use each player’s controls for sound or playback.</P>
        <Text style={styles.swipe}>Swipe sideways to see each session.</Text>
      </View>
      <ScrollView horizontal snapToInterval={cardWidth + 12} decelerationRate="fast" contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }} accessibilityLabel="Session comparisons">
        {state.compare.map((s) => (
          <CompareCard key={s.id} session={s} width={cardWidth} onRemove={() => dispatch({ type: 'toggleCompare', session: s })} />
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 18, marginTop: 14 }}>
        <Notice>Sample prices and availability. Times are local to each pool. Comparing does not hold or book a session.</Notice>
      </View>
    </ScrollView>
  );
}

function CompareCard({ session: s, width, onRemove }: { session: Session; width: number; onRemove: () => void }) {
  const park = parkById(s.parkId)!;
  const profile = profileFor(s);
  const media = comparisonMedia(profile, park.id);
  const settingMedia = MEDIA.find((m) => m.id === profile?.mediaId);
  const exact = media?.exactSetting && profile?.exactSettingVideo;
  const presentation = dsrtVideoPresentation(s);
  const crowd = (s.parkId === DSRT_ID || s.profileId?.startsWith('pssc-')) && dsrtCrowdFactor(s);
  const spots = needsDsrtDirection(s)
    ? s.directionOptions!.filter((d) => d.offered).map((d) => `${d.direction}: ${d.spots}`).join(' · ')
    : s.spots
      ? String(s.spots)
      : 'Sold out';
  return (
    <View style={[styles.card, { width }]} testID={`compare-card-${s.id}`}>
      <WaveVideo
        media={media}
        autoplay
        mirrored={!!presentation?.mirrored}
        poster={s.parkId === DSRT_ID ? media?.posterUrl : POOL_IMAGES[park.id].photo}
        label={`${park.name} — ${media?.label || waveName(s)}`}
        height={190}
      />
      <View style={{ padding: 14 }}>
        <Text style={styles.mediaLabel}>
          {media
            ? media.label + (profile?.id === 'pssc-intermediate' ? ' · Advanced footage for reference' : exact ? ' · Exact wave setting' : ' · Pool overview; not this exact wave setting')
            : 'Pool photo · Exact wave video coming soon'}
        </Text>
        {media ? <LinkButton label="Video source" url={media.sourceUrl} /> : null}
        {settingMedia?.exactSetting && settingMedia.id !== media?.id ? <LinkButton label="Watch this exact wave setting" url={settingMedia.watchUrl || settingMedia.sourceUrl} /> : null}
        {presentation ? <Legal>{presentation.note}</Legal> : null}
        <H2 style={{ fontSize: 26, lineHeight: 28, marginTop: 6 }}>{waveName(s)}</H2>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 10 }}>
          <PoolLogo parkId={park.id} />
          <View style={{ flex: 1 }}>
            <Text style={styles.poolName}>{park.name}</Text>
            <Text style={styles.muted}>
              {formatDate(s.date)} · {zoneLabel(park)} time
            </Text>
          </View>
        </View>
        <Def term="Start time" value={time(s.hour)} />
        <Def term="Level" value={s.level} />
        {s.parkId === DSRT_ID ? (
          <Def term="Direction / area" value={`${s.direction || s.directionOptions!.filter((d) => d.offered).map((d) => d.direction).join(' & ')} · ${s.zone}`} />
        ) : null}
        <Def term="Duration" value={`${s.duration} minutes`} />
        <Def term={s.parkId === DSRT_ID ? 'Spots available' : 'Sample spots left'} value={spots} />
        {crowd ? <Def term="Crowd factor" value={`${crowd.booked}/${crowd.capacity} booked`} /> : null}
        <View style={styles.def}>
          <Text style={styles.term}>{priceKind(s)} price / surfer</Text>
          <PriceText session={s} size={14} />
        </View>
        <H3 style={{ marginTop: 12 }}>From the pool</H3>
        <P>{profile?.description || park.description}</P>
        {profile?.operatorTip ? <P style={{ marginTop: 6 }}>{profile.operatorTip}</P> : null}
        <LinkButton label="Read the pool’s wave description" url={profile?.sourceUrl || park.officialUrl} />
        <Button
          variant="secondary"
          label="View wave & session details"
          onPress={() => router.push(needsDsrtDirection(s) ? `/direction/${encodeURIComponent(s.id)}` : `/wave/${encodeURIComponent(s.id)}`)}
        />
        <Button variant="text" label="Remove from comparison" style={{ alignSelf: 'center' }} onPress={onRemove} />
      </View>
    </View>
  );
}

function Def({ term, value }: { term: string; value: string }) {
  return (
    <View style={styles.def}>
      <Text style={styles.term}>{term}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  swipe: { fontFamily: fonts.bold, fontSize: 12, color: colors.blue, marginVertical: 10 },
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 17, overflow: 'hidden' },
  mediaLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  poolName: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  muted: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  def: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.line, gap: 10 },
  term: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  value: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink, flexShrink: 1, textAlign: 'right' },
});
