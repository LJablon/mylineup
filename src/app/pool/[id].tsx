import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { accessLabel, poolSessionAction, typeLabel, WORLD_POOLS } from '../../lib/directory';
import { Button, Empty, Eyebrow, H2, Legal, LinkButton, openLink, P, POOL_IMAGES } from '../../ui/kit';
import { directoryImages } from '../../ui/directoryImages';
import { colors, fonts } from '../../ui/theme';

export default function PoolProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pool = WORLD_POOLS.find((p) => p.id === id);
  if (!pool) return <Empty title="Pool not found." body="It may have been removed from the directory." />;
  const action = poolSessionAction(pool);
  const { photo, logo } = POOL_IMAGES[pool.id] ?? directoryImages[pool.id] ?? {};
  const backgroundColor = directoryImages[pool.id]?.background ?? (pool.id === 'palm-springs-surf-club' ? colors.deep : colors.white);
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={styles.hero}>
        {photo ? <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={`${pool.name} surf destination`} /> : <Text style={styles.fallback}>≋{'\n'}Pool photo coming soon</Text>}
        {logo ? <Image source={logo} contentFit="contain" accessibilityLabel={pool.name + ' logo'} style={{ position: 'absolute', left: 18, bottom: 15, width: 70, height: 56, borderRadius: 12, backgroundColor }} /> : null}
      </View>
      <View style={{ padding: 20, gap: 8 }}>
        <Eyebrow>{typeLabel(pool)}</Eyebrow>
        <H2 style={{ marginBottom: 0 }}>{pool.name}</H2>
        <Text style={styles.loc}>
          {pool.city}, {pool.country}
        </Text>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Text style={styles.tag}>{accessLabel(pool)}</Text>
          {pool.pilot ? <Text style={[styles.tag, { color: colors.blue }]}>MyLineup pilot</Text> : null}
        </View>
        {pool.description ? <P>{pool.description}</P> : null}
        {action.kind === 'preview' ? (
          <Button label={action.label} onPress={() => router.replace({ pathname: '/sessions', params: { pool: pool.id } })} />
        ) : action.kind === 'external' && action.url ? (
          <Button label={`${action.label} ↗`} onPress={() => openLink(action.url!)} />
        ) : (
          <Button label={action.label} disabled />
        )}
        <Legal>{action.note}</Legal>
        <View style={{ flexDirection: 'row', gap: 18 }}>
          {pool.officialUrl && action.kind === 'preview' ? <LinkButton label="Visit pool website" url={pool.officialUrl} /> : null}
          {pool.sourceUrl ? <LinkButton label="Listing source" url={pool.sourceUrl} /> : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { height: 200, backgroundColor: colors.deep, alignItems: 'center', justifyContent: 'center' },
  fallback: { color: '#b4e9fa', fontFamily: fonts.bold, textAlign: 'center' },
  loc: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  tag: { fontFamily: fonts.medium, fontSize: 11, color: colors.ink, backgroundColor: colors.pale, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
});
