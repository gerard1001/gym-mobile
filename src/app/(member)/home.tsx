import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { StatusBadge, toneColors } from '@/components/status';
import { Button, Card, ErrorBox, Loading, Notice, Screen, Text } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { calendarDate, daysLeftLabel, instantDate, money, STATUS } from '@/lib/format';
import { keys, usePortalMe } from '@/lib/queries';
import { useGymGuard } from '@/lib/use-gym-guard';
import type { PortalClaim, PortalMe } from '@/shared';
import { radius, spacing, type, useColors } from '@/theme';

export default function Home() {
  const me = usePortalMe();
  useGymGuard(me.error);

  if (me.isPending && !me.data) return <Loading />;
  const data = me.data;

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={() => void me.refetch()} />}>
      {!data ? (
        <ErrorBox message={errorMessage(me.error)} onRetry={() => me.refetch()} />
      ) : (
        <>
          <GymHeader gym={data.gym} name={data.member.fullName} />
          {me.error ? (
            <Notice icon="cloud-offline">
              Showing saved info from {instantDate(new Date(me.dataUpdatedAt).toISOString())}. Pull down to try again.
            </Notice>
          ) : null}
          <StatusCard data={data} />
          {data.balance > 0 ? (
            <Card style={{ gap: spacing.xs }}>
              <Text variant="label" muted>
                You owe
              </Text>
              <Text variant="title">{money(data.balance, data.gym.currency)}</Text>
            </Card>
          ) : null}
          <PendingClaims data={data} />
          <Payments data={data} />
        </>
      )}
    </Screen>
  );
}

