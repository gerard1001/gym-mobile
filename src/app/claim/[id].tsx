import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { Button, Card, ErrorBox, Field, Loading, Notice, Screen, Text } from '@/components/ui';
import { api, errorMessage, isApiError } from '@/lib/api';
import { defineStrings, useStrings } from '@/i18n';
import { calendarDate, dayTime, money } from '@/lib/format';
import { staffKeys, useCan, useClaim, useStaffMe } from '@/lib/queries';
import { formatPhone, type PaymentClaim } from '@/shared';
import { spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    notHere: (g: string) => `This payment is not at ${g}. If it is for another gym, change gym under More.`,
    thisGym: 'this gym',
    renewal: (p: string) => `Renewal${p ? `: ${p}` : ''}`,
    startsOn: (d: string) => `Starts ${d} (the member chose this day)`,
    plusCredit: (a: string) => `+ ${a} from the member's credit (used when you confirm)`,
    balance: 'Paying what they owe',
    expected: (a: string) => `Expected ${a}: the amount is different`,
    member: (n: string, p: string) => `Member ${n} · ${p}`,
    find: 'Find it in your messages',
    how: 'How',
    when: 'When',
    reference: 'Transaction ID',
    noReference: 'None (transfer to a number)',
    fromNumber: 'From number',
    name: 'Name',
    note: 'Note',
    similar: 'Another payment with the same amount and method was sent within 10 minutes. It may be the same money.',
    noPermission: 'Only staff who record payments can confirm this. Ask the manager.',
    confirmed: 'Confirmed',
    rejected: (r: string) => `Rejected: ${r}`,
    cancelled: 'Cancelled by the member',
    by: (n: string) => ` by ${n}`,
    why: 'Why? The member gets this message',
    whyExample: 'e.g. No payment with this transaction ID',
    reject: 'Reject payment',
    back: 'Back',
    yourReference: 'Transaction ID from your message (optional)',
    referenceExample: 'e.g. 31894822486',
    confirm: 'I received it: confirm',
    notReceived: 'Not received: reject',
    told: 'The member is told by message either way.',
    later: 'Decide later',
    bank: 'Bank transfer',
    cash: 'Cash',
  },
  fr: {
    notHere: (g: string) => `Ce paiement n'est pas chez ${g}. S'il est pour une autre salle, changez de salle dans Plus.`,
    thisGym: 'cette salle',
    renewal: (p: string) => `Renouvellement${p ? ` : ${p}` : ''}`,
    startsOn: (d: string) => `Commence le ${d} (jour choisi par le membre)`,
    plusCredit: (a: string) => `+ ${a} du crédit du membre (utilisé quand vous confirmez)`,
    balance: 'Paie ce qu’il doit',
    expected: (a: string) => `Attendu ${a} : le montant est différent`,
    member: (n: string, p: string) => `Membre ${n} · ${p}`,
    find: 'Retrouvez-le dans vos messages',
    how: 'Comment',
    when: 'Quand',
    reference: 'ID de transaction',
    noReference: 'Aucun (transfert vers un numéro)',
    fromNumber: 'Depuis le numéro',
    name: 'Nom',
    note: 'Note',
    similar: 'Un autre paiement du même montant et de la même méthode a été envoyé dans les 10 minutes. Ce peut être le même argent.',
    noPermission: "Seul le personnel qui enregistre les paiements peut confirmer. Demandez au gérant.",
    confirmed: 'Confirmé',
    rejected: (r: string) => `Refusé : ${r}`,
    cancelled: 'Annulé par le membre',
    by: (n: string) => ` par ${n}`,
    why: 'Pourquoi ? Le membre reçoit ce message',
    whyExample: 'ex. Aucun paiement avec cet ID de transaction',
    reject: 'Refuser le paiement',
    back: 'Retour',
    yourReference: 'ID de transaction de votre message (facultatif)',
    referenceExample: 'ex. 31894822486',
    confirm: "Reçu : confirmer",
    notReceived: 'Pas reçu : refuser',
    told: 'Le membre est prévenu par message dans les deux cas.',
    later: 'Décider plus tard',
    bank: 'Virement bancaire',
    cash: 'Espèces',
  },
  rw: {
    notHere: (g: string) => `Ubu bwishyu ntiburi kuri ${g}. Niba ari ubwa gym indi, hindura gym muri Ibindi.`,
    thisGym: 'iyi gym',
    renewal: (p: string) => `Kongera${p ? `: ${p}` : ''}`,
    startsOn: (d: string) => `Ritangira ${d} (umunyamuryango ni we wahisemo)`,
    plusCredit: (a: string) => `+ ${a} ku mafaranga umunyamuryango afite kuri gym (akoreshwa iyo wemeje)`,
    balance: 'Kwishyura umwenda',
    expected: (a: string) => `Byari byitezwe ${a}: amafaranga aratandukanye`,
    member: (n: string, p: string) => `Umunyamuryango ${n} · ${p}`,
    find: 'Bushake mu butumwa bwawe',
    how: 'Uko',
    when: 'Igihe',
    reference: 'Nimero y’igikorwa',
    noReference: 'Nta yo (yohererejwe kuri nimero)',
    fromNumber: 'Kuva kuri nimero',
    name: 'Izina',
    note: 'Icyitonderwa',
    similar: 'Ubundi bwishyu bungana n’ubu kandi bwakoreshejwe uburyo bumwe bwoherejwe mu minota 10. Bushobora kuba ari amafaranga amwe.',
    noPermission: 'Abakozi bandika ubwishyu gusa ni bo bashobora kwemeza. Baza umuyobozi.',
    confirmed: 'Byemejwe',
    rejected: (r: string) => `Byanzwe: ${r}`,
    cancelled: 'Byahagaritswe n’umunyamuryango',
    by: (n: string) => ` na ${n}`,
    why: 'Kubera iki? Umunyamuryango azabona ubu butumwa',
    whyExample: 'urugero: Nta bwishyu bufite iyi nimero y’igikorwa',
    reject: 'Anga ubwishyu',
    back: 'Subira inyuma',
    yourReference: 'Nimero y’igikorwa iri mu butumwa bwawe (si ngombwa)',
    referenceExample: 'urugero 31894822486',
    confirm: 'Narabyakiriye: emeza',
    notReceived: 'Sinabyakiriye: anga',
    told: 'Umunyamuryango amenyeshwa n’ubutumwa uko byagenda kose.',
    later: 'Nzafata icyemezo nyuma',
    bank: 'Kohereza kuri banki',
    cash: 'Amafaranga mu ntoki',
  },
});
type Str = (typeof S)['en'];
const methodLabel = (m: string, s: Str) =>
  m === 'MTN_MOMO' ? 'MTN MoMo' : m === 'AIRTEL_MONEY' ? 'Airtel Money' : m === 'BANK_TRANSFER' ? s.bank : m === 'CASH' ? s.cash : m;

