import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Screen, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { radius, spacing, useColors } from '@/theme';

export default function Welcome() {
  const { chooseMode } = useAuth();
  return (
    <Screen contentStyle={{ justifyContent: 'center', gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Text variant="hero">GymPin</Text>
        <Text muted>Your gym membership, in your pocket.</Text>
      </View>
      <Choice
        icon="person"
        title="I'm a member"
        detail="See if you're paid up, when you expire, and your check-in card."
        onPress={() => chooseMode('member')}
        primary
      />
      <Choice icon="briefcase" title="I work at a gym" detail="Check members in at the door and record payments." onPress={() => chooseMode('staff')} />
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
