import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl, Switch, View } from 'react-native';
import { Button, Card, ErrorBox, Notice, Row, Screen, Text } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { LanguagePicker } from '@/components/language-picker';
import { defineStrings, pick, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useDoor } from '@/lib/door';
import { dayTime, timeAgo } from '@/lib/format';
import { staffKeys, useStaffMe } from '@/lib/queries';
import { useDoorSoundsSetting } from '@/lib/sounds';
import type { MeResponse } from '@/shared';
import { spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    INVALID_CODE: 'Card did not check out',
    TOO_OLD: 'Too old to record',
    NOT_FOUND: 'Member not found',
    ARCHIVED: 'Member archived',
    notSent: 'Some door scans are not sent yet. Connect to the internet, tap "Send now", then switch.',
    title: 'More',
    roleAt: (role: string, gym: string) => `${role} at ${gym}`,
    noGym: 'no gym',
    door: 'Door',
    allSent: 'All door scans are sent.',
    waiting: (n: number) => (n === 1 ? '1 door scan is waiting to be sent.' : `${n} door scans are waiting to be sent.`),
    lastSent: (ago: string) => `Last sent ${ago}`,
    listInfo: (n: number, ago: string) => `Door list: ${n} members, updated ${ago}`,
    sounds: 'Door sounds',
    soundsHint: 'Ding = OK, two beeps = check, buzz = stop',
    sendNow: 'Send now',
    updateList: 'Update list',
    needsLook: 'Needs a look',
    needsLookHint: 'These offline scans could not be recorded. Check with the member, then remove them from the list.',
    wasLetIn: 'was let in',
    wasTurnedAway: 'was turned away',
    remove: 'Remove',
    gym: 'Gym',
    changeGym: (n: number) => `Change gym (${n})`,
    switching: 'Switching gym…',
    language: 'Language',
    unsent: (n: number) => (n === 1 ? '1 door scan has not been sent. Signing out deletes it.' : `${n} door scans have not been sent. Signing out deletes them.`),
    outAnyway: 'Sign out anyway',
    stay: 'Keep them, stay signed in',
    signOut: 'Sign out',
    signOutDetail: 'Removes the door list from this phone',
    OWNER: 'Owner',
    ADMIN: 'Manager',
    RECEPTIONIST: 'Receptionist',
    TRAINER: 'Trainer',
    staff: 'Staff',
  },
  fr: {
    INVALID_CODE: "La carte n'a pas été validée",
    TOO_OLD: 'Trop ancien pour être enregistré',
    NOT_FOUND: 'Membre introuvable',
    ARCHIVED: 'Membre archivé',
    notSent: "Des passages ne sont pas encore envoyés. Connectez-vous à internet, touchez « Envoyer », puis changez.",
    title: 'Plus',
    roleAt: (role: string, gym: string) => `${role} à ${gym}`,
    noGym: 'aucune salle',
    door: 'Entrée',
    allSent: 'Tous les passages sont envoyés.',
    waiting: (n: number) => (n === 1 ? '1 passage attend d’être envoyé.' : `${n} passages attendent d’être envoyés.`),
    lastSent: (ago: string) => `Dernier envoi ${ago}`,
    listInfo: (n: number, ago: string) => `Liste : ${n} membres, mise à jour ${ago}`,
    sounds: "Sons de l'entrée",
    soundsHint: 'Ding = OK, deux bips = attention, buzz = stop',
    sendNow: 'Envoyer',
    updateList: 'Mettre à jour',
    needsLook: 'À vérifier',
    needsLookHint: "Ces passages hors ligne n'ont pas pu être enregistrés. Vérifiez avec le membre, puis retirez-les de la liste.",
    wasLetIn: 'est entré',
    wasTurnedAway: 'a été refusé',
    remove: 'Retirer',
    gym: 'Salle',
    changeGym: (n: number) => `Changer de salle (${n})`,
    switching: 'Changement de salle…',
    language: 'Langue',
    unsent: (n: number) => (n === 1 ? "1 passage n'a pas été envoyé. Se déconnecter le supprime." : `${n} passages n'ont pas été envoyés. Se déconnecter les supprime.`),
    outAnyway: 'Se déconnecter quand même',
    stay: 'Les garder, rester connecté',
    signOut: 'Se déconnecter',
    signOutDetail: "Supprime la liste de l'entrée de ce téléphone",
    OWNER: 'Propriétaire',
    ADMIN: 'Gérant',
    RECEPTIONIST: 'Réceptionniste',
    TRAINER: 'Coach',
    staff: 'Personnel',
  },
  rw: {
    INVALID_CODE: 'Ikarita ntiyemejwe',
    TOO_OLD: 'Bishaje cyane ngo byandikwe',
    NOT_FOUND: 'Umunyamuryango ntabonetse',
    ARCHIVED: 'Umunyamuryango yashyizwe mu bubiko',
    notSent: 'Hari abinjiye batoherejwe. Fungura interineti, ukande "Ohereza ubu", hanyuma uhindure.',
    title: 'Ibindi',
    roleAt: (role: string, gym: string) => `${role} kuri ${gym}`,
    noGym: 'nta gym',
    door: 'Umuryango',
    allSent: 'Abinjiye bose boherejwe.',
    waiting: (n: number) => `Abinjiye ${n} bategereje koherezwa.`,
    lastSent: (ago: string) => `Byoherejwe ${ago}`,
    listInfo: (n: number, ago: string) => `Urutonde: abanyamuryango ${n}, rwavuguruwe ${ago}`,
    sounds: 'Amajwi yo ku muryango',
    soundsHint: 'Ding = ni byiza, bipe ebyiri = reba neza, buzz = hagarara',
    sendNow: 'Ohereza ubu',
    updateList: 'Vugurura urutonde',
    needsLook: 'Bikeneye kurebwa',
    needsLookHint: 'Aba binjiye nta murandasi ntibyashoboye kwandikwa. Baza umunyamuryango, hanyuma ubakure ku rutonde.',
    wasLetIn: 'yinjiye',
    wasTurnedAway: 'yangiwe',
    remove: 'Kuraho',
    gym: 'Gym',
    changeGym: (n: number) => `Hindura gym (${n})`,
    switching: 'Birimo guhindura gym…',
    language: 'Ururimi',
    unsent: (n: number) => `Abinjiye ${n} ntibaroherezwa. Gusohoka bizabasiba.`,
    outAnyway: 'Sohoka uko byagenda kose',
    stay: 'Bibike, guma winjiye',
    signOut: 'Sohoka',
    signOutDetail: 'Bikuraho urutonde rw’umuryango kuri iyi telefoni',
    OWNER: 'Nyiri gym',
    ADMIN: 'Umuyobozi',
    RECEPTIONIST: 'Umwakiri',
    TRAINER: 'Umutoza',
    staff: 'Umukozi',
  },
});
type Str = (typeof S)['en'];
const PROBLEM_KEYS = new Set(['INVALID_CODE', 'TOO_OLD', 'NOT_FOUND', 'ARCHIVED']);