/** A member's "I paid" (opened from the claim.new notification): check it against the gym's MoMo / bank message, then confirm or reject. */
export default function ClaimScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const claim = useClaim(id);
  const me = useStaffMe();
  const can = useCan();
  const c = useColors();
  const s = useStrings(S);

  if (claim.isPending) return <Loading />;
  if (!claim.data) {
    const notHere = isApiError(claim.error) && claim.error.status === 404;
    return (
      <Screen edges={['bottom']}>
        <ErrorBox
          message={notHere ? s.notHere(me.data?.tenant?.name ?? s.thisGym) : errorMessage(claim.error)}
          onRetry={notHere ? undefined : () => void claim.refetch()}
        />
      </Screen>
    );
  }
  const cl = claim.data;
  const currency = me.data?.tenant?.currency ?? 'RWF';

  return (
    <Screen edges={['bottom']} refreshControl={<RefreshControl refreshing={claim.isRefetching} onRefresh={() => void claim.refetch()} />}>
      <Card style={{ gap: spacing.xs }}>
        <Text variant="small" muted>
          {cl.kind === 'RENEW' ? s.renewal(cl.planName ?? '') : s.balance}
        </Text>
        <Text variant="title">{money(cl.amount, currency)}</Text>
        {cl.creditToUse ? (
          <Text style={{ fontWeight: '600' }}>{s.plusCredit(money(cl.creditToUse, currency))}</Text>
        ) : null}
        {cl.kind === 'RENEW' && cl.startDate ? (
          <Text variant="small" muted>
            {s.startsOn(calendarDate(cl.startDate))}
          </Text>
        ) : null}
        {cl.mismatch && cl.expectedAmount !== null ? (
          <Text style={{ color: c.warning, fontWeight: '700' }}>{s.expected(money(cl.expectedAmount, currency))}</Text>
        ) : null}
        <Text style={{ fontWeight: '700', marginTop: spacing.sm }}>{cl.member.fullName}</Text>
        <Text variant="small" muted>
          {s.member(cl.member.memberNumber, formatPhone(cl.member.phone))}
        </Text>
      </Card>

      <Text variant="heading">{s.find}</Text>
      <Card style={{ gap: spacing.sm }}>
        <Line label={s.how} value={methodLabel(cl.method, s)} />
        <Line label={s.when} value={dayTime(cl.paidAt)} />
        <Line label={s.reference} value={cl.reference ?? s.noReference} />
        <Line label={s.fromNumber} value={cl.payerPhone ? formatPhone(cl.payerPhone) : '—'} />
        {cl.payerName ? <Line label={s.name} value={cl.payerName} /> : null}
        {cl.note ? <Line label={s.note} value={cl.note} /> : null}
      </Card>
      {cl.similarClaimIds.length ? (
        <Notice icon="copy">{s.similar}</Notice>
      ) : null}

      {cl.status === 'PENDING' ? (
        can('payments.record') ? (
          <Decide claim={cl} />
        ) : (
          <Notice icon="lock-closed">{s.noPermission}</Notice>
        )
      ) : (
        <Notice icon={cl.status === 'CONFIRMED' ? 'checkmark-circle' : 'close-circle'}>
          {cl.status === 'CONFIRMED' ? s.confirmed : cl.status === 'REJECTED' ? s.rejected(cl.rejectReason ?? '') : s.cancelled}
          {cl.decidedBy ? s.by(cl.decidedBy) : ''}
          {cl.decidedAt ? `, ${dayTime(cl.decidedAt)}` : ''}
        </Notice>
      )}
    </Screen>
  );
}

