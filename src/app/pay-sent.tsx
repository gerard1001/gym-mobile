import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Screen, Text } from '@/components/ui';
import { defineStrings, useStrings } from '@/i18n';
import { spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    title: 'Sent to the gym',
    body: "They will check your payment and renew your membership. You'll get a message when it's done. You can see it on Home.",
    back: 'Back to Home',
  },
  fr: {
    title: 'Envoyé à la salle',
    body: "Elle va vérifier votre paiement et renouveler votre abonnement. Vous recevrez un message une fois fait. Vous pouvez le suivre sur l'accueil.",
    back: "Retour à l'accueil",
  },
  rw: {
    title: 'Byoherejwe kuri gym',
    body: 'Bazagenzura ubwishyu bwawe bongere ubunyamuryango bwawe. Uzabona ubutumwa nibirangira. Ushobora kubikurikirana Ahabanza.',
    back: 'Subira Ahabanza',
  },
});

export default function PaySent() {
  const c = useColors();
  const s = useStrings(S);
  return (
    <Screen edges={['bottom']} contentStyle={{ justifyContent: 'center', gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name="checkmark-circle" size={72} color={c.success} />
        <Text variant="title" style={{ textAlign: 'center' }}>
          {s.title}
        </Text>
        <Text muted style={{ textAlign: 'center' }}>
          {s.body}
        </Text>
      </View>
      <Button title={s.back} icon="home" onPress={() => router.dismissTo('/home')} />
    </Screen>
  );
}
