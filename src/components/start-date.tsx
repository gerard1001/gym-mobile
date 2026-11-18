import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { calendarDate, fromCalendarDate, toCalendarDate } from '@/lib/format';
import { defineStrings, useStrings } from '@/i18n';
import type { TakenRange } from '@/shared';
import { radius, spacing, TAP, useColors } from '@/theme';
import { Button, Text } from './ui';

const S = defineStrings({
  en: {
    starts: 'When should it start?',
    afterCurrent: 'After my current one',
    afterCurrentHint: (d: string) => `Starts ${d}`,
    pickDay: 'Choose a day',
    change: 'Change',
    youHave: 'You already have',
    range: (plan: string, from: string, to: string) => `${plan}: ${from} – ${to}`,
    taken: 'That day is inside a membership you already have. Memberships can’t overlap.',
    useFree: (d: string) => `Start on ${d}`,
    done: 'Done',
  },
  fr: {
    starts: 'Quand doit-il commencer ?',
    afterCurrent: 'Après mon abonnement actuel',
    afterCurrentHint: (d: string) => `Commence le ${d}`,
    pickDay: 'Choisir un jour',
    change: 'Changer',
    youHave: 'Vous avez déjà',
    range: (plan: string, from: string, to: string) => `${plan} : ${from} – ${to}`,
    taken: 'Ce jour est dans un abonnement que vous avez déjà. Les abonnements ne peuvent pas se chevaucher.',
    useFree: (d: string) => `Commencer le ${d}`,
    done: 'OK',
  },
  rw: {
    starts: 'Rizatangira ryari?',
    afterCurrent: 'Nyuma y’iryo mfite ubu',
    afterCurrentHint: (d: string) => `Ritangira ${d}`,
    pickDay: 'Hitamo umunsi',
    change: 'Hindura',
    youHave: 'Usanzwe ufite',
    range: (plan: string, from: string, to: string) => `${plan}: ${from} – ${to}`,
    taken: 'Uwo munsi uri mu ifatabuguzi usanzwe ufite. Amafatabuguzi ntashobora kugongana.',
    useFree: (d: string) => `Tangira ${d}`,
    done: 'Byarangiye',
  },
});

/** The range a day falls in, if any. */
export function takenOn(day: string, ranges: TakenRange[]) {
  return ranges.find((r) => r.startDate <= day && day <= r.endDate) ?? null;
}

/**
 * Start of a membership the member pays for: after the current one (null) or a chosen day
 * (today … latest). Native pickers can't grey days out, so the taken ranges are listed and a day
 * inside one is flagged at once, with the first free day offered.
 */
export function StartDate({
  value,
  onChange,
  defaultStart,
  ranges,
  firstFree,
  latest,
  error,
}: {
  value: string | null;
  onChange: (d: string | null) => void;
  /** Where "after my current one" lands (from the preview without a date). */
  defaultStart: string | null;
  ranges: TakenRange[];
  firstFree: string | null;
  latest: string | null;
  /** From the server (400 / 409), shown under the choice. */
  error?: string | null;
}) {
  const c = useColors();
  const s = useStrings(S);
  const [iosOpen, setIosOpen] = useState(false);
  const today = toCalendarDate(new Date());
  const max = latest ? fromCalendarDate(latest) : undefined;
  const clash = value ? takenOn(value, ranges) : null;

  const open = () => {
    const current = fromCalendarDate(value ?? firstFree ?? today);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate: fromCalendarDate(today),
        maximumDate: max,
        onChange: (e, d) => {
          if (e.type === 'set' && d) onChange(toCalendarDate(d));
        },
      });
    } else {
      if (!value) onChange(toCalendarDate(current));
      setIosOpen(true);
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="label">{s.starts}</Text>
      <Option
        selected={value === null}
        icon="play-skip-forward"
        title={s.afterCurrent}
        detail={defaultStart ? s.afterCurrentHint(calendarDate(defaultStart)) : undefined}
        onPress={() => {
          setIosOpen(false);
          onChange(null);
        }}
      />
      <Option
        selected={value !== null}
        icon="calendar"
        title={value ? calendarDate(value) : s.pickDay}
        detail={value ? s.change : undefined}
        onPress={open}
      />

      {Platform.OS === 'ios' && iosOpen && value ? (
        <View style={[styles.iosBox, { backgroundColor: c.surface, borderColor: c.border }]}>
          <DateTimePicker
            value={fromCalendarDate(value)}
            mode="date"
            display="inline"
            minimumDate={fromCalendarDate(today)}
            maximumDate={max}
            onChange={(_e, d) => d && onChange(toCalendarDate(d))}
          />
          <Button title={s.done} kind="secondary" onPress={() => setIosOpen(false)} />
        </View>
      ) : null}

      {ranges.length > 0 ? (
        <View style={{ gap: 2 }}>
          <Text variant="small" muted>
            {s.youHave}
          </Text>
          {ranges.map((r) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <View style={[styles.dot, { backgroundColor: c.textMuted }]} />
              <Text variant="small" muted style={{ flex: 1 }}>
                {s.range(r.planName, calendarDate(r.startDate), calendarDate(r.endDate))}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {clash || error ? (
        <View style={{ gap: spacing.xs }}>
          <Text variant="small" style={{ color: c.danger }}>
            {clash ? s.taken : error}
          </Text>
          {firstFree && value !== firstFree ? (
            <Button title={s.useFree(calendarDate(firstFree))} kind="secondary" icon="calendar" onPress={() => onChange(firstFree)} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Option({ selected, icon, title, detail, onPress }: { selected: boolean; icon: 'calendar' | 'play-skip-forward'; title: string; detail?: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.option, { borderColor: selected ? c.primary : c.border, backgroundColor: c.surface }]}
    >
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? c.primary : c.textMuted} />
      <Ionicons name={icon} size={18} color={c.textMuted} />
      <Text style={{ flex: 1, fontWeight: '600' }}>{title}</Text>
      {detail ? (
        <Text variant="small" muted>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { minHeight: TAP, borderRadius: radius.md, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  iosBox: { borderRadius: radius.md, borderWidth: 1, padding: spacing.sm, gap: spacing.sm },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
