import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Platform, View } from 'react-native';
import { instantDate, clock } from '@/lib/format';
import { defineStrings, useStrings } from '@/i18n';
import { spacing, useColors } from '@/theme';
import { Button, Text } from './ui';

const S = defineStrings({
  en: { when: 'When did you pay?', hint: 'Use the time in your payment message.' },
  fr: { when: 'Quand avez-vous payé ?', hint: "Utilisez l'heure de votre message de paiement." },
  rw: { when: 'Wishyuye ryari?', hint: 'Koresha isaha iri mu butumwa bw’ubwishyu.' },
});

/** Date + time of the payment (from the MoMo / bank message). Never in the future, at most 30 days back. */
export function WhenPaid({ value, onChange, error }: { value: Date; onChange: (d: Date) => void; error?: string }) {
  const c = useColors();
  const s = useStrings(S);
  const now = new Date();
  const min = new Date(now.getTime() - 30 * 24 * 3600_000);

  const pick = (mode: 'date' | 'time') =>
    DateTimePickerAndroid.open({
      value,
      mode,
      is24Hour: true,
      maximumDate: now,
      minimumDate: min,
      onChange: (e: DateTimePickerEvent, d?: Date) => {
        if (e.type === 'set' && d) onChange(d);
      },
    });

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="label">{s.when}</Text>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          value={value}
          mode="datetime"
          display="compact"
          maximumDate={now}
          minimumDate={min}
          onChange={(_e, d) => d && onChange(d)}
          style={{ alignSelf: 'flex-start' }}
        />
      ) : (
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button title={instantDate(value.toISOString())} kind="secondary" icon="calendar" onPress={() => pick('date')} style={{ flex: 3 }} />
          <Button title={clock(value.toISOString())} kind="secondary" icon="time" onPress={() => pick('time')} style={{ flex: 2 }} />
        </View>
      )}
      <Text variant="small" style={{ color: error ? c.danger : c.textMuted }}>
        {error ?? s.hint}
      </Text>
    </View>
  );
}
