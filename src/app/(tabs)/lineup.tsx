import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { findSession, PARKS, parkById, sessionsFor, zoneLabel } from '../../lib/catalog';
import { clipDestination } from '../../lib/clips';
import { dollars, formatDate, time } from '../../lib/format';
import { groupLineup, isInProgress, sessionPhase } from '../../lib/lineup';
import type { LineupRecord } from '../../lib/types';
import { useStore, type SavedSession } from '../../state/store';
import { Screen } from '../../ui/Chrome';
import { Button, Card, Empty, Eyebrow, H1, H2, H3, Legal, LinkButton, P, PoolLogo } from '../../ui/kit';
import { PoolCard } from '../../ui/PoolCard';
import { colors, fonts } from '../../ui/theme';

type Tab = 'upcoming' | 'past' | 'saved';

export default function Lineup() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('upcoming');
  const groups = groupLineup(state.records);

  return (
    <Screen>
      <Eyebrow>Your waves, all together</Eyebrow>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 12, rowGap: 8 }}>
        <H1 style={{ marginBottom: 0 }}>My Lineup</H1>
        <Button variant="secondary" label="+ Add a past surf" style={{ minHeight: 40, paddingHorizontal: 12 }} onPress={() => router.push('/log')} />
      </View>
      <P style={{ color: colors.muted, marginBottom: 14 }}>From your next session to your best memories.</P>

      <View style={styles.segmented} accessibilityRole="tablist">
        {(
          [
            ['upcoming', 'Upcoming', groups.upcoming.length],
            ['past', 'Past', groups.past.length],
            ['saved', 'Saved', state.favoritePools.length + state.savedSessions.length],
          ] as [Tab, string, number][]
        ).map(([id, label, count]) => (
          <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={[styles.seg, tab === id && styles.segActive]}>
            <Text numberOfLines={1} style={[styles.segText, tab === id && { color: colors.blue, fontFamily: fonts.bold }]}>{label}</Text>
            <Text style={styles.segCount}>{count}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'saved' ? (
        <Saved />
      ) : (
        <>
          <H3 style={{ marginTop: 20 }}>{tab === 'past' ? 'Past sessions' : 'Upcoming sessions'}</H3>
          {(tab === 'past' ? groups.past : groups.upcoming).map((r) => (
            <RecordCard key={r.id} record={r} />
          ))}
          {!(tab === 'past' ? groups.past : groups.upcoming).length ? (
            <Empty
              symbol
              title={tab === 'past' ? 'Every wave has a story.' : 'Your next wave belongs here.'}
              body={
                tab === 'past'
                  ? 'After a session ends, it moves here automatically. Add notes and attach a Flowstate or Surfeye clip to keep the memory.'
                  : 'Sessions you book through MyLineup appear here.'
              }
              action={tab === 'past' ? <Button label="Add a past surf" onPress={() => router.push('/log')} /> : <Button label="Find a session" onPress={() => router.navigate('/sessions')} />}
            />
          ) : null}
          {tab === 'past' && groups.cancelled.length ? (
            <View style={{ marginTop: 12 }}>
              <H3>Cancelled bookings ({groups.cancelled.length})</H3>
              {groups.cancelled.map((r) => (
                <RecordCard key={r.id} record={r} />
              ))}
            </View>
          ) : null}
          <Legal style={{ marginTop: 14 }}>Bookings made outside MyLineup aren’t synced yet. Add them as past surfs to keep your log complete.</Legal>
        </>
      )}
    </Screen>
  );
}

