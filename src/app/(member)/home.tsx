import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { StatusBadge, toneColors } from '@/components/status';
import { Button, Card, ErrorBox, Loading, Notice, Screen, Text } from '@/components/ui';
import { defineStrings, useStrings } from '@/i18n';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { calendarDate, daysLeftLabel, instantDate, money, STATUS_TONE } from '@/lib/format';
import { keys, usePortalMe } from '@/lib/queries';
import { useGymGuard } from '@/lib/use-gym-guard';
import type { PortalClaim, PortalMe } from '@/shared';
import { radius, spacing, type, useColors } from '@/theme';

const S = defineStrings({
  en: {
    saved: (d: string) => `Showing saved info from ${d}. Pull down to try again.`,
    owe: 'You owe',
    hello: (n: string) => `Hello, ${n}`,
    dayLeft: 'day left',
    daysLeft: 'days left',
    ended: 'Ended',
    paidUntil: 'Paid until',
    validUntil: 'Valid until',
    plan: 'Plan',
    payRenew: 'Pay / renew',
    renewNow: 'Renew now',
    atDesk: "To renew, pay at the gym's desk.",
    hasEnded: 'Your membership has ended',
    startsSoon: 'Your membership starts soon',
    paused: 'Your membership is paused',
    noneYet: 'You have no membership yet',
    sentTitle: 'Payments you sent',
    PENDING: 'The gym is checking',
    CONFIRMED: 'Confirmed',
    REJECTED: 'Not accepted',
    CANCELLED: 'Cancelled',
    sentOn: (d: string) => `sent ${d}`,
    cancel: 'Cancel this payment',
    recent: 'Recent payments',
    noPayments: 'No payments yet. When you pay the gym, your receipts show up here.',
    receipt: (n: string) => `Receipt ${n}`,
  },
  fr: {
    saved: (d: string) => `Infos enregistrées du ${d}. Tirez vers le bas pour réessayer.`,
    owe: 'Vous devez',
    hello: (n: string) => `Bonjour, ${n}`,
    dayLeft: 'jour restant',
    daysLeft: 'jours restants',
    ended: 'Terminé le',
    paidUntil: "Payé jusqu'au",
    validUntil: "Valable jusqu'au",
    plan: 'Formule',
    payRenew: 'Payer / renouveler',
    renewNow: 'Renouveler',
    atDesk: "Pour renouveler, payez à l'accueil de la salle.",
    hasEnded: 'Votre abonnement est terminé',
    startsSoon: 'Votre abonnement commence bientôt',
    paused: 'Votre abonnement est en pause',
    noneYet: "Vous n'avez pas encore d'abonnement",
    sentTitle: 'Paiements envoyés',
    PENDING: 'La salle vérifie',
    CONFIRMED: 'Confirmé',
    REJECTED: 'Refusé',
    CANCELLED: 'Annulé',
    sentOn: (d: string) => `envoyé le ${d}`,
    cancel: 'Annuler ce paiement',
    recent: 'Derniers paiements',
    noPayments: 'Pas encore de paiement. Quand vous payez la salle, vos reçus apparaissent ici.',
    receipt: (n: string) => `Reçu ${n}`,
  },
  rw: {
    saved: (d: string) => `Amakuru yabitswe ku wa ${d}. Kurura hasi wongere ugerageze.`,
    owe: 'Urimo umwenda wa',
    hello: (n: string) => `Muraho, ${n}`,
    dayLeft: 'umunsi usigaye',
    daysLeft: 'iminsi isigaye',
    ended: 'Byarangiye ku',
    paidUntil: 'Wishyuye kugeza',
    validUntil: 'Bizarangira',
    plan: 'Ifatabuguzi',
    payRenew: 'Kwishyura / kongera',
    renewNow: 'Ongera ubu',
    atDesk: 'Kugira ngo wongere, ishyurira kuri gym.',
    hasEnded: 'Ubunyamuryango bwawe bwarangiye',
    startsSoon: 'Ubunyamuryango bwawe buzatangira vuba',
    paused: 'Ubunyamuryango bwawe bwahagaritswe',
    noneYet: 'Nta bunyamuryango urafata',
    sentTitle: 'Ubwishyu wohereje',
    PENDING: 'Gym iri kugenzura',
    CONFIRMED: 'Byemejwe',
    REJECTED: 'Ntibyemewe',
    CANCELLED: 'Byahagaritswe',
    sentOn: (d: string) => `byoherejwe ${d}`,
    cancel: 'Hagarika ubu bwishyu',
    recent: 'Ubwishyu buheruka',
    noPayments: 'Nta bwishyu buraboneka. Niwishyura gym, inyemezabwishyu zawe zizagaragara hano.',
    receipt: (n: string) => `Inyemezabwishyu ${n}`,
  },
});
type Str = (typeof S)['en'];

export default function Home() {
  const me = usePortalMe();
  const s = useStrings(S);
  useGymGuard(me.error);

  if (me.isPending && !me.data) return <Loading />;
  const data = me.data;

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={() => void me.refetch()} />}>
      {!data ? (
        <ErrorBox message={errorMessage(me.error)} onRetry={() => me.refetch()} />
      ) : (
        <>
          <GymHeader gym={data.gym} name={data.member.fullName} s={s} />
          {me.error ? <Notice icon="cloud-offline">{s.saved(instantDate(new Date(me.dataUpdatedAt).toISOString()))}</Notice> : null}
          <StatusCard data={data} s={s} />
          {data.balance > 0 ? (
            <Card style={{ gap: spacing.xs }}>
              <Text variant="label" muted>
                {s.owe}
              </Text>
              <Text variant="title">{money(data.balance, data.gym.currency)}</Text>
            </Card>
          ) : null}
          <PendingClaims data={data} s={s} />
          <Payments data={data} s={s} />
        </>
      )}
    </Screen>
  );
}