function Decide({ claim: cl }: { claim: PaymentClaim }) {
  const qc = useQueryClient();
  const c = useColors();
  const s = useStrings(S);
  const [mode, setMode] = useState<'idle' | 'reject'>('idle');
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const done = (data: PaymentClaim) => {
    qc.setQueryData(staffKeys.claim(cl.id), data);
  };
  const confirm = useMutation({
    mutationFn: () => api<PaymentClaim>(`/payment-claims/${cl.id}/confirm`, { body: { ...(cl.reference ? {} : reference.trim() ? { reference: reference.trim() } : {}) } }),
    onSuccess: done,
  });
  const reject = useMutation({ mutationFn: () => api<PaymentClaim>(`/payment-claims/${cl.id}/reject`, { body: { reason: reason.trim() } }), onSuccess: done });
  const error = confirm.error ?? reject.error;

  if (mode === 'reject') {
    return (
      <View style={{ gap: spacing.sm }}>
        <Field
          label={s.why}
          value={reason}
          onChangeText={setReason}
          placeholder={s.whyExample}
          error={isApiError(reject.error) ? reject.error.field('reason') : undefined}
        />
        {error ? <ErrorBox message={errorMessage(error)} /> : null}
        <Button title={s.reject} kind="danger" icon="close-circle" loading={reject.isPending} disabled={reason.trim().length < 3} onPress={() => reject.mutate()} />
        <Button title={s.back} kind="ghost" onPress={() => setMode('idle')} />
      </View>
    );
  }
  return (
    <View style={{ gap: spacing.sm }}>
      {!cl.reference ? (
        <Field
          label={s.yourReference}
          value={reference}
          onChangeText={setReference}
          autoCapitalize="characters"
          placeholder={s.referenceExample}
          error={isApiError(confirm.error) ? confirm.error.field('reference') : undefined}
        />
      ) : null}
      {error ? <ErrorBox message={errorMessage(error)} /> : null}
      <Button title={s.confirm} icon="checkmark-circle" loading={confirm.isPending} disabled={reject.isPending} onPress={() => confirm.mutate()} />
      <Button title={s.notReceived} kind="danger" icon="close-circle" disabled={confirm.isPending} onPress={() => setMode('reject')} />
      <Text variant="small" muted style={{ textAlign: 'center' }}>
        <Ionicons name="information-circle" size={14} color={c.textMuted} /> {s.told}
      </Text>
      <Button title={s.later} kind="ghost" onPress={() => router.back()} />
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <Text muted style={{ width: 120 }}>
        {label}
      </Text>
      <Text style={{ flex: 1, fontWeight: '600' }} selectable>
        {value}
      </Text>
    </View>
  );
}
