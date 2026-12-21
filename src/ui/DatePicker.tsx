import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { addDays, isoDay } from '../lib/engine';
import { formatDate } from '../lib/format';
import { s as kit } from './kit';
import { colors, fonts } from './theme';

const longDate = (day: string) => formatDate(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface CalendarProps {
  value: string;
  onChange: (d: string) => void;
  min?: string;
  max?: string;
}

/** Date field that opens a month calendar, bounded by min/max (YYYY-MM-DD). */
export function DatePicker({ label, ...calendar }: CalendarProps & { label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={kit.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${longDate(calendar.value)}`} onPress={() => setOpen(true)} style={[kit.input, kit.selectBox]}>
        <Text style={kit.inputText} numberOfLines={1}>
          {formatDate(calendar.value)}
        </Text>
        <CalendarIcon />
      </Pressable>
      {open ? <CalendarSheet {...calendar} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

/** Bottom sheet with a month grid. Mount it to open; it starts on the month of `value`. */
export function CalendarSheet({ value, onChange, min, max, onClose }: CalendarProps & { onClose: () => void }) {
  const [first, setFirst] = useState(`${value.slice(0, 7)}-01`);
  const month = first.slice(0, 7);
  const lastOfPrev = addDays(first, -1);
  const firstOfNext = `${addDays(first, 31).slice(0, 7)}-01`;
  const today = isoDay(new Date());
  const gridStart = addDays(first, -new Date(`${first}T12:00:00Z`).getUTCDay());
  // Always six weeks, so the sheet keeps its height from month to month.
  const weeks = [0, 1, 2, 3, 4, 5].map((w) => WEEKDAYS.map((_, d) => addDays(gridStart, w * 7 + d)));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={kit.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close calendar" />
        <View style={[kit.optionSheet, { maxHeight: '100%' }]}>
          <View style={styles.head}>
            <MonthButton label="‹" a11y="Previous month" disabled={!!min && lastOfPrev < min} onPress={() => setFirst(`${lastOfPrev.slice(0, 7)}-01`)} />
            <Text style={styles.month} accessibilityLiveRegion="polite">
              {formatDate(first, { month: 'long', year: 'numeric' })}
            </Text>
            <MonthButton label="›" a11y="Next month" disabled={!!max && firstOfNext > max} onPress={() => setFirst(firstOfNext)} />
          </View>
          <View style={styles.week}>
            {WEEKDAYS.map((d, i) => (
              <Text key={i} style={styles.weekday}>
                {d}
              </Text>
            ))}
          </View>
          {weeks.map((week) => (
            <View key={week[0]} style={styles.week}>
              {week.map((d) => {
                if (!d.startsWith(month)) return <View key={d} style={styles.cell} />;
                const selected = d === value;
                const disabled = (!!min && d < min) || (!!max && d > max);
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityLabel={longDate(d)}
                    accessibilityState={{ selected, disabled }}
                    disabled={disabled}
                    onPress={() => {
                      onChange(d);
                      onClose();
                    }}
                    style={styles.cell}
                  >
                    <View style={[styles.day, d === today && styles.today, selected && styles.selected, disabled && { opacity: 0.35 }]}>
                      <Text style={[styles.dayText, selected && { color: colors.white, fontFamily: fonts.bold }]}>{Number(d.slice(-2))}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </Modal>
  );
}

export function CalendarIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.blue} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4" />
    </Svg>
  );
}

function MonthButton({ label, a11y, disabled, onPress }: { label: string; a11y: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} style={[styles.monthButton, disabled && { opacity: 0.3 }]}>
      <Text style={styles.arrow}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  month: { fontFamily: fonts.bold, fontSize: 17, color: colors.ink },
  monthButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 26, lineHeight: 30, color: colors.blue },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 11, color: colors.muted, paddingVertical: 6 },
  cell: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: colors.blue },
  selected: { backgroundColor: colors.blue },
  dayText: { fontFamily: fonts.regular, fontSize: 16, color: colors.ink },
});
