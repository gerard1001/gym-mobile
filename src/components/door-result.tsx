import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { calendarDate } from '@/lib/format';
import type { CheckInResponse, DoorListMember, DoorView } from '@/shared';
import { palette, radius, spacing, TAP, useColors } from '@/theme';
import { Button, Text } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type DoorTarget = { qr: string } | { memberId: string };

/** What the door shows after a scan or a pick. */
export type DoorResult =
  /** Online status, nothing recorded yet: staff decide (search picks, amber and red scans). */
  | { kind: 'preview'; view: DoorView; target: DoorTarget }
  /** Recorded online. */
  | { kind: 'online'; res: CheckInResponse }
  /** No network: the saved door list decides; staff choose. `member` null = not on the list. */
  | { kind: 'offline'; member: DoorListMember | null; target: DoorTarget }
  /** After "Let in" / "Turn away" when it could not (or need not) be recorded online now. */
  | { kind: 'decided'; name: string; letIn: boolean; queued: boolean }
  | { kind: 'error'; title: string; message: string };

export type Tone = 'go' | 'warn' | 'stop' | 'info';

/** Colour of a result (also picks the sound). */
export function resultTone(r: DoorResult): Tone {
  switch (r.kind) {
    case 'preview':
      return r.view.blocked ? 'stop' : r.view.warning ? 'warn' : 'go';
    case 'online':
      return r.res.outcome === 'REFUSED' ? 'stop' : r.res.outcome === 'ALREADY_IN' ? 'info' : r.res.warning ? 'warn' : 'go';
    case 'offline':
      return !r.member ? 'warn' : r.member.blocked ? 'stop' : r.member.warning ? 'warn' : 'go';
    case 'decided':
      return r.letIn ? 'go' : 'info';
    case 'error':
      return 'stop';
  }
}

/** Results where staff still have to choose. */
export const needsDecision = (r: DoorResult) => r.kind === 'preview' || r.kind === 'offline' || (r.kind === 'online' && r.res.outcome === 'REFUSED');

export function DoorResultView({
  result,
  canOverride,
  busy,
  onDone,
  onLetIn,
  onTurnAway,
}: {
  result: DoorResult;
  /** This staff member has attendance.override. */
  canOverride: boolean;
  busy: boolean;
  onDone: () => void;
  /** reason: letting in someone the rules block. */
  onLetIn: (reason?: string) => void;
  onTurnAway: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null);
  const v = describe(result);
  const tone = TONES[resultTone(result)];

  const blocked =
    (result.kind === 'preview' && result.view.blocked) || (result.kind === 'offline' && !!result.member?.blocked) || (result.kind === 'online' && result.res.outcome === 'REFUSED');
  // Online the server says whether this person may be let in anyway; offline only the permission is known.
  const mayOverride =
    canOverride && (result.kind === 'preview' ? result.view.canOverride : result.kind === 'online' ? result.res.canOverride : true);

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
            ) : v.number ? (
              <View style={[styles.photo, { backgroundColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name="person" size={64} color={tone.fg} />
              </View>
            ) : null}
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
            <Ionicons name={v.noteIcon ?? 'cloud-offline'} size={18} color={tone.fg} />
            <Text style={{ color: tone.fg, flex: 1 }}>{v.note}</Text>
          </View>
        ) : null}

        <View style={{ flex: 1 }} />

        {!needsDecision(result) ? (
          <Button title="Next" icon="scan" kind="secondary" onPress={onDone} style={styles.big} />
        ) : reason !== null ? (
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
            <Button title="Let in" icon="checkmark" kind="primary" loading={busy} disabled={reason.trim().length < 3} onPress={() => onLetIn(reason.trim())} style={styles.big} />
            <Button title="Back" kind="secondary" disabled={busy} onPress={() => setReason(null)} />
          </View>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {!blocked ? (
              <Button title="Let in" icon="checkmark-circle" kind="secondary" loading={busy} onPress={() => onLetIn()} style={styles.big} />
            ) : mayOverride ? (
              <Button
                title="Let in anyway"
                icon="key"
                kind="secondary"
                disabled={busy}
                // Offline the reason can't be sent; the server notes it as an override.
                onPress={() => (result.kind === 'offline' ? onLetIn('offline') : setReason(''))}
                style={styles.big}
              />
            ) : null}
            <Button title="Turn away" icon="close-circle" kind="secondary" disabled={busy} onPress={onTurnAway} style={styles.big} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const OFFLINE_NOTE = 'Offline: from the saved door list. The card is checked when the phone is back online.';

function describe(r: DoorResult): {
  icon: IconName;
  title: string;
  name?: string;
  number?: string;
  photoUrl?: string | null;
  message?: string;
  note?: string;
  noteIcon?: IconName;
} {
  const icon = (t: Tone): IconName => (t === 'go' ? 'checkmark-circle' : t === 'warn' ? 'alert-circle' : t === 'stop' ? 'close-circle' : 'information-circle');
  const t = resultTone(r);
  switch (r.kind) {
    case 'preview': {
      const { view } = r;
      return {
        icon: icon(t),
        title: view.blocked ? 'Stop' : view.warning ? 'Check' : 'OK',
        name: view.member.fullName,
        number: view.member.memberNumber,
        photoUrl: view.member.photoUrl,
        message: view.message,
        note: view.opening.message ?? undefined,
        noteIcon: 'time',
      };
    }
    case 'online': {
      const { res } = r;
      const title = res.outcome === 'REFUSED' ? 'Stop' : res.outcome === 'ALREADY_IN' ? 'Already in' : 'Welcome';
      return { icon: icon(t), title, name: res.member.fullName, number: res.member.memberNumber, photoUrl: res.member.photoUrl, message: res.message };
    }
    case 'offline': {
      const m = r.member;
      if (!m) return { icon: 'help-circle', title: 'Not on the list', message: 'This card is not on the saved door list. Search by name, or decide yourself.', note: OFFLINE_NOTE };
      const until = m.validUntil && !m.blocked ? ` · until ${calendarDate(m.validUntil)}` : '';
      return {
        icon: icon(t),
        title: m.blocked ? 'Stop' : m.warning ? 'Check' : 'OK',
        name: m.fullName,
        number: m.memberNumber,
        photoUrl: m.photoUrl,
        message: `${m.message}${until}`,
        note: OFFLINE_NOTE,
      };
    }
    case 'decided':
      return {
        icon: r.letIn ? 'checkmark-circle' : 'remove-circle',
        title: r.letIn ? 'Let in' : 'Turned away',
        name: r.name,
        note: r.queued ? 'Saved on this phone. It is sent to the gym when you are back online.' : undefined,
      };
    case 'error':
      return { icon: 'alert-circle', title: r.title, message: r.message };
  }
}

// Strong fills, readable from a distance; text always white.
const TONES: Record<Tone, { bg: string; fg: string }> = {
  go: { bg: '#157347', fg: '#ffffff' },
  warn: { bg: '#b35c00', fg: '#ffffff' },
  stop: { bg: '#b42318', fg: '#ffffff' },
  info: { bg: palette.brand[700], fg: '#ffffff' },
};

const styles = StyleSheet.create({
  photo: { width: 140, height: 140, borderRadius: 70 },
  note: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', padding: spacing.sm, borderRadius: radius.sm },
  big: { minHeight: TAP + 12 },
  reason: { minHeight: TAP + 4, borderRadius: radius.md, paddingHorizontal: spacing.md, fontSize: 16 },
});