function GymHeader({ gym, name, s }: { gym: PortalMe['gym']; name: string; s: Str }) {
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
          {s.hello(name.split(' ')[0])}
        </Text>
      </View>
    </View>
  );
}

/** The one thing members open the app for: am I paid up, and until when. */
function StatusCard({ data, s }: { data: PortalMe; s: Str }) {
  const c = useColors();
  const { status, daysLeft, validUntil, currentPlan } = data.membership;
  const t = toneColors(STATUS_TONE[status], c);
  const showDays = daysLeft !== null && (status === 'ACTIVE' || status === 'EXPIRING_SOON');
  const calm = status === 'ACTIVE' || status === 'UPCOMING' || status === 'SUSPENDED';

  return (
    <View style={[styles.status, { backgroundColor: t.bg, borderColor: t.fg }]}>
      <StatusBadge status={status} />
      {showDays ? (
        <View>
          <Text style={[type.hero, { fontSize: 64, lineHeight: 70, color: t.fg }]}>{daysLeft}</Text>
          <Text variant="heading" style={{ color: t.fg }}>
            {daysLeft === 1 ? s.dayLeft : s.daysLeft}
          </Text>
        </View>
      ) : (
        <Text variant="title" style={{ color: t.fg }}>
          {headline(data, s)}
        </Text>
      )}
      {validUntil ? (
        <Line icon="calendar" label={status === 'EXPIRED' ? s.ended : status === 'UPCOMING' ? s.paidUntil : s.validUntil} value={calendarDate(validUntil)} />
      ) : null}
      {currentPlan ? <Line icon="pricetag" label={s.plan} value={currentPlan} /> : null}
      {data.payTo?.enabled ? (
        <Button title={calm ? s.payRenew : s.renewNow} kind={calm ? 'secondary' : 'pop'} icon="wallet" onPress={() => router.push('/pay')} />
      ) : status === 'EXPIRED' || status === 'NONE' || status === 'EXPIRING_SOON' ? (
        <Text muted>{s.atDesk}</Text>
      ) : null}
    </View>
  );
}

function headline({ membership: m }: PortalMe, s: Str): string {
  switch (m.status) {
    case 'EXPIRED':
      return daysLeftLabel(m.daysLeft) || s.hasEnded;
    case 'UPCOMING':
      return s.startsSoon;
    case 'SUSPENDED':
      return s.paused;
    case 'NONE':
      return s.noneYet;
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

const CLAIM_ICON: Record<PortalClaim['status'], 'hourglass' | 'checkmark-circle' | 'close-circle' | 'remove-circle'> = {
  PENDING: 'hourglass',
  CONFIRMED: 'checkmark-circle',
  REJECTED: 'close-circle',
  CANCELLED: 'remove-circle',
};

/** "I paid" claims: waiting ones (with Cancel), and recent answers from the last 2 weeks. */
function PendingClaims({ data, s }: { data: PortalMe; s: Str }) {
  const recent = Date.now() - 14 * 24 * 3600_000;
  const shown = data.claims.filter((cl) => cl.status === 'PENDING' || (cl.status !== 'CANCELLED' && Date.parse(cl.createdAt) > recent));
  if (!shown.length) return null;
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">{s.sentTitle}</Text>
      {shown.map((cl) => (
        <ClaimRow key={cl.id} claim={cl} currency={data.gym.currency} s={s} />
      ))}
    </View>
  );
}

function ClaimRow({ claim: cl, currency, s }: { claim: PortalClaim; currency: string; s: Str }) {
  const c = useColors();
  const qc = useQueryClient();
  const { memberId } = useAuth();
  const cancel = useMutation({
    mutationFn: () => api(`/portal/claims/${cl.id}/cancel`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.portalMe(memberId) }),
  });
  const color = cl.status === 'CONFIRMED' ? c.success : cl.status === 'REJECTED' ? c.danger : c.warning;
  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name={CLAIM_ICON[cl.status]} size={22} color={color} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700' }}>
            {money(cl.amount, currency)}
            {cl.planName ? ` · ${cl.planName}` : ''}
          </Text>
          <Text variant="small" style={{ color }}>
            {s[cl.status]} · {s.sentOn(instantDate(cl.createdAt))}
          </Text>
        </View>
      </View>
      {cl.status === 'REJECTED' && cl.rejectReason ? <Text muted>{cl.rejectReason}</Text> : null}
      {cancel.error ? <ErrorBox message={errorMessage(cancel.error)} /> : null}
      {cl.status === 'PENDING' ? <Button title={s.cancel} kind="ghost" loading={cancel.isPending} onPress={() => cancel.mutate()} /> : null}
    </Card>
  );
}

function Payments({ data, s }: { data: PortalMe; s: Str }) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">{s.recent}</Text>
      {data.payments.length === 0 ? (
        <Text muted>{s.noPayments}</Text>
      ) : (
        <Card style={{ padding: 0 }}>
          {data.payments.map((p, i) => (
            <View key={p.receiptNumber} style={[styles.payment, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{money(p.amount, data.gym.currency)}</Text>
                <Text variant="small" muted>
                  {calendarDate(p.paidOn)} · {s.receipt(p.receiptNumber)}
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