export default function More() {
  const me = useStaffMe();
  const door = useDoor();
  const { signOut } = useAuth();
  const qc = useQueryClient();
  const c = useColors();
  const [confirmOut, setConfirmOut] = useState(false);
  const [showGyms, setShowGyms] = useState(false);
  const [sounds, setSounds] = useDoorSoundsSetting();
  const s = useStrings(S);

  const switchGym = useMutation({
    mutationFn: async (tenantId: string) => {
      // Scans belong to the gym they were made at: send them first.
      if ((await door.sync()) > 0) throw new Error(pick(S).notSent);
      await api('/auth/switch-tenant', { body: { tenantId } });
      const fresh = await api<MeResponse>('/auth/me');
      qc.clear();
      qc.setQueryData(staffKeys.me, fresh);
      await door.resetForNewGym();
    },
    onSuccess: () => setShowGyms(false),
  });

  const data = me.data;

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={() => void me.refetch()} />}>
      <Text variant="title">{s.title}</Text>

      {data ? (
        <Card style={{ gap: 4 }}>
          <Text variant="heading">{data.user.fullName}</Text>
          <Text muted>
            {s.roleAt(roleLabel(data.role, s), data.tenant?.name ?? s.noGym)}
            {data.branch ? ` · ${data.branch.name}` : ''}
          </Text>
          <Text variant="small" muted>
            {data.user.email}
          </Text>
        </Card>
      ) : me.error ? (
        <ErrorBox message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
      ) : null}

      {/* Door sync */}
      <View style={{ gap: spacing.sm }}>
        <Text variant="heading">{s.door}</Text>
        <Card style={{ gap: spacing.sm }}>
          <Text>
            {door.queue.length === 0 ? s.allSent : s.waiting(door.queue.length)}
          </Text>
          {door.lastSyncAt ? (
            <Text variant="small" muted>
              {s.lastSent(timeAgo(door.lastSyncAt))}
            </Text>
          ) : null}
          {door.list ? (
            <Text variant="small" muted>
              {s.listInfo(door.list.members.length, timeAgo(Date.parse(door.list.generatedAt)))}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 }}>
            <Ionicons name={sounds ? 'volume-high' : 'volume-mute'} size={22} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>{s.sounds}</Text>
              <Text variant="small" muted>
                {s.soundsHint}
              </Text>
            </View>
            <Switch value={sounds} onValueChange={setSounds} accessibilityLabel={s.sounds} trackColor={{ true: c.primary }} />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title={s.sendNow} icon="cloud-upload" kind="secondary" loading={door.syncing} disabled={!door.queue.length} onPress={() => void door.sync()} style={{ flex: 1 }} />
            <Button title={s.updateList} icon="refresh" kind="secondary" onPress={() => void door.refreshList()} style={{ flex: 1 }} />
          </View>
        </Card>
      </View>

      {door.problems.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="heading">{s.needsLook}</Text>
          <Text variant="small" muted>
            {s.needsLookHint}
          </Text>
          {door.problems.map((p) => (
            <Card key={p.scan.id} style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Ionicons name="alert-circle" size={22} color={c.danger} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700' }}>{p.scan.name}</Text>
                  <Text variant="small" muted>
                    {dayTime(p.scan.scannedAt)} · {p.scan.letIn ? s.wasLetIn : s.wasTurnedAway}
                  </Text>
                </View>
              </View>
              <Text style={{ color: c.danger, fontWeight: '600' }}>{PROBLEM_KEYS.has(p.result) ? (s[p.result as 'INVALID_CODE'] as string) : p.result}</Text>
              <Text muted>{p.message}</Text>
              <Button title={s.remove} kind="ghost" icon="checkmark" onPress={() => void door.dismissProblem(p.scan.id)} />
            </Card>
          ))}
        </View>
      ) : null}

      {/* Gyms */}
      {data && data.gyms.length > 1 ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Row icon="business" label={data.tenant?.name ?? s.gym} detail={s.changeGym(data.gyms.length)} onPress={() => setShowGyms((v) => !v)} />
          {showGyms
            ? data.gyms
                .filter((g) => g.id !== data.tenant?.id)
                .map((g) => <Row key={g.id} icon="swap-horizontal" label={g.name} detail={roleLabel(g.role, s)} onPress={() => switchGym.mutate(g.id)} />)
            : null}
        </Card>
      ) : null}
      {switchGym.isPending ? <Notice icon="sync">{s.switching}</Notice> : null}
      {switchGym.error ? <ErrorBox message={switchGym.error instanceof Error && !('code' in switchGym.error) ? switchGym.error.message : errorMessage(switchGym.error)} /> : null}

      <View style={{ gap: spacing.xs }}>
        <Text variant="label">{s.language}</Text>
        <LanguagePicker />
      </View>

      <View style={{ flex: 1 }} />

      {confirmOut ? (
        <Card style={{ gap: spacing.sm, borderColor: c.danger }}>
          <Text style={{ fontWeight: '700' }}>
            {s.unsent(door.queue.length)}
          </Text>
          <Button title={s.outAnyway} kind="danger" icon="log-out" onPress={() => void signOut()} />
          <Button title={s.stay} kind="secondary" onPress={() => setConfirmOut(false)} />
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Row
            icon="log-out"
            label={s.signOut}
            detail={s.signOutDetail}
            danger
            onPress={async () => {
              if ((await door.sync()) > 0) setConfirmOut(true);
              else void signOut();
            }}
          />
        </Card>
      )}
    </Screen>
  );
}

function roleLabel(role: string | null, s: Str): string {
  if (role === 'OWNER' || role === 'ADMIN' || role === 'RECEPTIONIST' || role === 'TRAINER') return s[role];
  return s.staff;
}