function GymHeader({ gym, name }: { gym: PortalMe['gym']; name: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      {gym.logoUrl ? (
        <Image source={{ uri: gym.logoUrl }} style={styles.logo} contentFit="cover" />
      ) : (
        <View style={[styles.logo, { backgroundColor: gym.brandColor ?? c.primary, alignItems: 'center', justifyContent: 'center' }]}>
          <Text variant="heading" style={{ color: '#fff' }}>
            {gym.name.slice(0, 1).toUpperCase()}
          </Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text variant="heading" numberOfLines={1}>
          {gym.name}
        </Text>
        <Text variant="small" muted numberOfLines={1}>
          Hello, {name.split(' ')[0]}
        </Text>
      </View>
    </View>
  );
}

/** The one thing members open the app for: am I paid up, and until when. */
function StatusCard({ data }: { data: PortalMe }) {
  const c = useColors();
  const { status, daysLeft, validUntil, currentPlan } = data.membership;
  const t = toneColors(STATUS[status].tone, c);
  const showDays = daysLeft !== null && (status === 'ACTIVE' || status === 'EXPIRING_SOON');

  return (
    <View style={[styles.status, { backgroundColor: t.bg, borderColor: t.fg }]}>
      <StatusBadge status={status} />
      {showDays ? (
        <View>
          <Text style={[type.hero, { fontSize: 64, lineHeight: 70, color: t.fg }]}>{daysLeft}</Text>
          <Text variant="heading" style={{ color: t.fg }}>
            {daysLeft === 1 ? 'day left' : 'days left'}
          </Text>
        </View>
      ) : (
        <Text variant="title" style={{ color: t.fg }}>
          {headline(data)}
        </Text>
      )}
      {validUntil ? (
        <Line icon="calendar" label={status === 'EXPIRED' ? 'Ended' : status === 'UPCOMING' ? 'Paid until' : 'Valid until'} value={calendarDate(validUntil)} />
      ) : null}
      {currentPlan ? <Line icon="pricetag" label="Plan" value={currentPlan} /> : null}
      {data.payTo?.enabled ? (
        <Button
          title={status === 'ACTIVE' || status === 'UPCOMING' || status === 'SUSPENDED' ? 'Pay / renew' : 'Renew now'}
          kind={status === 'ACTIVE' || status === 'UPCOMING' || status === 'SUSPENDED' ? 'secondary' : 'pop'}
          icon="wallet"
          onPress={() => router.push('/pay')}
        />
      ) : status === 'EXPIRED' || status === 'NONE' || status === 'EXPIRING_SOON' ? (
        <Text muted>To renew, pay at the gym's desk.</Text>
      ) : null}
    </View>
  );
}

function headline({ membership: m }: PortalMe): string {
  switch (m.status) {
    case 'EXPIRED':
      return daysLeftLabel(m.daysLeft) || 'Your membership has ended';
    case 'UPCOMING':
      return 'Your membership starts soon';
    case 'SUSPENDED':
      return 'Your membership is paused';
    case 'NONE':
      return 'You have no membership yet';
    default:
      return daysLeftLabel(m.daysLeft);
  }
}

function Line({ icon, label, value }: { icon: 'calendar' | 'pricetag'; label: string; value: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Ionicons name={icon} size={20} color={c.textMuted} />
      <Text muted>{label}</Text>
      <Text style={{ fontWeight: '700', flex: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );
}

const CLAIM_LOOK: Record<PortalClaim['status'], { label: string; icon: 'hourglass' | 'checkmark-circle' | 'close-circle' | 'remove-circle' }> = {
  PENDING: { label: 'The gym is checking', icon: 'hourglass' },
  CONFIRMED: { label: 'Confirmed', icon: 'checkmark-circle' },
  REJECTED: { label: 'Not accepted', icon: 'close-circle' },
  CANCELLED: { label: 'Cancelled', icon: 'remove-circle' },
};

/** "I paid" claims: waiting ones (with Cancel), and recent answers from the last 2 weeks. */
function PendingClaims({ data }: { data: PortalMe }) {
  const recent = Date.now() - 14 * 24 * 3600_000;
  const shown = data.claims.filter((cl) => cl.status === 'PENDING' || (cl.status !== 'CANCELLED' && Date.parse(cl.createdAt) > recent));
  if (!shown.length) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">Payments you sent</Text>
      {shown.map((cl) => (
        <ClaimRow key={cl.id} claim={cl} currency={data.gym.currency} />
      ))}
    </View>
  );
}

function ClaimRow({ claim: cl, currency }: { claim: PortalClaim; currency: string }) {
  const c = useColors();
  const qc = useQueryClient();
  const { memberId } = useAuth();
  const cancel = useMutation({
    mutationFn: () => api(`/portal/claims/${cl.id}/cancel`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.portalMe(memberId) }),
  });
  const look = CLAIM_LOOK[cl.status];
  const color = cl.status === 'CONFIRMED' ? c.success : cl.status === 'REJECTED' ? c.danger : c.warning;
  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name={look.icon} size={22} color={color} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700' }}>{money(cl.amount, currency)}{cl.planName ? ` · ${cl.planName}` : ''}</Text>
          <Text variant="small" style={{ color }}>
            {look.label} · sent {instantDate(cl.createdAt)}
          </Text>
        </View>
      </View>
      {cl.status === 'REJECTED' && cl.rejectReason ? <Text muted>{cl.rejectReason}</Text> : null}
      {cancel.error ? <ErrorBox message={errorMessage(cancel.error)} /> : null}
      {cl.status === 'PENDING' ? (
        <Button title="Cancel this payment" kind="ghost" loading={cancel.isPending} onPress={() => cancel.mutate()} />
      ) : null}
    </Card>
  );
}

function Payments({ data }: { data: PortalMe }) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">Recent payments</Text>
      {data.payments.length === 0 ? (
        <Text muted>No payments yet. When you pay the gym, your receipts show up here.</Text>
      ) : (
        <Card style={{ padding: 0 }}>
          {data.payments.map((p, i) => (
            <View key={p.receiptNumber} style={[styles.payment, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{money(p.amount, data.gym.currency)}</Text>
                <Text variant="small" muted>
                  {calendarDate(p.paidOn)} · Receipt {p.receiptNumber}
                </Text>
              </View>
              <Ionicons name="checkmark-circle" size={20} color={c.success} />
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { width: 44, height: 44, borderRadius: radius.md },
  status: { borderRadius: radius.lg, borderWidth: 2, padding: spacing.lg, gap: spacing.md },
  payment: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, minHeight: 56 },
});
