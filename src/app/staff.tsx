import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import { Button, Screen, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { spacing, useColors } from '@/theme';

/** Placeholder until staff sign-in (phase 3). */
export default function Staff() {
  const { chooseMode } = useAuth();
  const c = useColors();
  return (
    <Screen edges={['bottom']} contentStyle={{ justifyContent: 'center', alignItems: 'stretch', gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name="construct" size={48} color={c.primary} />
        <Text variant="title" style={{ textAlign: 'center' }}>
          Staff sign-in is coming soon
        </Text>
        <Text muted style={{ textAlign: 'center' }}>
          For now, use GymPin on the web to check members in and record payments.
        </Text>
      </View>
      <Button title="I'm a member instead" kind="secondary" icon="person" onPress={() => chooseMode('member')} />
    </Screen>
  );
}
