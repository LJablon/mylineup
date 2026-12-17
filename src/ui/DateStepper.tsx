import { Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays } from '../lib/engine';
import { formatDate } from '../lib/format';
import { s as kit } from './kit';
import { colors, fonts } from './theme';

/** Day picker: previous/next arrows around the chosen date, bounded by min/max (YYYY-MM-DD). */
export function DateStepper({ value, onChange, min, max, label }: { value: string; onChange: (d: string) => void; min?: string; max?: string; label?: string }) {
  const prev = addDays(value, -1);
  const next = addDays(value, 1);
  const canPrev = !min || prev >= min;
  const canNext = !max || next <= max;
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={kit.label}>{label}</Text> : null}
      <View style={[kit.input, styles.row]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous day" disabled={!canPrev} onPress={() => onChange(prev)} hitSlop={8}>
          <Text style={[styles.arrow, !canPrev && { opacity: 0.3 }]}>‹</Text>
        </Pressable>
        <Text style={styles.value} accessibilityLabel={`${label ?? 'Date'}: ${formatDate(value, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}`}>
          {formatDate(value)}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next day" disabled={!canNext} onPress={() => onChange(next)} hitSlop={8}>
          <Text style={[styles.arrow, !canNext && { opacity: 0.3 }]}>›</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  arrow: { fontSize: 24, color: colors.blue, paddingHorizontal: 4, lineHeight: 28 },
  value: { fontFamily: fonts.medium, fontSize: 14, color: colors.ink },
});
