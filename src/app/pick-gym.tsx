import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { StatusBadge } from '@/components/status';
import { Button, ErrorBox, Loading, Screen, Text } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { daysLeftLabel } from '@/lib/format';
import { keys, useMemberMe } from '@/lib/queries';
import type { MemberMembership } from '@/shared';
import { radius, spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    intro: 'You are a member at more than one gym. Which one do you want to see? You can change this later under Me.',
    none: 'This number is not a member at any gym any more. Ask your gym to add you again.',
    signOut: 'Sign out',
  },
  fr: {
    intro: "Vous êtes membre de plusieurs salles. Laquelle voulez-vous voir ? Vous pourrez changer plus tard dans Moi.",
    none: "Ce numéro n'est plus membre d'aucune salle. Demandez à votre salle de vous ajouter à nouveau.",
    signOut: 'Se déconnecter',
  },
  rw: {
    intro: 'Uri umunyamuryango wa gym zirenze imwe. Ni iyihe ushaka kureba? Uzahindura nyuma muri Njye.',
    none: 'Iyi nimero ntikiri iy’umunyamuryango wa gym n’imwe. Saba gym yawe ikongere ikwandike.',
    signOut: 'Sohoka',
  },
});

export default function PickGym() {
  const { selectGym, memberId, signOut } = useAuth();
  const s = useStrings(S);
  const me = useMemberMe();
  const qc = useQueryClient();
  const choose = useMutation({
    mutationFn: (id: string) => selectGym(id),
    onSuccess: (data) => {
      qc.setQueryData(keys.memberMe, data);
      router.replace('/home');
    },
  });

  if (me.isPending) return <Loading />;

  return (
    <Screen edges={['bottom']} refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={() => void me.refetch()} />}>
      <Text muted>{s.intro}</Text>

      {me.error && !me.data ? <ErrorBox message={errorMessage(me.error)} onRetry={() => me.refetch()} /> : null}
      {choose.error ? <ErrorBox message={errorMessage(choose.error)} /> : null}

      {me.data?.memberships.map((m) => (
        <GymOption
          key={m.memberId}
          m={m}
          current={m.memberId === memberId}
          busy={choose.isPending && choose.variables === m.memberId}
          disabled={choose.isPending}
          onPress={() => choose.mutate(m.memberId)}
        />
      ))}

      {me.data && me.data.memberships.length === 0 ? (
        <View style={{ gap: spacing.md }}>
          <Text>{s.none}</Text>
          <Button title={s.signOut} kind="secondary" icon="log-out" onPress={signOut} />
        </View>
      ) : null}
    </Screen>
  );
}

function GymOption({ m, current, busy, disabled, onPress }: { m: MemberMembership; current: boolean; busy: boolean; disabled: boolean; onPress: () => void }) {
  const c = useColors();
  const accent = m.gym.brandColor ?? c.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${m.gym.name}${current ? ', selected' : ''}`}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.option,
        { backgroundColor: c.surface, borderColor: current ? c.primary : c.border, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      {m.gym.logoUrl ? (
        <Image source={{ uri: m.gym.logoUrl }} style={styles.logo} contentFit="cover" />
      ) : (
        <View style={[styles.logo, { backgroundColor: accent, alignItems: 'center', justifyContent: 'center' }]}>
          <Text variant="title" style={{ color: '#fff' }}>
            {m.gym.name.slice(0, 1).toUpperCase()}
          </Text>
        </View>
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="heading">{m.gym.name}</Text>
        <StatusBadge status={m.membership.status} />
        {m.membership.daysLeft !== null ? (
          <Text variant="small" muted>
            {daysLeftLabel(m.membership.daysLeft)}
            {m.membership.currentPlan ? ` · ${m.membership.currentPlan}` : ''}
          </Text>
        ) : null}
      </View>
      {busy ? (
        <ActivityIndicator color={c.primary} />
      ) : (
        <Ionicons name={current ? 'checkmark-circle' : 'chevron-forward'} size={24} color={current ? c.primary : c.textMuted} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 2, minHeight: 88 },
  logo: { width: 56, height: 56, borderRadius: radius.md },
});
