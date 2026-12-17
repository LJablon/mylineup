import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { PARKS, sessionsFor } from '../../../lib/catalog';
import { dealSessions } from '../../../lib/deals';
import { accessLabel, filterDirectory, REGIONS, typeLabel, WORLD_POOLS } from '../../../lib/directory';
import { isoDay, selectParks } from '../../../lib/engine';
import { LOCATIONS, useStore } from '../../../state/store';
import { Screen } from '../../../ui/Chrome';
import { DateStepper } from '../../../ui/DateStepper';
import { Button, Card, Empty, ErrorText, Eyebrow, H1, H2, Legal, P, s as kit, Select } from '../../../ui/kit';
import { PoolCard } from '../../../ui/PoolCard';
import { LinearGradientShade } from '../../../ui/Shade';
import { colors, fonts } from '../../../ui/theme';

const RADII = [25, 50, 100, 250, 500];

export default function Discover() {
  const { state, dispatch } = useStore();
  const { search } = state;
  const today = isoDay(new Date());
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');

  const locationOptions = [
    ...Object.entries(LOCATIONS).map(([value, l]) => ({ value, label: l.name })),
    ...(search.locationKey === 'current' ? [{ value: 'current', label: 'Current location' }] : []),
    { value: 'anywhere', label: 'All pilot pools' },
  ];

  async function locate() {
    setLocationError('');
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('denied');
      const pos = await Location.getCurrentPositionAsync({});
      dispatch({ type: 'setSearch', patch: { locationKey: 'current', location: { name: 'Current location', latitude: pos.coords.latitude, longitude: pos.coords.longitude } } });
    } catch {
      setLocationError('We couldn’t access your location. Enable location for MyLineup, or choose a city above.');
    } finally {
      setLocating(false);
    }
  }

  const dealPools = useMemo(
    () =>
      selectParks(PARKS, search.location, search.radius)
        .map((p) => ({ p, list: dealSessions(sessionsFor(p, search.date)) }))
        .filter((x) => x.list.length),
    [search.location, search.radius, search.date],
  );

  return (
    <Screen>
      <View style={styles.hero}>
        <Image source={require('../../../../assets/pools/palm2.webp')} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradientShade horizontal />
        <Eyebrow style={{ color: '#b4e9fa' }}>More waves. One lineup.</Eyebrow>
        <H1 style={{ color: colors.white, fontSize: 48, lineHeight: 48 }}>Find your{'\n'}next wave.</H1>
        <P style={{ color: '#e8f7ff', maxWidth: 250 }}>Explore the pools. Know the wave.{'\n'}Make the most of your next session.</P>
      </View>

      <Card style={styles.search}>
        <Select
          label="WHERE TO?"
          value={search.locationKey}
          options={locationOptions}
          onChange={(key) => dispatch({ type: 'setSearch', patch: { locationKey: key, location: LOCATIONS[key] ?? (key === 'current' ? search.location : null) } })}
        />
        <Button variant="text" label={locating ? 'Finding your location…' : '⌾ Use my current location'} disabled={locating} onPress={locate} />
        <ErrorText>{locationError}</ErrorText>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1.2 }}>
            <DateStepper label="WHEN?" value={search.date} min={today} onChange={(date) => dispatch({ type: 'setSearch', patch: { date } })} />
          </View>
          <View style={{ flex: 1 }}>
            <Select label="WITHIN" value={search.radius} options={RADII.map((v) => ({ value: v, label: `${v} miles` }))} onChange={(radius) => dispatch({ type: 'setSearch', patch: { radius } })} />
          </View>
        </View>
        <Button
          label="Find sessions"
          onPress={() => {
            dispatch({ type: 'setSearch', patch: { pool: 'all', level: 'all', time: 'all' } });
            router.push('/sessions');
          }}
        />
      </Card>

      <View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', columnGap: 12 }}>
          <View>
            <Eyebrow>More waves. Better prices.</Eyebrow>
            <H2 style={{ marginBottom: 4 }}>Daily Deals 🔥</H2>
          </View>
          <Text style={styles.dealPill}>Preview offers</Text>
        </View>
        <P style={{ color: colors.muted, marginBottom: 10 }}>A little less on the session. A little more in the water.</P>
        <DateStepper label="Deals for" value={search.date} min={today} onChange={(date) => dispatch({ type: 'setSearch', patch: { date } })} />
        <Text style={styles.dealLoc}>
          {search.location?.name || 'All pilot pools'}
          {search.location ? ` · within ${search.radius} miles` : ''}
        </Text>
        <Text style={styles.dealNote}>Sample deals only · Discounts are not live or redeemable yet.</Text>
        {dealPools.length ? (
          dealPools.map(({ p, list }) => <PoolCard key={p.id} park={p} sessions={list} date={search.date} deals />)
        ) : (
          <Empty
            title="No sample deals for this search."
            body="Choose another date or expand your search area."
            action={<Button variant="secondary" label="See all pilot pools" onPress={() => dispatch({ type: 'setSearch', patch: { location: null, locationKey: 'anywhere' } })} />}
          />
        )}
      </View>

      <WorldDirectory />
    </Screen>
  );
}

