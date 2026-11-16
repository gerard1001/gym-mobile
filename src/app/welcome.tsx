import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LanguagePicker } from '@/components/language-picker';
import { Screen, Text } from '@/components/ui';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { radius, spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    tagline: 'Your gym membership, in your pocket.',
    member: "I'm a member",
    memberDetail: "See if you're paid up, when you expire, and your check-in card.",
    staff: 'I work at a gym',
    staffDetail: 'Check members in at the door and record payments.',
  },
  fr: {
    tagline: 'Votre abonnement à la salle, dans votre poche.',
    member: 'Je suis membre',
    memberDetail: "Voyez si vous êtes à jour, quand votre abonnement finit, et votre carte d'entrée.",
    staff: 'Je travaille dans une salle',
    staffDetail: "Enregistrez les entrées des membres et les paiements.",
  },
  rw: {
    tagline: "Ubunyamuryango bwawe bwa gym, mu mufuka wawe.",
    member: "Ndi umunyamuryango",
    memberDetail: "Reba niba warishyuye, igihe bizarangirira, n'ikarita yo kwinjira.",
    staff: 'Nkora kuri gym',
    staffDetail: "Andika abinjira ku muryango n'ubwishyu.",
  },
});

export default function Welcome() {
  const { chooseMode } = useAuth();
  const s = useStrings(S);
  return (
    <Screen contentStyle={{ justifyContent: 'center', gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Text variant="hero">GymPin</Text>
        <Text muted>{s.tagline}</Text>
      </View>
      <Choice icon="person" title={s.member} detail={s.memberDetail} onPress={() => chooseMode('member')} primary />
      <Choice icon="briefcase" title={s.staff} detail={s.staffDetail} onPress={() => chooseMode('staff')} />
      <LanguagePicker />
    </Screen>
  );
}

function Choice({
  icon,
  title,
  detail,
  onPress,
  primary,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  detail: string;
  onPress: () => void;
  primary?: boolean;
}) {
  const c = useColors();
  const bg = primary ? c.primary : c.surface;
  const fg = primary ? c.onPrimary : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.choice, { backgroundColor: bg, borderColor: primary ? bg : c.border, opacity: pressed ? 0.85 : 1 }]}
    >
      <Ionicons name={icon} size={36} color={primary ? c.onPrimary : c.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="title" style={{ color: fg }}>
          {title}
        </Text>
        <Text style={{ color: fg, opacity: 0.85 }}>{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={24} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, minHeight: 120 },
});