function RecordCard({ record: r }: { record: LineupRecord }) {
  const park = parkById(r.parkId);
  if (!park) return null;
  const phase = sessionPhase(r);
  const booking = r.kind === 'booking';
  const ongoing = isInProgress(r);
  const cancelled = phase === 'cancelled';
  const past = phase === 'past';
  const clips = clipDestination(r.parkId);
  const end = booking && r.endsAt ? new Intl.DateTimeFormat('en-US', { timeZone: r.timezone || park.timezone, hour: 'numeric', minute: '2-digit' }).format(new Date(r.endsAt)) : '';
  return (
    <Card style={{ marginTop: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={[styles.tag, ongoing && { backgroundColor: '#e6f5ee', color: colors.success }]}>
          {cancelled ? (r.status === 'refunded' ? 'Cancelled · refunded' : 'Cancelled') : booking ? (ongoing ? 'In progress' : past ? 'Past booking' : 'Confirmed') : 'Added by you'}
        </Text>
        {booking && r.confirmationCode ? <Text style={styles.code}>#{r.confirmationCode}</Text> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <PoolLogo parkId={park.id} size={48} />
        <View style={{ flex: 1 }}>
          <H3 style={{ marginBottom: 0 }}>{park.name}</H3>
          <Text style={styles.muted}>{r.waveName || r.level || 'Surf session'}</Text>
        </View>
      </View>
      <View style={styles.schedule}>
        <Text style={styles.strong}>{formatDate(r.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</Text>
        <Text style={styles.muted}>
          {time(r.hour)}
          {end ? ` – ${end}` : ''} · {zoneLabel(park)} time
        </Text>
        {booking ? (
          <Text style={styles.muted}>
            {r.surfers} surfer{r.surfers === 1 ? '' : 's'} · {r.duration} min
            {r.totalCents != null ? ` · ${dollars(r.totalCents / 100)} paid` : ''}
          </Text>
        ) : r.duration ? (
          <Text style={styles.muted}>{r.duration} min surfed</Text>
        ) : null}
      </View>
      {r.notes ? <P style={styles.note}>{r.notes}</P> : null}
      {past ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}>
          <Button variant="text" label="Edit / attach video" onPress={() => router.push({ pathname: '/log', params: { id: r.id } })} />
          {r.flowstateUrl ? <LinkButton label="Watch session ↗" url={r.flowstateUrl} /> : null}
          {clips ? <LinkButton label={`${clips.label} ↗`} url={clips.url} /> : null}
        </View>
      ) : cancelled ? (
        <Legal>This booking is not an upcoming surf.</Legal>
      ) : (
        <Legal>{ongoing ? 'Enjoy your surf.' : 'You’re on the lineup.'} Notes and video links unlock after the session ends.</Legal>
      )}
    </Card>
  );
}

function Saved() {
  const { state, dispatch } = useStore();
  const pools = PARKS.filter((p) => state.favoritePools.includes(p.id));
  if (!pools.length && !state.savedSessions.length)
    return (
      <View style={{ marginTop: 20 }}>
        <Empty
          title="Keep your favorites close."
          body="Tap a heart on a pool or a session to save it here."
          action={<Button label="Explore pools" onPress={() => router.navigate('/')} />}
        />
      </View>
    );
  return (
    <View style={{ marginTop: 20 }}>
      <H2>Favorite sessions</H2>
      {state.savedSessions.length ? (
        state.savedSessions.map((s) => <SavedSessionRow key={s.id} saved={s} onRemove={() => dispatch({ type: 'removeSavedSession', id: s.id })} />)
      ) : (
        <P style={{ color: colors.muted }}>Tap ♡ on any session to keep it here.</P>
      )}
      <H2 style={{ marginTop: 24 }}>Favorite pools</H2>
      {pools.length ? pools.map((p) => <PoolCard key={p.id} park={p} sessions={sessionsFor(p, state.search.date)} date={state.search.date} />) : <P style={{ color: colors.muted }}>Tap ♡ on a pool to keep it here.</P>}
    </View>
  );
}

function SavedSessionRow({ saved, onRemove }: { saved: SavedSession; onRemove: () => void }) {
  const park = parkById(saved.parkId);
  const live = findSession(saved.id);
  return (
    <Card style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <PoolLogo parkId={saved.parkId} />
      <Pressable
        style={{ flex: 1 }}
        accessibilityRole="button"
        disabled={!live}
        onPress={() => router.push(`/wave/${encodeURIComponent(saved.id)}`)}
        accessibilityLabel={`${saved.waveName} at ${park?.name}`}
      >
        <Text style={styles.strong}>{saved.waveName}</Text>
        <Text style={styles.muted}>
          {park?.name} · {formatDate(saved.date)} · {time(saved.hour)}
          {saved.direction === 'Left' || saved.direction === 'Right' ? ` · ${saved.direction}` : ''}
        </Text>
        <Text style={[styles.muted, { color: live ? colors.blue : colors.muted }]}>{live ? (live.spots ? 'View & book ›' : 'Sold out') : 'This session has passed'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${saved.waveName} from favorites`} onPress={onRemove} hitSlop={8}>
        <Text style={{ fontSize: 22, color: '#e0475b' }}>♥</Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  segmented: { flexDirection: 'row', backgroundColor: '#e6eef2', borderRadius: 14, padding: 4 },
  seg: { flexGrow: 1, flexBasis: 'auto', paddingHorizontal: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 11, borderRadius: 11 },
  segActive: { backgroundColor: colors.white, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, elevation: 1 },
  segText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  segCount: { fontFamily: fonts.bold, fontSize: 11, color: colors.blue, backgroundColor: colors.pale, paddingHorizontal: 6, borderRadius: 5, overflow: 'hidden' },
  tag: { fontFamily: fonts.medium, fontSize: 12, color: colors.blue, backgroundColor: colors.pale, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  code: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.muted, marginTop: 2 },
  strong: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  schedule: { borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 10 },
  note: { backgroundColor: colors.pale, borderRadius: 10, padding: 10, overflow: 'hidden' },
});
