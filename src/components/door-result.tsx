import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { calendarDate } from '@/lib/format';
import type { CheckInResponse, DoorListMember } from '@/shared';
import { palette, radius, spacing, TAP, useColors } from '@/theme';
import { Button, Text } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** What the door shows after a scan or a pick. */
export type DoorResult =
  | { kind: 'online'; res: CheckInResponse }
  /** No network: the saved door list decides; staff choose. `member` null = not on the list. */
  | { kind: 'offline'; member: DoorListMember | null; qr?: string; memberId?: string }
  /** Recorded offline (after "Let in" / "Turn away"). */
  | { kind: 'queued'; name: string; letIn: boolean }
  | { kind: 'error'; title: string; message: string };

type Tone = 'go' | 'warn' | 'stop' | 'info';

export function DoorResultView({
  result,
  canOverride,
  busy,
  onDone,
  onOfflineDecision,
  onOverride,
}: {
  result: DoorResult;
  canOverride: boolean;
  busy: boolean;
  onDone: () => void;
  onOfflineDecision: (letIn: boolean) => void;
  onOverride: (reason: string) => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null);
  const v = describe(result);
  const tone = toneColors(v.tone);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.bg, paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: spacing.sm }}>
          <Ionicons name={v.icon} size={64} color={tone.fg} />
          <Text variant="hero" style={{ color: tone.fg, textAlign: 'center' }}>
            {v.title}
          </Text>
        </View>

        {v.name ? (
          <View style={{ alignItems: 'center', gap: spacing.sm }}>
            {v.photoUrl ? (
              <Image source={{ uri: v.photoUrl }} style={styles.photo} contentFit="cover" cachePolicy="disk" />
            ) : (
              <View style={[styles.photo, { backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name="person" size={64} color={tone.fg} />
              </View>
            )}
            <Text variant="title" style={{ color: tone.fg, textAlign: 'center' }}>
              {v.name}
            </Text>
            {v.number ? <Text style={{ color: tone.fg, opacity: 0.85 }}>Member {v.number}</Text> : null}
          </View>
        ) : null}

        {v.message ? (
          <Text variant="heading" style={{ color: tone.fg, textAlign: 'center' }}>
            {v.message}
          </Text>
        ) : null}
        {v.note ? (
          <View style={[styles.note, { backgroundColor: 'rgba(0,0,0,0.15)' }]}>
            <Ionicons name="cloud-offline" size={18} color={tone.fg} />
            <Text style={{ color: tone.fg, flex: 1 }}>{v.note}</Text>
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        {result.kind === 'offline' ? (
          <View style={{ gap: spacing.sm }}>
            {!result.member?.blocked || canOverride ? (
              <Button title={result.member?.blocked ? 'Let in anyway' : 'Let in'} icon="checkmark" kind="secondary" loading={busy} onPress={() => onOfflineDecision(true)} style={styles.big} />
            ) : null}
            <Button title="Turn away" icon="close" kind="secondary" disabled={busy} onPress={() => onOfflineDecision(false)} style={styles.big} />
          </View>
        ) : result.kind === 'online' && result.res.outcome === 'REFUSED' && result.res.canOverride && canOverride ? (
          reason === null ? (
            <View style={{ gap: spacing.sm }}>
              <Button title="Let in anyway" icon="key" kind="secondary" onPress={() => setReason('')} style={styles.big} />
              <Button title="Done" icon="scan" kind="secondary" onPress={onDone} style={styles.big} />
            </View>
          ) : (
            <View style={{ gap: spacing.sm }}>
              <Text style={{ color: tone.fg, fontWeight: '700' }}>Why are you letting them in?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {['Paying today', 'Manager said yes', 'Paid at the desk'].map((r) => (
                  <Button key={r} title={r} kind="secondary" onPress={() => setReason(r)} style={{ flexGrow: 1, minHeight: TAP }} />
                ))}
              </View>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder="Or type a reason"
                placeholderTextColor={c.textMuted}
                style={[styles.reason, { backgroundColor: c.surface, color: c.text }]}
              />
              <Button title="Let in" icon="checkmark" kind="primary" loading={busy} disabled={reason.trim().length < 3} onPress={() => onOverride(reason.trim())} style={styles.big} />
              <Button title="Cancel" kind="secondary" disabled={busy} onPress={() => setReason(null)} />
            </View>
          )
        ) : (
          <Button title="Next" icon="scan" kind="secondary" onPress={onDone} style={styles.big} />
        )}
      </ScrollView>
    </View>
  );
}

function describe(r: DoorResult): { tone: Tone; icon: IconName; title: string; name?: string; number?: string; photoUrl?: string | null; message?: string; note?: string } {
  switch (r.kind) {
    case 'online': {
      const { res } = r;
      const who = { name: res.member.fullName, number: res.member.memberNumber, photoUrl: res.member.photoUrl, message: res.message };
      if (res.outcome === 'REFUSED') return { tone: 'stop', icon: 'close-circle', title: 'Stop', ...who };
      if (res.outcome === 'ALREADY_IN') return { tone: 'info', icon: 'information-circle', title: 'Already in', ...who };
      return { tone: res.warning ? 'warn' : 'go', icon: res.warning ? 'alert-circle' : 'checkmark-circle', title: 'Welcome', ...who };
    }
    case 'offline': {
      const m = r.member;
      const note = 'Offline: from the saved door list. The card is checked when the phone is back online.';
      if (!m) return { tone: 'warn', icon: 'help-circle', title: 'Not on the list', message: 'This card is not on the saved door list. Search by name, or decide yourself.', note };
      const until = m.validUntil ? ` · until ${calendarDate(m.validUntil)}` : '';
      return {
        tone: m.blocked ? 'stop' : m.warning ? 'warn' : 'go',
        icon: m.blocked ? 'close-circle' : m.warning ? 'alert-circle' : 'checkmark-circle',
        title: m.blocked ? 'Stop' : m.warning ? 'Check' : 'OK',
        name: m.fullName,
        number: m.memberNumber,
        photoUrl: m.photoUrl,
        message: `${m.message}${m.blocked ? '' : until}`,
        note,
      };
    }
    case 'queued':
      return {
        tone: r.letIn ? 'go' : 'info',
        icon: r.letIn ? 'checkmark-circle' : 'remove-circle',
        title: r.letIn ? 'Let in' : 'Turned away',
        name: r.name,
        note: 'Saved on this phone. It is sent to the gym when you are back online.',
      };
    case 'error':
      return { tone: 'stop', icon: 'alert-circle', title: r.title, message: r.message };
  }
}

function toneColors(t: Tone) {
  // Strong fills, readable from a distance; text always white.
  switch (t) {
    case 'go':
      return { bg: '#157347', fg: '#ffffff' };
    case 'warn':
      return { bg: '#b35c00', fg: '#ffffff' };
    case 'stop':
      return { bg: '#b42318', fg: '#ffffff' };
    default:
      return { bg: palette.brand[700], fg: '#ffffff' };
  }
}

const styles = StyleSheet.create({
  photo: { width: 140, height: 140, borderRadius: 70 },
  note: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', padding: spacing.sm, borderRadius: radius.sm },
  big: { minHeight: TAP + 12 },
  reason: { minHeight: TAP + 4, borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: 16 },
});