function WorldDirectory() {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('all');
  const [type, setType] = useState('all');
  const [access, setAccess] = useState('all');
  const searching = !!query.trim() || region !== 'all' || type !== 'all' || access !== 'all';
  const results = searching ? filterDirectory(WORLD_POOLS, { query, region, type, access }) : WORLD_POOLS.filter((p) => p.pilot);
  const countries = new Set(WORLD_POOLS.map((p) => p.country)).size;
  return (
    <View style={{ marginTop: 30 }}>
      <Eyebrow>A world of waves</Eyebrow>
      <H2>Explore all wave pools</H2>
      <P style={{ color: colors.muted, marginBottom: 12 }}>Find your next surf destination. Pick a pool and get to know the wave.</P>
      <View style={styles.explorer}>
        <View style={styles.explorerHead}>
          <Text style={styles.explorerCount}>
            <Text style={{ fontFamily: fonts.bold }}>{WORLD_POOLS.length}</Text> locations · <Text style={{ fontFamily: fonts.bold }}>{countries}</Text> countries
          </Text>
        </View>
        <View style={{ padding: 16, gap: 10 }}>
          <Text style={kit.label}>Find a pool</Text>
          <TextInput value={query} onChangeText={setQuery} placeholder="Pool, city or country" placeholderTextColor={colors.muted} style={[kit.input, kit.inputText, { backgroundColor: colors.pale }]} accessibilityLabel="Find a pool" />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Select compact style={{ flex: 1 }} value={region} onChange={setRegion} options={[{ value: 'all', label: 'All regions' }, ...REGIONS.map((r) => ({ value: r, label: r }))]} />
            <Select compact style={{ flex: 1 }} value={type} onChange={setType} options={[{ value: 'all', label: 'All wave types' }, { value: 'lagoon', label: 'Surf lagoons' }, { value: 'standing', label: 'Standing waves' }]} />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Select
              compact
              style={{ flex: 1 }}
              value={access}
              onChange={setAccess}
              options={[
                { value: 'all', label: 'All access' },
                { value: 'public', label: 'Public access' },
                { value: 'private', label: 'Private / members' },
                { value: 'planned', label: 'Future projects' },
                { value: 'paused', label: 'Temporarily closed' },
                { value: 'research', label: 'Research facilities' },
              ]}
            />
            <Button
              variant="secondary"
              label="Reset filters"
              style={{ flex: 1, minHeight: 42 }}
              onPress={() => {
                setQuery('');
                setRegion('all');
                setType('all');
                setAccess('all');
              }}
            />
          </View>
          <Text style={styles.resultsHead}>{searching ? `${results.length} ${results.length === 1 ? 'pool' : 'pools'} found` : 'MyLineup pilot pools'}</Text>
          {results.slice(0, 40).map((p) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name} details`} onPress={() => router.push(`/pool/${p.id}`)} style={styles.result}>
              <View style={{ flex: 1 }}>
                <Text style={styles.resultName}>{p.name}</Text>
                <Text style={styles.resultMeta}>
                  {p.city}, {p.country} · {typeLabel(p)} · {accessLabel(p)}
                </Text>
              </View>
              {p.pilot ? <Text style={styles.pilotTag}>Pilot</Text> : null}
              <Text style={{ color: colors.blue }}>›</Text>
            </Pressable>
          ))}
          {searching && !results.length ? <P style={{ color: colors.muted }}>No pools match. Try another name or clear your filters.</P> : null}
        </View>
        <View style={styles.explorerFoot}>
          <Legal>Worldwide directory in progress. Locations are approximate; opening hours and access can change. Listings do not mean a MyLineup partnership or live booking connection.</Legal>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 22, minHeight: 228, padding: 23, paddingTop: 27, overflow: 'hidden', backgroundColor: colors.deep },
  search: { marginTop: 16, marginBottom: 28, gap: 10, borderRadius: 18, shadowColor: '#194761', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 10 } },
  dealPill: { borderWidth: 1, borderColor: colors.dealLine, backgroundColor: colors.dealBg, color: colors.deal, fontFamily: fonts.bold, fontSize: 11, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 20, overflow: 'hidden', marginBottom: 12 },
  dealLoc: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 12 },
  dealNote: { fontFamily: fonts.regular, fontSize: 11, color: colors.deal, marginTop: 4 },
  explorer: { borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' },
  explorerHead: { backgroundColor: colors.deep, padding: 16 },
  explorerCount: { color: colors.white, fontFamily: fonts.regular, fontSize: 13 },
  explorerFoot: { borderTopWidth: 1, borderTopColor: colors.line, padding: 16 },
  resultsHead: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted, marginTop: 6 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  resultName: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  resultMeta: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: 2 },
  pilotTag: { fontFamily: fonts.bold, fontSize: 10, color: colors.blue, backgroundColor: colors.pale, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
});
