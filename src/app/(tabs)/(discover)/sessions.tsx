import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PARKS, sessionsFor } from '../../../lib/catalog';
import { addDays, isoDay, matchesTime, selectParks, type TimeOfDay } from '../../../lib/engine';
import { formatDate } from '../../../lib/format';
import type { Level } from '../../../lib/types';
import { useStore } from '../../../state/store';
import { Screen } from '../../../ui/Chrome';
import { Button, Empty, Eyebrow, H1, Notice, P, Select } from '../../../ui/kit';
import { PoolCard } from '../../../ui/PoolCard';
import { colors, fonts } from '../../../ui/theme';

export default function Sessions() {
  const { state, dispatch } = useStore();
  const { search } = state;
  const params = useLocalSearchParams<{ pool?: string }>();
  const today = isoDay(new Date());

  // Opened from a pool's profile: show only that pool, wherever the guest is searching from.
  useEffect(() => {
    if (params.pool && PARKS.some((p) => p.id === params.pool))
      dispatch({ type: 'setSearch', patch: { pool: params.pool, location: null, locationKey: 'anywhere', level: 'all', time: 'all' } });
  }, [params.pool, dispatch]);

  const groups = useMemo(
    () =>
      selectParks(PARKS, search.location, search.radius)
        .filter((p) => search.pool === 'all' || p.id === search.pool)
        .sort((a, b) => (a.distance || 0) - (b.distance || 0))
        .map((p) => ({
          park: p,
          list: sessionsFor(p, search.date).filter((s) => (search.level === 'all' || s.level === search.level) && matchesTime(s.hour, search.time)),
        }))
        .filter((g) => g.list.length),
    [search],
  );
  const count = groups.reduce((n, g) => n + g.list.length, 0);
  const setDate = (date: string) => dispatch({ type: 'setSearch', patch: { date } });

  return (
    <Screen>
      <Button variant="text" label="← Change search" onPress={() => (router.canGoBack() ? router.back() : router.navigate('/'))} />
      <Eyebrow>Your next session starts here</Eyebrow>
      <H1 style={{ fontSize: 38, lineHeight: 40, marginBottom: 4 }}>{formatDate(search.date, { month: 'long', day: 'numeric' })}</H1>
      <Text style={styles.where}>
        {search.location?.name || 'All pilot pools'} {search.location ? `· ${search.radius} mi` : ''}
      </Text>

      <View style={styles.days}>
        <DayButton label="‹" disabled={search.date <= today} onPress={() => setDate(addDays(search.date, -1))} a11y="Previous day" />
        {[-2, -1, 0, 1, 2].map((n) => {
          const d = addDays(search.date, n);
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityState={{ selected: n === 0, disabled: d < today }}
              accessibilityLabel={formatDate(d, { weekday: 'long', month: 'long', day: 'numeric' })}
              disabled={d < today}
              onPress={() => setDate(d)}
              style={[styles.day, n === 0 && styles.dayActive, d < today && { opacity: 0.45 }]}
            >
              <Text style={[styles.dayName, n === 0 && { color: colors.white }]}>{formatDate(d, { weekday: 'short' })}</Text>
              <Text style={[styles.dayNum, n === 0 && { color: colors.white }]}>{Number(d.slice(-2))}</Text>
            </Pressable>
          );
        })}
        <DayButton label="›" onPress={() => setDate(addDays(search.date, 1))} a11y="Next day" />
      </View>

      <View style={styles.toolbar}>
        <Text style={styles.filtersTitle}>Filters</Text>
        <Button variant="secondary" label="Reset filters" style={{ minHeight: 38, paddingHorizontal: 12 }} onPress={() => dispatch({ type: 'setSearch', patch: { pool: 'all', level: 'all', time: 'all' } })} />
      </View>
      <Select compact value={search.pool} onChange={(pool) => dispatch({ type: 'setSearch', patch: { pool } })} options={[{ value: 'all', label: 'All pools' }, ...PARKS.map((p) => ({ value: p.id, label: p.name }))]} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 12 }}>
        <Select<'all' | Level>
          compact
          style={{ flex: 1 }}
          value={search.level}
          onChange={(level) => dispatch({ type: 'setSearch', patch: { level } })}
          options={[{ value: 'all', label: 'All levels' }, ...(['Beginner', 'Intermediate', 'Advanced'] as Level[]).map((l) => ({ value: l, label: l }))]}
        />
        <Select<TimeOfDay>
          compact
          style={{ flex: 1 }}
          value={search.time}
          onChange={(time) => dispatch({ type: 'setSearch', patch: { time } })}
          options={[
            { value: 'all', label: 'All times' },
            { value: 'morning', label: 'Morning' },
            { value: 'afternoon', label: 'Afternoon' },
            { value: 'evening', label: 'Evening' },
          ]}
        />
      </View>
      <Notice>Sample schedule · Prices and spots are for demonstration. Final pricing and availability are confirmed at checkout.</Notice>
      <Text style={styles.guide}>
        {count} sessions across {groups.length} {groups.length === 1 ? 'pool' : 'pools'}
      </Text>
      <P style={{ color: colors.muted }}>Open a pool to see its day. Tap a session for wave details, or compare up to 3.</P>

      {groups.length ? (
        groups.map(({ park, list }) => <PoolCard key={park.id + search.date} park={park} sessions={list} date={search.date} initiallyOpen={search.pool === park.id} />)
      ) : (
        <Empty
          title="No sessions in this search."
          body="Try another date, a wider radius, or clear your filters."
          action={
            <Button
              variant="secondary"
              label="Show all pilot pools"
              onPress={() => dispatch({ type: 'setSearch', patch: { pool: 'all', level: 'all', time: 'all', location: null, locationKey: 'anywhere' } })}
            />
          }
        />
      )}
    </Screen>
  );
}

function DayButton({ label, onPress, disabled, a11y }: { label: string; onPress: () => void; disabled?: boolean; a11y: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} style={[styles.day, { flex: 0.8 }, disabled && { opacity: 0.4 }]}>
      <Text style={styles.arrow}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  where: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  days: { flexDirection: 'row', gap: 5, marginVertical: 15 },
  day: { flex: 1, height: 62, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayActive: { backgroundColor: colors.blue, borderColor: colors.blue },
  dayName: { fontFamily: fonts.regular, fontSize: 10, color: colors.ink },
  dayNum: { fontFamily: fonts.bold, fontSize: 19, color: colors.ink },
  arrow: { fontSize: 21, color: colors.ink },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  filtersTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  guide: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink, marginTop: 18, marginBottom: 4 },
});
