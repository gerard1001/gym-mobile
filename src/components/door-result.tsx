import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { calendarDate } from '@/lib/format';
import type { CheckInResponse, DoorListMember, DoorView } from '@/shared';
import { defineStrings, useStrings } from '@/i18n';
import { palette, radius, spacing, TAP, useColors } from '@/theme';
import { BackButton, Button, Text } from './ui';

type IconName = ComponentProps<typeof Ionicons>['name'];

const S = defineStrings({
  en: {
    member: (n: string) => `Member ${n}`,
    next: 'Next',
    why: 'Why are you letting them in?',
    reasons: 'Paying today|Manager said yes|Paid at the desk',
    typeReason: 'Or type a reason',
    letIn: 'Let in',
    back: 'Back',
    cancel: 'Cancel',
    letInAnyway: 'Let in anyway',
    turnAway: 'Turn away',
    stop: 'Stop',
    check: 'Check',
    ok: 'OK',
    alreadyIn: 'Already in',
    welcome: 'Welcome',
    notOnList: 'Not on the list',
    notOnListMsg: 'This card is not on the saved door list. Search by name, or decide yourself.',
    offline: 'Offline: from the saved door list. The card is checked when the phone is back online.',
    until: (d: string) => ` · until ${d}`,
    turnedAway: 'Turned away',
    queued: 'Saved on this phone. It is sent to the gym when you are back online.',
  },
  fr: {
    member: (n: string) => `Membre ${n}`,
    next: 'Suivant',
    why: 'Pourquoi le laisser entrer ?',
    reasons: "Paie aujourd'hui|Le manager a dit oui|Payé à l'accueil",
    typeReason: 'Ou écrivez une raison',
    letIn: 'Laisser entrer',
    back: 'Retour',
    cancel: 'Annuler',
    letInAnyway: 'Laisser entrer quand même',
    turnAway: 'Refuser',
    stop: 'Stop',
    check: 'Attention',
    ok: 'OK',
    alreadyIn: 'Déjà entré',
    welcome: 'Bienvenue',
    notOnList: 'Pas sur la liste',
    notOnListMsg: "Cette carte n'est pas sur la liste enregistrée. Cherchez par nom, ou décidez vous-même.",
    offline: 'Hors ligne : depuis la liste enregistrée. La carte est vérifiée quand le téléphone revient en ligne.',
    until: (d: string) => ` · jusqu'au ${d}`,
    turnedAway: 'Refusé',
    queued: "Enregistré sur ce téléphone. Envoyé à la salle dès le retour d'internet.",
  },
  rw: {
    member: (n: string) => `Umunyamuryango ${n}`,
    next: 'Ukurikira',
    why: 'Kuki umwinjiza?',
    reasons: 'Ari bwishyure uyu munsi|Umuyobozi yemeye|Yishyuriye kuri gym',
    typeReason: 'Cyangwa wandike impamvu',
    letIn: 'Mwinjize',
    back: 'Subira inyuma',
    cancel: 'Hagarika',
    letInAnyway: 'Mwinjize uko byagenda kose',
    turnAway: 'Mwangire',
    stop: 'Hagarara',
    check: 'Reba neza',
    ok: 'Ni byiza',
    alreadyIn: 'Yamaze kwinjira',
    welcome: 'Murakaza neza',
    notOnList: 'Ntari ku rutonde',
    notOnListMsg: 'Iyi karita ntiri ku rutonde rwabitswe. Shakisha ukoresheje izina, cyangwa wifatire icyemezo.',
    offline: 'Nta murandasi: biva ku rutonde rwabitswe. Ikarita igenzurwa telefoni nisubirana interineti.',
    until: (d: string) => ` · kugeza ${d}`,
    turnedAway: 'Yangiwe',
    queued: 'Byabitswe kuri iyi telefoni. Bizoherezwa kuri gym interineti nigaruka.',
  },
});
type Str = (typeof S)['en'];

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
  const s = useStrings(S);
  const v = describe(result, s);
  const tone = TONES[resultTone(result)];

  const blocked =
    (result.kind === 'preview' && result.view.blocked) || (result.kind === 'offline' && !!result.member?.blocked) || (result.kind === 'online' && result.res.outcome === 'REFUSED');
  // Online the server says whether this person may be let in anyway; offline only the permission is known.
  const mayOverride =
    canOverride && (result.kind === 'preview' ? result.view.canOverride : result.kind === 'online' ? result.res.canOverride : true);

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.bg, paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.md }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        {/* Wrong person or scanned by mistake: close without recording anything. */}
        {needsDecision(result) && reason === null ? <BackButton label={s.cancel} color={tone.fg} onPress={() => !busy && onDone()} /> : null}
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
            {v.number ? <Text style={{ color: tone.fg, opacity: 0.85 }}>{s.member(v.number)}</Text> : null}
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
          <Button title={s.next} icon="scan" kind="secondary" onPress={onDone} style={styles.big} />
        ) : reason !== null ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={{ color: tone.fg, fontWeight: '700' }}>{s.why}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {s.reasons.split('|').map((r) => (
                <Button key={r} title={r} kind="secondary" onPress={() => setReason(r)} style={{ flexGrow: 1, minHeight: TAP }} />
              ))}
            </View>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder={s.typeReason}
              placeholderTextColor={c.textMuted}
              style={[styles.reason, { backgroundColor: c.surface, color: c.text }]}
            />
            <Button title={s.letIn} icon="checkmark" kind="primary" loading={busy} disabled={reason.trim().length < 3} onPress={() => onLetIn(reason.trim())} style={styles.big} />
            <Button title={s.back} kind="secondary" disabled={busy} onPress={() => setReason(null)} />
          </View>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {!blocked ? (
              <Button title={s.letIn} icon="checkmark-circle" kind="secondary" loading={busy} onPress={() => onLetIn()} style={styles.big} />
            ) : mayOverride ? (
              <Button
                title={s.letInAnyway}
                icon="key"
                kind="secondary"
                disabled={busy}
                // Offline the reason can't be sent; the server notes it as an override.
                onPress={() => (result.kind === 'offline' ? onLetIn('offline') : setReason(''))}
                style={styles.big}
              />
            ) : null}
            <Button title={s.turnAway} icon="close-circle" kind="secondary" disabled={busy} onPress={onTurnAway} style={styles.big} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}


function describe(r: DoorResult, s: Str): {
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
        title: view.blocked ? s.stop : view.warning ? s.check : s.ok,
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
      const title = res.outcome === 'REFUSED' ? s.stop : res.outcome === 'ALREADY_IN' ? s.alreadyIn : s.welcome;
      return { icon: icon(t), title, name: res.member.fullName, number: res.member.memberNumber, photoUrl: res.member.photoUrl, message: res.message };
    }
    case 'offline': {
      const m = r.member;
      if (!m) return { icon: 'help-circle', title: s.notOnList, message: s.notOnListMsg, note: s.offline };
      const until = m.validUntil && !m.blocked ? s.until(calendarDate(m.validUntil)) : '';
      return {
        icon: icon(t),
        title: m.blocked ? s.stop : m.warning ? s.check : s.ok,
        name: m.fullName,
        number: m.memberNumber,
        photoUrl: m.photoUrl,
        message: `${m.message}${until}`,
        note: s.offline,
      };
    }
    case 'decided':
      return {
        icon: r.letIn ? 'checkmark-circle' : 'remove-circle',
        title: r.letIn ? s.letIn : s.turnedAway,
        name: r.name,
        note: r.queued ? s.queued : undefined,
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
