import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Screen, Text } from '@/components/ui';
import { spacing, useColors } from '@/theme';

export default function PaySent() {
  const c = useColors();
  return (
    <Screen edges={['bottom']} contentStyle={{ justifyContent: 'center', gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name="checkmark-circle" size={72} color={c.success} />
        <Text variant="title" style={{ textAlign: 'center' }}>
          Sent to the gym
        </Text>
        <Text muted style={{ textAlign: 'center' }}>
          They will check your payment and renew your membership. You'll get a message when it's done. You can see it on Home.
        </Text>
      </View>
      <Button title="Back to Home" icon="home" onPress={() => router.dismissTo('/home')} />
    </Screen>
  );
}
