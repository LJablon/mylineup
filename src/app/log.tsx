import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useState, type ComponentProps } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { PARKS, parkById } from '../lib/catalog';
import { clipDestination, clipLink } from '../lib/clips';
import { isoDay } from '../lib/engine';
import { formatDate, time } from '../lib/format';
import { sessionPhase } from '../lib/lineup';
import type { Level, LineupRecord } from '../lib/types';
import { validateLog } from '../lib/validation';
import { useStore } from '../state/store';
import { DateStepper } from '../ui/DateStepper';
import { Button, ErrorText, H2, Legal, LinkButton, Muted, P, s as kit, Select } from '../ui/kit';
import { colors } from '../ui/theme';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (h: number) => `${pad(Math.floor(h))}:${pad(Math.round((h % 1) * 60))}`;

export default function LogForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const navigation = useNavigation();
  const { state, dispatch } = useStore();
  const existing = id ? state.records.find((r) => r.id === id) : undefined;
  const booking = existing?.kind === 'booking';

  useLayoutEffect(() => {
    navigation.setOptions({ title: booking ? 'Your session memories' : existing ? 'Edit surf log' : 'Log a session' });
  }, [navigation, booking, existing]);

  const [parkId, setParkId] = useState(existing?.parkId ?? PARKS[0].id);
  const [date, setDate] = useState(existing?.date ?? isoDay(new Date()));
  const [start, setStart] = useState(hhmm(existing?.hour ?? 9));
  const [duration, setDuration] = useState(existing?.duration != null ? String(existing.duration) : '60');
  const [level, setLevel] = useState<Level>(existing?.level ?? 'Intermediate');
  const [waveName, setWaveName] = useState(existing?.waveName ?? '');
  const [flowstateUrl, setFlowstateUrl] = useState(existing?.flowstateUrl ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState('');
  const clips = clipDestination(parkId);

  function save() {
    setError('');
    try {
      let record: LineupRecord;
      if (booking) {
        if (sessionPhase(existing) !== 'past') throw new Error('Notes and videos are available after the session ends.');
        record = { ...existing, notes: notes.trim().slice(0, 3000), flowstateUrl: clipLink(flowstateUrl) };
      } else {
        const valid = validateLog({ parkId, date, time: start, duration, level, waveName, notes, flowstateUrl }, parkById(parkId));
        record = {
          ...valid,
          id: existing?.id ?? newLogId(),
          createdAt: existing?.createdAt ?? nowIso(),
        };
      }
      dispatch({ type: 'upsertRecord', record });
      router.back();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 48, gap: 14 }} keyboardShouldPersistTaps="handled">
      {booking ? (
        <View>
          <H2>{existing.waveName || 'Your surf'}</H2>
          <P>
            {parkById(existing.parkId)?.name}
            {'\n'}
            {formatDate(existing.date)} · {time(existing.hour)}
          </P>
          <Legal>Booking details come from your confirmation. You can edit your own notes and video link here.</Legal>
        </View>
      ) : (
        <>
          <Muted>Keep the waves you’ve surfed and your session videos together.</Muted>
          <Select label="Pool" value={parkId} onChange={setParkId} options={PARKS.map((p) => ({ value: p.id, label: p.name }))} />
          <DateStepper label="Surf date" value={date} max={isoDay(new Date())} onChange={setDate} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Field style={{ flex: 1 }} label="Local start time (HH:MM)" value={start} onChangeText={setStart} placeholder="09:00" keyboardType="numbers-and-punctuation" />
            <Field style={{ flex: 1 }} label="Time surfed (min)" value={duration} onChangeText={setDuration} placeholder="e.g. 60" keyboardType="number-pad" />
          </View>
          <Legal>Duration is used to calculate your total hours surfed.</Legal>
          <Select<Level> label="Level" value={level} onChange={setLevel} options={(['Beginner', 'Intermediate', 'Advanced'] as Level[]).map((l) => ({ value: l, label: l }))} />
          <Field label="Wave setting (optional)" value={waveName} onChangeText={setWaveName} placeholder="e.g. Intermediate A-Frames" maxLength={100} />
        </>
      )}
      <Field
        label="Session video link · Flowstate or Surfeye (optional)"
        value={flowstateUrl}
        onChangeText={setFlowstateUrl}
        placeholder="https://…"
        autoCapitalize="none"
        keyboardType="url"
      />
      <View>
        <Legal>Copy a share link from your video provider. Clips are not automatically synced or uploaded to MyLineup.</Legal>
        {clips ? <LinkButton label={`${clips.label} ↗`} url={clips.url} /> : null}
      </View>
      <Field label="How was it?" value={notes} onChangeText={setNotes} placeholder="Your board, your best wave, what you’d try next time…" multiline maxLength={3000} />
      <ErrorText>{error}</ErrorText>
      <Button label={booking ? 'Save memories' : 'Save surf log'} onPress={save} />
    </ScrollView>
  );
}

function Field({ label, style, multiline, ...rest }: { label: string; style?: object } & ComponentProps<typeof TextInput>) {
  return (
    <View style={[{ gap: 6 }, style]}>
      <Text style={kit.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        style={[kit.input, kit.inputText, multiline && { minHeight: 100, paddingTop: 12, textAlignVertical: 'top' }]}
        {...rest}
      />
    </View>
  );
}

const newLogId = () => `log-${Date.now()}`;
const nowIso = () => new Date().toISOString();
