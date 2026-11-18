import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { LanguagePicker } from '@/components/language-picker';
import { Button, Card, Row, Screen, Text } from '@/components/ui';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { money } from '@/lib/format';
import { useMemberMe, usePortalMe } from '@/lib/queries';
import { formatPhone } from '@/shared';
import { spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    title: 'Me',
    number: (n: string) => `Member number ${n}`,
    yourGym: 'Your gym',
    changeGym: (n: number) => `Change gym (you're a member at ${n})`,
    call: (p: string) => `Call ${p}`,
    messages: 'Messages',
    messagesDetail: 'Reminders and answers from the gym',
    language: 'Language',
    signingOut: 'Signing out…',
    signOut: 'Sign out',
    signOutDetail: "You'll need a new code to sign in again",
    credit: 'Your credit',
    creditWhat: 'Money you paid the gym that is not on a membership yet. It is used when you renew.',
    useCredit: 'Renew with it',
  },
  fr: {
    title: 'Moi',
    number: (n: string) => `Numéro de membre ${n}`,
    yourGym: 'Votre salle',
    changeGym: (n: number) => `Changer de salle (vous êtes membre de ${n})`,
    call: (p: string) => `Appeler le ${p}`,
    messages: 'Messages',
    messagesDetail: 'Rappels et réponses de la salle',
    language: 'Langue',
    signingOut: 'Déconnexion…',
    signOut: 'Se déconnecter',
    signOutDetail: 'Il faudra un nouveau code pour vous reconnecter',
    credit: 'Votre crédit',
    creditWhat: "Argent payé à la salle qui n'est pas encore sur un abonnement. Il sert quand vous renouvelez.",
    useCredit: 'Renouveler avec',
  },
  rw: {
    title: 'Njye',
    number: (n: string) => `Nimero y’umunyamuryango ${n}`,
    yourGym: 'Gym yawe',
    changeGym: (n: number) => `Hindura gym (uri umunyamuryango wa ${n})`,
    call: (p: string) => `Hamagara ${p}`,
    messages: 'Ubutumwa',
    messagesDetail: 'Ibibutsa n’ibisubizo bya gym',
    language: 'Ururimi',
    signingOut: 'Birimo gusohoka…',
    signOut: 'Sohoka',
    signOutDetail: 'Uzakenera kode nshya kugira ngo wongere winjire',
    credit: 'Amafaranga ufite kuri gym',
    creditWhat: 'Amafaranga wishyuye gym ataragera ku ifatabuguzi. Akoreshwa igihe wongereye.',
    useCredit: 'Ongera uyakoresheje',
  },
});

export default function Me() {
  const { signOut } = useAuth();
  const s = useStrings(S);
  const portal = usePortalMe();
  const me = useMemberMe();
  const c = useColors();
  const [leaving, setLeaving] = useState(false);
  const member = portal.data?.member;
  const gymPhone = portal.data?.gym.phone;
  const gymCount = me.data?.memberships.length ?? 0;

  return (
    <Screen edges={['top']}>
      <Text variant="title">{s.title}</Text>

      {member ? (
        <Card style={{ gap: 4 }}>
          <Text variant="heading">{member.fullName}</Text>
          <Text muted>{s.number(member.memberNumber)}</Text>
          <Text muted>{formatPhone(member.phone)}</Text>
        </Card>
      ) : null}
      {portal.data ? (
        <Card style={{ gap: spacing.xs }}>
          <Text variant="label" muted>
            {s.credit}
          </Text>
          <Text variant="title" style={{ color: portal.data.credit.available > 0 ? c.success : c.text }}>
            {money(portal.data.credit.available, portal.data.gym.currency)}
          </Text>
          <Text variant="small" muted>
            {s.creditWhat}
          </Text>
          {portal.data.credit.available > 0 && portal.data.canClaim ? (
            <Button title={s.useCredit} icon="refresh" kind="secondary" onPress={() => router.push('/pay')} style={{ marginTop: spacing.xs }} />
          ) : null}
        </Card>
      ) : null}

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Row
          icon="business"
          label={portal.data?.gym.name ?? s.yourGym}
          detail={gymCount > 1 ? s.changeGym(gymCount) : undefined}
          onPress={gymCount > 1 ? () => router.push('/pick-gym') : undefined}
        />
        {gymPhone ? <Row icon="call" label={s.call(formatPhone(gymPhone))} onPress={() => void Linking.openURL(`tel:${gymPhone}`)} /> : null}
        <Row icon="mail" label={s.messages} detail={s.messagesDetail} onPress={() => router.push('/messages')} />
      </Card>

      <View style={{ gap: spacing.xs }}>
        <Text variant="label">{s.language}</Text>
        <LanguagePicker />
      </View>

      <View style={{ flex: 1 }} />

      <Card style={{ padding: 0, overflow: 'hidden', borderColor: c.border }}>
        <Row
          icon="log-out"
          label={leaving ? s.signingOut : s.signOut}
          detail={s.signOutDetail}
          danger
          onPress={
            leaving
              ? undefined
              : () => {
                  setLeaving(true);
                  void signOut();
                }
          }
        />
      </Card>
      <Text variant="small" muted style={{ textAlign: 'center', marginBottom: spacing.sm }}>
        GymPin
      </Text>
    </Screen>
  );
}
