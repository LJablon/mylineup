import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { findSession, parkById, priceKind, waveName } from '../../lib/catalog';
import { DSRT_ID, needsDsrtDirection } from '../../lib/dsrt';
import { bookingTotal } from '../../lib/engine';
import { formatDate, time } from '../../lib/format';
import { formatMoney, formatPoints, redemptionQuote } from '../../lib/rewards';
import type { LineupRecord } from '../../lib/types';
import { validateContact } from '../../lib/validation';
import { zonedIso } from '../../lib/zoned';
import { API_URL, book, bookingChannel } from '../../services/booking';
import { useStore } from '../../state/store';
import { Button, Empty, ErrorText, Eyebrow, H2, H3, Legal, LinkButton, Notice, openLink, P, s as kit, Select } from '../../ui/kit';
import { PriceText } from '../../ui/PoolCard';
import { DsrtPriceNote, SessionExtras } from '../../ui/SessionBits';
import { colors, fonts } from '../../ui/theme';

export default function Reserve() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, dispatch } = useStore();
  const session = findSession(String(id));
  const [surfers, setSurfers] = useState(1);
  const [useRewards, setUseRewards] = useState(false);
  const [contact, setContact] = useState(state.contact);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!session || session.price == null || !session.spots || needsDsrtDirection(session))
    return (
      <View style={{ padding: 24 }}>
        <Empty title="This session can’t be booked." body="It may have sold out or passed. Choose another session." action={<Button label="Back" onPress={() => router.back()} />} />
      </View>
    );

  const park = parkById(session.parkId)!;
  const channel = bookingChannel(park.id);
  const subtotalCents = Math.round(bookingTotal(session.price, surfers) * 100);
  const quote = redemptionQuote(state.rewardsCents, subtotalCents, useRewards ? state.rewardsCents / 10 : 0);
  const demo = !API_URL;

  async function onBook() {
    setError('');
    let valid;
    try {
      valid = validateContact(contact);
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    dispatch({ type: 'setContact', contact: valid });
    setBusy(true);
    try {
      const result = await book({ sessionId: session!.id, surfers, contact: valid, rewardsCents: quote.appliedCents }, session!);
      if (result.status === 'cancelled') return;
      if (result.status === 'failed') {
        setError(result.message);
        return;
      }
      const s = session!;
      const record: LineupRecord = {
        id: 'booking-' + result.booking.bookingUuid,
        kind: 'booking',
        status: 'confirmed',
        parkId: s.parkId,
        date: s.date,
        hour: s.hour,
        duration: s.duration,
        level: s.level,
        waveName: waveName(s) + (s.selectedDirection ? ` · ${s.selectedDirection}` : ''),
        notes: '',
        flowstateUrl: '',
        surfers,
        startsAt: zonedIso(s.date, s.hour, park.timezone),
        endsAt: zonedIso(s.date, s.hour + s.duration / 60, park.timezone),
        timezone: park.timezone,
        confirmationCode: result.booking.confirmationCode,
        sessionId: s.id,
        totalCents: result.booking.amountCents,
        savingsCents: s.deal ? s.deal.saving * surfers * 100 : 0,
        rewardsCents: quote.appliedCents,
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'upsertRecord', record });
      if (quote.appliedCents) dispatch({ type: 'adjustRewards', cents: -quote.appliedCents });
      router.dismissAll();
      router.navigate('/lineup');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
      <Eyebrow>Your next wave</Eyebrow>
      <H2>{waveName(session)}</H2>
      <P>
        {park.name}
        {'\n'}
        {formatDate(session.date)} · {time(session.hour)}
      </P>
      <SessionExtras session={session} />

      <Select
        label="Surfers"
        style={{ marginTop: 16 }}
        value={surfers}
        onChange={setSurfers}
        options={Array.from({ length: Math.min(6, session.spots) }, (_, i) => ({ value: i + 1, label: `${i + 1} surfer${i ? 's' : ''}` }))}
      />

      <View style={styles.rewards}>
        <View style={{ flex: 1 }}>
          <Text style={styles.strong}>Use reward points</Text>
          <Text style={styles.muted}>
            {formatPoints(state.rewardsCents / 10)} points · {formatMoney(state.rewardsCents)} available
          </Text>
        </View>
        <Switch accessibilityLabel="Use reward points" value={useRewards} disabled={!state.rewardsCents} onValueChange={setUseRewards} trackColor={{ true: colors.blue }} />
      </View>

      <View style={styles.summary}>
        <Row label={`${priceKind(session)} session price`} value={<PriceText session={session} size={14} />} />
        <Row label="Subtotal" value={formatMoney(subtotalCents)} />
        {quote.appliedCents ? <Row label="Points discount" value={'−' + formatMoney(quote.appliedCents)} /> : null}
        <View style={styles.totalRow}>
          <Text style={styles.total}>Total</Text>
          <Text style={styles.total} accessibilityLiveRegion="polite">
            {formatMoney(quote.remainingCents)}
          </Text>
        </View>
        <Legal>Fees and taxes are confirmed by the pool at booking.</Legal>
      </View>
      <DsrtPriceNote session={session} />

      {channel === 'fareharbor' ? (
        <View style={{ marginTop: 18, gap: 10 }}>
          <H3>Who’s surfing?</H3>
          <Field label="Name" value={contact.name} onChange={(name) => setContact({ ...contact, name })} autoComplete="name" />
          <Field label="Email" value={contact.email} onChange={(email) => setContact({ ...contact, email })} autoComplete="email" keyboardType="email-address" />
          <Field label="Phone" value={contact.phone} onChange={(phone) => setContact({ ...contact, phone })} autoComplete="tel" keyboardType="phone-pad" />
          <ErrorText>{error}</ErrorText>
          <Button label={demo ? 'Book · demo checkout' : `Pay ${formatMoney(quote.remainingCents)} & book`} loading={busy} onPress={onBook} />
          <Legal>
            {demo
              ? 'Demo mode: no booking server is configured (EXPO_PUBLIC_API_URL), so nothing is charged or reserved. The booking is added to My Lineup so you can try the flow.'
              : 'Payment is processed securely by Stripe. Your spot is confirmed with the pool through FareHarbor once payment succeeds; if the pool can’t confirm it, you are refunded automatically.'}
          </Legal>
        </View>
      ) : (
        <View style={{ marginTop: 18, gap: 10 }}>
          <Notice>
            {park.id === DSRT_ID
              ? 'DSRT Surf takes bookings on its own calendar. Choose this session and side again there; MyLineup can’t complete DSRT checkout yet.'
              : 'This pool takes bookings on its own website.'}
          </Notice>
          <Button label={`Book at ${park.name}`} onPress={() => openLink(park.bookingUrl)} />
        </View>
      )}
      <View style={styles.path}>
        <H3>Booked. Logged. Ready to surf.</H3>
        <P>
          Your confirmed session appears in Upcoming. After it ends, find it in Past and attach your Flowstate or Surfeye clip.
        </P>
      </View>
      <LinkButton label="View real availability at the pool ↗" url={park.bookingUrl} />
    </ScrollView>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {typeof value === 'string' ? <Text style={styles.strong}>{value}</Text> : value}
    </View>
  );
}

function Field({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Omit<ComponentProps<typeof TextInput>, 'value' | 'onChange'>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={kit.label}>{label}</Text>
      <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} style={[kit.input, kit.inputText]} placeholderTextColor={colors.muted} {...rest} />
    </View>
  );
}

const styles = StyleSheet.create({
  rewards: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 12, marginTop: 14, backgroundColor: colors.white },
  strong: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  muted: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted, marginTop: 2 },
  summary: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 14, marginTop: 14, backgroundColor: colors.white, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.ink },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, marginTop: 4 },
  total: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  path: { borderRadius: 14, backgroundColor: colors.pale, padding: 14, marginTop: 18 },
});
