import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Button, Screen, Text } from '@/components/ui';
import { defineStrings, useStrings } from '@/i18n';
import { calendarDate, money } from '@/lib/format';
import { usePortalMe } from '@/lib/queries';
import { spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    title: 'Sent to the gym',
    body: "They will check your payment and renew your membership. You'll get a message when it's done. You can see it on Home.",
    renewed: 'Membership renewed',
    renewedBody: (plan: string, from: string, to: string) => `${plan}: ${from} to ${to}. Paid with your credit.`,
    left: (a: string) => `Credit left: ${a}`,
    back: 'Back to Home',
  },
  fr: {
    title: 'Envoyé à la salle',
    body: "Elle va vérifier votre paiement et renouveler votre abonnement. Vous recevrez un message une fois fait. Vous pouvez le suivre sur l'accueil.",
    renewed: 'Abonnement renouvelé',
    renewedBody: (plan: string, from: string, to: string) => `${plan} : du ${from} au ${to}. Payé avec votre crédit.`,
    left: (a: string) => `Crédit restant : ${a}`,
    back: "Retour à l'accueil",
  },
  rw: {
    title: 'Byoherejwe kuri gym',
    body: 'Bazagenzura ubwishyu bwawe bongere ubunyamuryango bwawe. Uzabona ubutumwa nibirangira. Ushobora kubikurikirana Ahabanza.',
    renewed: 'Ubunyamuryango bwongerewe',
    renewedBody: (plan: string, from: string, to: string) => `${plan}: kuva ${from} kugeza ${to}. Byishyuwe n’amafaranga wari ufite kuri gym.`,
    left: (a: string) => `Asigaye: ${a}`,
    back: 'Subira Ahabanza',
  },
});

/** After "I paid" (waiting for the gym), or after renewing with credit (done at once: `renewed` is set). */
export default function PaySent() {
  const c = useColors();
  const s = useStrings(S);
  const p = useLocalSearchParams<{ renewed?: string; from?: string; to?: string; left?: string }>();
  const currency = usePortalMe().data?.gym.currency ?? 'RWF';
  const left = Number(p.left ?? 0);
  return (
    <Screen edges={['bottom']} contentStyle={{ justifyContent: 'center', gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name="checkmark-circle" size={72} color={c.success} />
        <Text variant="title" style={{ textAlign: 'center' }}>
          {p.renewed ? s.renewed : s.title}
        </Text>
        <Text muted style={{ textAlign: 'center' }}>
          {p.renewed && p.from && p.to ? s.renewedBody(p.renewed, calendarDate(p.from), calendarDate(p.to)) : s.body}
        </Text>
        {p.renewed && left > 0 ? (
          <Text muted style={{ textAlign: 'center' }}>
            {s.left(money(left, currency))}
          </Text>
        ) : null}
      </View>
      <Button title={s.back} icon="home" onPress={() => router.dismissTo('/home')} />
    </Screen>
  );
}
