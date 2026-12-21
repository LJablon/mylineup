import { Image } from 'expo-image';
import { LinearGradientShade } from './Shade';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { waveName, zoneLabel } from '../lib/catalog';
import { dsrtSpotsLabel, needsDsrtDirection } from '../lib/dsrt';
import { dollars, formatDate, time } from '../lib/format';
import type { Park, Session } from '../lib/types';
import { useStore } from '../state/store';
import { Checkbox, Heart, notify, PoolLogo, POOL_IMAGES, useCompact } from './kit';
import { colors, fonts } from './theme';

export function PriceText({ session, size = 17 }: { session: Session; size?: number }) {
  if (session.price == null) return <Text style={[st.pricePending]}>To be confirmed</Text>;
  if (session.deal)
    return (
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={st.struck} accessibilityLabel={`Original price ${dollars(session.originalPrice!)}`}>
          {dollars(session.originalPrice!)}
        </Text>
        <Text style={[st.price, st.dealPrice, { fontSize: size }]}>{dollars(session.price)}</Text>
      </View>
    );
  return <Text style={[st.price, { fontSize: size }]}>{dollars(session.price)}</Text>;
}

export function SessionRow({ session, parkName }: { session: Session; parkName: string }) {
  const { toggleCompare, isComparing, state, dispatch } = useStore();
  const { fontScale } = useWindowDimensions();
  const compact = useCompact();
  const comparing = isComparing(session);
  const saved = state.savedSessions.some((x) => x.id === session.id);
  const name = `${parkName} ${time(session.hour)} ${waveName(session)}`;
  const [clock, meridiem] = time(session.hour).split(' ');
  const pickSide = needsDsrtDirection(session);
  const open = () => router.push(pickSide ? `/direction/${encodeURIComponent(session.id)}` : `/wave/${encodeURIComponent(session.id)}`);
  return (
    <View style={[st.session, compact && st.sessionCompact, !session.spots && { backgroundColor: colors.soldBg }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`View wave: ${name}`} onPress={open} style={st.hit}>
        <View style={{ width: Math.max(66, 46 * fontScale) }}>
          <Text style={st.time}>
            {session.deal ? '🔥 ' : ''}
            {clock}
            <Text style={st.meridiem}> {meridiem}</Text>
          </Text>
          <Text style={st.duration}>{session.duration} min</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={st.wave}>{waveName(session)}</Text>
          {pickSide ? (
            session.directionOptions!
              .filter((d) => d.offered)
              .map((d) => (
                <Text key={d.id} style={[st.spots, !d.spots && st.none]}>
                  {dsrtSpotsLabel(d, compact)}
                </Text>
              ))
          ) : (
            <Text style={[st.spots, !session.spots && st.none]}>{session.spots ? `${session.spots} spots left` : 'Sold out'}</Text>
          )}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <PriceText session={session} />
          <Text style={st.per}>PER SURFER</Text>
        </View>
      </Pressable>
      <View style={st.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`View wave details for ${name}`} onPress={open} hitSlop={6}>
          <Text style={st.viewWave}>
            View wave{compact ? null : <Text style={st.viewNote}> Video & details</Text>}
          </Text>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${saved ? 'Unfavorite' : 'Favorite'} ${name}`}
            accessibilityState={{ selected: saved }}
            onPress={() => dispatch({ type: 'toggleSavedSession', session })}
            hitSlop={8}
          >
            <Text style={[st.sessionHeart, saved && { color: '#e0475b' }]}>{saved ? '♥' : '♡'}</Text>
          </Pressable>
          <Checkbox
            checked={comparing}
            label={comparing ? 'Comparing' : 'Compare'}
            accessibilityLabel={`Compare ${name}`}
            onPress={() => {
              if (!toggleCompare(session)) notify('Compare up to 3 sessions at a time.');
            }}
          />
        </View>
      </View>
    </View>
  );
}

export function PoolCard({ park, sessions, date, deals = false, initiallyOpen = false }: { park: Park; sessions: Session[]; date: string; deals?: boolean; initiallyOpen?: boolean }) {
  const { state, dispatch } = useStore();
  const [open, setOpen] = useState(initiallyOpen);
  const available = sessions.filter((s) => s.spots > 0);
  const priced = available.filter((s) => s.price != null);
  const lowest = priced.length ? Math.min(...priced.map((s) => s.price as number)) : null;
  const saved = state.favoritePools.includes(park.id);
  const listed = priced.some((s) => s.priceSource === 'operator-reference');
  return (
    <View style={[st.card, deals && { borderColor: colors.dealLine }]} testID={`pool-${park.id}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${open ? 'Hide' : 'Show'} sessions for ${park.name}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
      >
        <View style={st.cover}>
          <Image source={POOL_IMAGES[park.id]?.photo} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={`${park.name} surf pool`} />
          <LinearGradientShade />
          <View style={st.coverLogo}>
            <PoolLogo parkId={park.id} size={60} />
          </View>
          {deals ? <Text style={st.dealBadge}>Daily deals</Text> : null}
          <View style={st.coverInfo}>
            <Text style={st.coverName}>{park.name}</Text>
            <Text style={st.coverLoc}>
              {park.city}, {park.region}
              {park.distance != null ? ` · ${Math.round(park.distance)} mi approx.` : ''}
            </Text>
          </View>
        </View>
        <View style={[st.disclosure, open && { backgroundColor: colors.pale }]}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={st.discLabel}>{open ? (deals ? 'Hide deals' : 'Hide sessions') : deals ? 'View deals' : 'View sessions'}</Text>
              <Text style={st.count}>{sessions.length}</Text>
            </View>
            <Text style={st.range}>{sessions.length ? `${time(sessions[0].hour)} – ${time(sessions.at(-1)!.hour)}` : 'No sessions for this date'}</Text>
          </View>
          {lowest !== null ? (
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={st.range}>
                From <Text style={[st.fromPrice, deals && st.dealPrice]}>{dollars(lowest)}</Text>
              </Text>
              <Text style={st.range}>{listed ? 'listed' : 'sample'} / surfer</Text>
            </View>
          ) : (
            <Text style={st.noSpots}>{available.length ? 'Price to be confirmed' : sessions.length ? 'Sold out' : 'No sessions'}</Text>
          )}
          <View style={[st.chev, open && { backgroundColor: colors.blue }]}>
            <Text style={[st.chevText, open && { color: colors.white }]}>{open ? '⌃' : '⌄'}</Text>
          </View>
        </View>
      </Pressable>
      {open ? (
        <View>
          <View style={st.dayHead}>
            <Text style={st.dayTitle}>{formatDate(date)}</Text>
            <Text style={st.range}>
              {zoneLabel(park)} time · {deals ? 'Sample deals' : 'Sample schedule'}
            </Text>
            {sessions.length ? (
              <Text style={[st.range, { marginTop: 6 }]}>
                {available.length} available · {sessions.length - available.length} sold out
              </Text>
            ) : null}
          </View>
          {sessions.map((s) => (
            <SessionRow key={s.id} session={s} parkName={park.name} />
          ))}
          <Text style={st.help}>
            {sessions.length
              ? `Tap a time or wave to see videos, details and booking options. ${listed ? 'Listed rates exclude fees and taxes.' : 'Sample prices exclude fees and taxes.'}`
              : 'No sample sessions match this date. Choose another day to explore.'}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={st.collapse}>
            <Text style={st.collapseText}>Close session list</Text>
          </Pressable>
        </View>
      ) : null}
      <Heart saved={saved} label={park.name} onPress={() => dispatch({ type: 'toggleFavoritePool', id: park.id })} style={st.poolHeart} />
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 17, overflow: 'hidden', marginVertical: 12 },
  cover: { height: 196, justifyContent: 'flex-end' },
  coverLogo: { position: 'absolute', top: 14, left: 14 },
  dealBadge: { position: 'absolute', left: 14, bottom: 74, backgroundColor: colors.dealBg, color: colors.deal, fontFamily: fonts.bold, fontSize: 11, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  coverInfo: { padding: 14 },
  coverName: { color: colors.white, fontFamily: fonts.bold, fontSize: 21 },
  coverLoc: { color: '#e8f7ff', fontFamily: fonts.regular, fontSize: 12, marginTop: 4 },
  poolHeart: { position: 'absolute', top: 14, right: 14 },
  disclosure: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10 },
  discLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.ink },
  count: { fontFamily: fonts.bold, fontSize: 11, color: colors.blue, backgroundColor: colors.pale, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  range: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: 3 },
  fromPrice: { fontFamily: fonts.bold, fontSize: 18, color: colors.ink },
  noSpots: { fontFamily: fonts.bold, fontSize: 12, color: colors.muted },
  chev: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.pale, alignItems: 'center', justifyContent: 'center' },
  chevText: { color: colors.blue, fontSize: 14, lineHeight: 16 },
  dayHead: { padding: 14, borderTopWidth: 1, borderTopColor: colors.line },
  dayTitle: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  session: { borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 12, paddingVertical: 10 },
  sessionCompact: { paddingVertical: 14 },
  hit: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  time: { fontFamily: fonts.bold, fontSize: 16, color: colors.blue, textDecorationLine: 'underline' },
  meridiem: { fontSize: 10 },
  duration: { fontFamily: fonts.bold, fontSize: 10, color: colors.muted, marginTop: 2 },
  wave: { fontFamily: fonts.bold, fontSize: 14, color: colors.blue, textDecorationLine: 'underline' },
  spots: { fontFamily: fonts.regular, fontSize: 12, color: colors.success, marginTop: 2 },
  none: { color: colors.muted },
  price: { fontFamily: fonts.bold, color: colors.ink },
  dealPrice: { color: colors.deal },
  struck: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, textDecorationLine: 'line-through' },
  pricePending: { fontFamily: fonts.bold, fontSize: 11, color: colors.muted },
  per: { fontFamily: fonts.regular, fontSize: 8, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  viewWave: { fontFamily: fonts.bold, fontSize: 12, color: colors.blue },
  viewNote: { fontFamily: fonts.regular, color: colors.muted, fontSize: 10 },
  sessionHeart: { fontSize: 20, color: colors.blue },
  help: { fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.muted, padding: 14, borderTopWidth: 1, borderTopColor: colors.line },
  collapse: { borderTopWidth: 1, borderTopColor: colors.line, padding: 14, alignItems: 'center' },
  collapseText: { fontFamily: fonts.bold, fontSize: 12, color: colors.blue },
});
