import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Card, Row, Screen, Text } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useMemberMe, usePortalMe } from '@/lib/queries';
import { formatPhone } from '@/shared';
import { spacing, useColors } from '@/theme';

export default function Me() {
  const { signOut } = useAuth();
  const portal = usePortalMe();
  const me = useMemberMe();
  const c = useColors();
  const [leaving, setLeaving] = useState(false);
  const member = portal.data?.member;
  const gymCount = me.data?.memberships.length ?? 0;

  return (
    <Screen edges={['top']}>
      <Text variant="title">Me</Text>

      {member ? (
        <Card style={{ gap: 4 }}>
          <Text variant="heading">{member.fullName}</Text>
          <Text muted>Member number {member.memberNumber}</Text>
          <Text muted>{formatPhone(member.phone)}</Text>
        </Card>
      ) : null}

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Row
          icon="business"
          label={portal.data?.gym.name ?? 'Your gym'}
          detail={gymCount > 1 ? `Change gym (you're a member at ${gymCount})` : portal.data?.gym.phone ? `Call ${formatPhone(portal.data.gym.phone)}` : undefined}
          onPress={gymCount > 1 ? () => router.push('/pick-gym') : undefined}
        />
      </Card>

      <View style={{ flex: 1 }} />

      <Card style={{ padding: 0, overflow: 'hidden', borderColor: c.border }}>
        <Row
          icon="log-out"
          label={leaving ? 'Signing out…' : 'Sign out'}
          detail="You'll need a new code to sign in again"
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
