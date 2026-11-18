import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import { Linking, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Button, Card, ErrorBox, Field, Loading, Notice, Screen, Text } from '@/components/ui';
import { StartDate } from '@/components/start-date';
import { WhenPaid } from '@/components/when-paid';
import { api, errorMessage, isApiError } from '@/lib/api';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { calendarDate, money } from '@/lib/format';
import { keys, usePlans, usePortalMe } from '@/lib/queries';
import {
  CLAIM_METHODS,
  formatPhone,
  fromMinorUnits,
  portalClaimSchema,
  toMinorUnits,
  type GymPaymentDetails,
  type PortalClaim,
  type PortalCreditRenewal,
  type PortalPlan,
  type PortalPreview,
  type SaleCreditOutlook,
  type TakenRange,
} from '@/shared';
import { radius, spacing, TAP, useColors } from '@/theme';

type Method = (typeof CLAIM_METHODS)[number];
type Kind = 'RENEW' | 'BALANCE';
type IconName = ComponentProps<typeof Ionicons>['name'];

const S = defineStrings({
  en: {
    noAppPay: (g: string) => `${g} doesn't take payments through the app. Please pay at the desk.`,
    call: (p: string) => `Call ${p}`,
    waiting: 'You already have payments waiting for the gym to check. Once they are confirmed you can send another.',
    contact: 'Please contact the gym about your payment.',
    back: 'Back to Home',
    badAmount: 'Enter the amount you paid, e.g. 15000',
    choosePlan: 'Choose a plan',
    badReference: 'Enter the full transaction ID',
    badPhone: 'Enter a valid phone number, e.g. 0788 123 456',
    badTime: 'Check the date and time of your payment',
    step1: 'What are you paying for?',
    renew: 'Renew',
    whatIOwe: 'What I owe',
    youOwe: 'You owe',
    dates: (price: string, from: string, to: string) => `${price} · ${from} to ${to}`,
    save: (a: string) => ` (you save ${a})`,
    step2: 'Pay the gym',
    step3: 'Tell the gym you paid',
    how: 'How did you pay?',
    bank: 'Bank',
    amount: (cur: string) => `Amount you sent (${cur})`,
    reference: 'Transaction ID (if your message has one)',
    referenceHint: 'In the SMS: TxId, Transaction ID or Ref. Leave empty for a transfer to a number.',
    example: 'e.g. 1234567890',
    fromNumber: 'Number you paid from',
    payerName: 'Name on that account (if not yours)',
    optional: 'Optional',
    checkFields: 'Please check the fields marked in red.',
    send: 'Send to the gym',
    after: "The gym checks your payment and then renews your membership. You'll get a message.",
    momoNumber: 'MTN MoMo number',
    airtelNumber: 'Airtel Money number',
    showsAs: (n: string) => `Shows as ${n}`,
    dialCode: (c: string) => `Dial ${c}`,
    dial: 'Dial',
    copy: 'Copy',
    copied: 'Copied',
    useCredit: (a: string) => `Use my credit (${a})`,
    creditOwed: (a: string) => `${a} pays what you already owe`,
    creditThis: (a: string) => `${a} goes to this membership`,
    nothingToPay: 'Nothing to pay: your credit covers it all.',
    youPay: (a: string) => `You pay ${a}`,
    creditLeft: (a: string) => `Credit left after: ${a}`,
    renewWithCredit: 'Renew with my credit',
    renewNow: 'Your membership is renewed at once. No payment or check by the gym needed.',
    afterCredit: 'The gym checks your payment, then uses your credit and renews your membership. You’ll get a message.',
    creditChanged: 'Your credit changed. We updated the amounts, please check them.',
  },
  fr: {
    noAppPay: (g: string) => `${g} ne prend pas les paiements par l'application. Payez à l'accueil.`,
    call: (p: string) => `Appeler le ${p}`,
    waiting: "Vous avez déjà des paiements que la salle doit vérifier. Une fois confirmés, vous pourrez en envoyer un autre.",
    contact: 'Contactez la salle au sujet de votre paiement.',
    back: "Retour à l'accueil",
    badAmount: 'Entrez le montant payé, ex. 15000',
    choosePlan: 'Choisissez une formule',
    badReference: "Entrez l'ID de transaction complet",
    badPhone: 'Entrez un numéro valide, ex. 0788 123 456',
    badTime: "Vérifiez la date et l'heure du paiement",
    step1: 'Vous payez pour quoi ?',
    renew: 'Renouveler',
    whatIOwe: 'Ce que je dois',
    youOwe: 'Vous devez',
    dates: (price: string, from: string, to: string) => `${price} · du ${from} au ${to}`,
    save: (a: string) => ` (vous économisez ${a})`,
    step2: 'Payez la salle',
    step3: 'Dites à la salle que vous avez payé',
    how: 'Comment avez-vous payé ?',
    bank: 'Banque',
    amount: (cur: string) => `Montant envoyé (${cur})`,
    reference: 'ID de transaction (si votre message en a un)',
    referenceHint: 'Dans le SMS : TxId, Transaction ID ou Ref. Laissez vide pour un transfert vers un numéro.',
    example: 'ex. 1234567890',
    fromNumber: 'Numéro qui a payé',
    payerName: 'Nom sur ce compte (si ce n’est pas le vôtre)',
    optional: 'Facultatif',
    checkFields: 'Vérifiez les champs en rouge.',
    send: 'Envoyer à la salle',
    after: 'La salle vérifie votre paiement puis renouvelle votre abonnement. Vous recevrez un message.',
    momoNumber: 'Numéro MTN MoMo',
    airtelNumber: 'Numéro Airtel Money',
    showsAs: (n: string) => `Apparaît comme ${n}`,
    dialCode: (c: string) => `Composez ${c}`,
    dial: 'Composer',
    copy: 'Copier',
    copied: 'Copié',
    useCredit: (a: string) => `Utiliser mon crédit (${a})`,
    creditOwed: (a: string) => `${a} paie ce que vous devez déjà`,
    creditThis: (a: string) => `${a} va sur cet abonnement`,
    nothingToPay: 'Rien à payer : votre crédit couvre tout.',
    youPay: (a: string) => `Vous payez ${a}`,
    creditLeft: (a: string) => `Crédit restant après : ${a}`,
    renewWithCredit: 'Renouveler avec mon crédit',
    renewNow: 'Votre abonnement est renouvelé tout de suite. Aucun paiement ni vérification par la salle.',
    afterCredit: 'La salle vérifie votre paiement, puis utilise votre crédit et renouvelle votre abonnement. Vous recevrez un message.',
    creditChanged: 'Votre crédit a changé. Les montants ont été mis à jour, vérifiez-les.',
  },
  rw: {
    noAppPay: (g: string) => `${g} ntiyakira ubwishyu binyuze muri porogaramu. Ishyurira kuri gym.`,
    call: (p: string) => `Hamagara ${p}`,
    waiting: 'Usanzwe ufite ubwishyu gym itaragenzura. Nibumara kwemezwa, uzohereza ubundi.',
    contact: 'Vugana na gym ku bijyanye n’ubwishyu bwawe.',
    back: 'Subira Ahabanza',
    badAmount: 'Andika amafaranga wishyuye, urugero 15000',
    choosePlan: 'Hitamo ifatabuguzi',
    badReference: 'Andika nimero y’igikorwa yuzuye',
    badPhone: 'Andika nimero nyayo, urugero 0788 123 456',
    badTime: 'Reba itariki n’isaha wishyuriyeho',
    step1: 'Urishyura iki?',
    renew: 'Kongera',
    whatIOwe: 'Umwenda mfite',
    youOwe: 'Urimo umwenda wa',
    dates: (price: string, from: string, to: string) => `${price} · kuva ${from} kugeza ${to}`,
    save: (a: string) => ` (uzigama ${a})`,
    step2: 'Ishyura gym',
    step3: 'Menyesha gym ko wishyuye',
    how: 'Wishyuye ute?',
    bank: 'Banki',
    amount: (cur: string) => `Amafaranga wohereje (${cur})`,
    reference: 'Nimero y’igikorwa (niba ubutumwa bwawe buyifite)',
    referenceHint: 'Muri SMS: TxId, Transaction ID cyangwa Ref. Siga ubusa niba wohereje kuri nimero.',
    example: 'urugero 1234567890',
    fromNumber: 'Nimero wishyuriyeho',
    payerName: 'Izina riri kuri iyo konti (niba atari iryawe)',
    optional: 'Si ngombwa',
    checkFields: 'Reba ahanditse mu mutuku.',
    send: 'Ohereza kuri gym',
    after: 'Gym igenzura ubwishyu bwawe hanyuma ikongera ubunyamuryango bwawe. Uzabona ubutumwa.',
    momoNumber: 'Nimero ya MTN MoMo',
    airtelNumber: 'Nimero ya Airtel Money',
    showsAs: (n: string) => `Igaragara nka ${n}`,
    dialCode: (c: string) => `Kanda ${c}`,
    dial: 'Kanda',
    copy: 'Koporora',
    copied: 'Byakoporowe',
    useCredit: (a: string) => `Koresha amafaranga mfite kuri gym (${a})`,
    creditOwed: (a: string) => `${a} yishyura umwenda usanzwe ufite`,
    creditThis: (a: string) => `${a} ajya kuri iri fatabuguzi`,
    nothingToPay: 'Nta kwishyura: amafaranga ufite kuri gym arahagije.',
    youPay: (a: string) => `Wishyura ${a}`,
    creditLeft: (a: string) => `Asigara nyuma: ${a}`,
    renewWithCredit: 'Ongera ukoresheje amafaranga mfite',
    renewNow: 'Ubunyamuryango bwawe bwongerwa ako kanya. Nta kwishyura cyangwa kugenzura kwa gym bikenewe.',
    afterCredit: 'Gym igenzura ubwishyu bwawe, hanyuma igakoresha amafaranga ufite ikongera ubunyamuryango bwawe. Uzabona ubutumwa.',
    creditChanged: 'Amafaranga ufite kuri gym yahindutse. Twavuguruye imibare, yirebe.',
  },
});
type Str = (typeof S)['en'];

const methodLabel = (m: Method, s: Str) => (m === 'MTN_MOMO' ? 'MTN MoMo' : m === 'AIRTEL_MONEY' ? 'Airtel Money' : s.bank);
const FIELD_MESSAGE: Record<string, keyof Str> = { amount: 'badAmount', planId: 'choosePlan', reference: 'badReference', payerPhone: 'badPhone', paidAt: 'badTime' };

/** "I paid": the member paid the gym directly (MoMo / Airtel / bank) and tells it so; staff confirm. */
export default function Pay() {
  const portal = usePortalMe();
  const plans = usePlans();
  const s = useStrings(S);

  if (portal.isPending || plans.isPending) return <Loading />;
  const me = portal.data;
  if (!me) return <Screen edges={['bottom']}><ErrorBox message={errorMessage(portal.error)} onRetry={() => void portal.refetch()} /></Screen>;

  if (!me.payTo || !me.payTo.enabled) {
    return (
      <Screen edges={['bottom']}>
        <Notice icon="storefront">{s.noAppPay(me.gym.name)}</Notice>
        {me.gym.phone ? <Button title={s.call(formatPhone(me.gym.phone))} kind="secondary" icon="call" onPress={() => Linking.openURL(`tel:${me.gym.phone}`)} /> : null}
      </Screen>
    );
  }
  if (!me.canClaim) {
    const waiting = me.claims.filter((c) => c.status === 'PENDING').length;
    return (
      <Screen edges={['bottom']}>
        <Notice icon="hourglass">
          {waiting > 0
            ? s.waiting
            : s.contact}
        </Notice>
        <Button title={s.back} kind="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  return <PayForm payTo={me.payTo} plans={plans.data ?? []} balance={me.balance} currency={me.gym.currency} memberPhone={me.member.phone} />;
}

function PayForm({ payTo, plans, balance, currency, memberPhone }: { payTo: GymPaymentDetails; plans: PortalPlan[]; balance: number; currency: string; memberPhone: string }) {
  const qc = useQueryClient();
  const c = useColors();
  const s = useStrings(S);
  const { memberId } = useAuth();
  const canRenew = plans.some((p) => p.options.length > 0);
  const [kind, setKind] = useState<Kind>(canRenew ? 'RENEW' : 'BALANCE');
  const [optionId, setOptionId] = useState<string | null>(() => plans.flatMap((p) => p.options).find((o) => o.isDefault)?.id ?? null);
  const methods = useMemo(() => availableMethods(payTo), [payTo]);
  const [method, setMethod] = useState<Method>(methods[0] ?? 'MTN_MOMO');
  const [amountText, setAmountText] = useState('');
  const [reference, setReference] = useState('');
  const [payerPhone, setPayerPhone] = useState(formatPhone(memberPhone));
  const [payerName, setPayerName] = useState('');
  const [paidAt, setPaidAt] = useState(() => new Date());
  const [errors, setErrors] = useState<Record<string, string>>({});

  // null = after the current membership (as before); else the day they chose.
  const [startDate, setStartDate] = useState<string | null>(null);
  // From the last successful preview: what they already have and the days they may pick.
  const [calendar, setCalendar] = useState<{ ranges: TakenRange[]; firstFree: string; latest: string; afterCurrent: string | null } | null>(null);

  const preview = useMutation({
    mutationFn: (v: { optionId: string; startDate: string | null }) =>
      api<PortalPreview>('/portal/preview', { body: { priceOptionId: v.optionId, ...(v.startDate ? { startDate: v.startDate } : {}) } }),
    onSuccess: (p, v) => {
      setCalendar((old) => ({
        ranges: p.takenRanges,
        firstFree: p.firstFreeDate,
        latest: p.latestStartDate,
        afterCurrent: v.startDate ? (old?.afterCurrent ?? null) : p.startDate,
      }));
    },
  });
  useEffect(() => {
    if (kind === 'RENEW' && optionId) preview.mutate({ optionId, startDate });
    // Only when the choice changes (preview.mutate is stable enough; re-running on it would loop).
  }, [kind, optionId, startDate]);
  const repreview = () => {
    if (optionId) preview.mutate({ optionId, startDate });
  };

  // 409 OVERLAP / 400 startDate from the preview: shown under the date, with the first free day.
  const startError =
    isApiError(preview.error) && (preview.error.code === 'OVERLAP' || preview.error.field('startDate'))
      ? preview.error.code === 'OVERLAP'
        ? errorMessage(preview.error)
        : (preview.error.field('startDate') ?? null)
      : null;
  const overlapFree = isApiError(preview.error) && typeof preview.error.extra.firstFreeDate === 'string' ? preview.error.extra.firstFreeDate : null;

  const send = useMutation({
    mutationFn: (body: unknown) => api<PortalClaim>('/portal/claims', { body }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: keys.portalMe(memberId) });
      router.replace('/pay-sent');
    },
    onError: (e) => {
      // The credit changed since the preview (used elsewhere, or now covers it all): show the new numbers.
      if (isApiError(e) && (e.code === 'NO_CREDIT' || e.code === 'CREDIT_COVERS_ALL')) repreview();
      if (isApiError(e) && e.fieldErrors) {
        setErrors(Object.fromEntries(Object.keys(e.fieldErrors).map((k) => [k, e.field(k) ?? ''])));
      }
    },
  });

  const v = preview.variables;
  const selected = preview.data && !preview.error && v?.optionId === optionId && v.startDate === startDate ? preview.data : null;

  // Credit: offered when some of it would go to this membership (what they already owe is paid first).
  const [useCredit, setUseCredit] = useState(true);
  const credit = kind === 'RENEW' && selected && selected.credit.toThis > 0 ? selected.credit : null;
  const creditOn = !!credit && useCredit;
  const coversAll = creditOn && !!selected && credit.toThis >= selected.price;
  const toPay = kind === 'BALANCE' ? balance : selected ? selected.price - (creditOn ? credit.toThis : 0) : null;
  // Pre-fill what is left to send whenever it changes (they can still edit it).
  const [filledFor, setFilledFor] = useState<number | null>(null);
  if (toPay !== null && toPay !== filledFor) {
    setFilledFor(toPay);
    setAmountText(String(fromMinorUnits(toPay, currency)));
  }

  // Credit covers it all: renewed at once, no claim.
  const renew = useMutation({
    mutationFn: () =>
      api<PortalCreditRenewal>('/portal/renew-with-credit', {
        body: { priceOptionId: optionId, ...(startDate ? { startDate } : {}), expectedPrice: selected?.price ?? 0 },
      }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: keys.portal(memberId) });
      router.replace({
        pathname: '/pay-sent',
        params: { renewed: r.membership.priceOptionName ? `${r.membership.planName} · ${r.membership.priceOptionName}` : r.membership.planName, from: r.membership.startDate, to: r.membership.endDate, left: String(r.creditLeft) },
      });
    },
    onError: (e) => {
      if (isApiError(e) && (e.code === 'CREDIT_NOT_ENOUGH' || e.code === 'PRICE_CHANGED')) repreview();
    },
  });
  const creditStale = [send.error, renew.error].some((e) => isApiError(e) && ['NO_CREDIT', 'CREDIT_COVERS_ALL', 'CREDIT_NOT_ENOUGH', 'PRICE_CHANGED'].includes(e.code));

  const submit = () => {
    const amount = toMinorUnits(amountText, currency);
    const parsed = portalClaimSchema.safeParse({
      kind,
      priceOptionId: kind === 'RENEW' ? (optionId ?? undefined) : undefined,
      startDate: kind === 'RENEW' && startDate ? startDate : undefined,
      amount: amount ?? 0,
      method,
      reference: reference.trim() || null,
      payerPhone: payerPhone.trim() || undefined,
      payerName: payerName.trim() || undefined,
      paidAt: paidAt.toISOString(),
      ...(creditOn ? { useCredit: true } : {}),
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        const field = key === 'priceOptionId' ? 'planId' : key;
        const known = FIELD_MESSAGE[field];
        errs[field] ??= known ? (s[known] as string) : issue.message;
      }
      if (amount === null) errs.amount = s.badAmount;
      setErrors(errs);
      return;
    }
    setErrors({});
    send.mutate(parsed.data);
  };

  return (
    <Screen edges={['bottom']}>
      {/* 1. What for */}
      <Step n={1} title={s.step1}>
        {canRenew && balance > 0 ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Choice label={s.renew} icon="refresh" selected={kind === 'RENEW'} onPress={() => setKind('RENEW')} />
            <Choice label={s.whatIOwe} icon="wallet" selected={kind === 'BALANCE'} onPress={() => setKind('BALANCE')} />
          </View>
        ) : null}

        {kind === 'BALANCE' ? (
          <Card>
            <Text muted>{s.youOwe}</Text>
            <Text variant="title">{money(balance, currency)}</Text>
          </Card>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {plans.map((plan) =>
              plan.options.map((o) => (
                <PlanOption
                  key={o.id}
                  title={plan.options.length > 1 ? `${plan.name} · ${o.label}` : plan.name}
                  price={money(o.price, currency)}
                  was={o.onSale ? money(o.basePrice, currency) : null}
                  selected={optionId === o.id}
                  onPress={() => setOptionId(o.id)}
                />
              )),
            )}
            {errors.planId ? <Text style={{ color: c.danger }}>{errors.planId}</Text> : null}
            {selected ? (
              <Notice icon="calendar">
                {s.dates(money(selected.price, currency), calendarDate(selected.startDate), calendarDate(selected.endDate))}
                {selected.discountAmount > 0 ? s.save(money(selected.discountAmount, currency)) : ''}
              </Notice>
            ) : null}
            {optionId ? (
              <StartDate
                value={startDate}
                onChange={setStartDate}
                defaultStart={calendar?.afterCurrent ?? null}
                ranges={calendar?.ranges ?? []}
                firstFree={overlapFree ?? calendar?.firstFree ?? null}
                latest={calendar?.latest ?? null}
                error={startError ?? errors.startDate}
              />
            ) : null}
            {preview.error && !startError ? <ErrorBox message={errorMessage(preview.error)} /> : null}
            {credit && selected ? (
              <CreditBox credit={credit} price={selected.price} on={useCredit} onChange={setUseCredit} currency={currency} s={s} />
            ) : null}
          </View>
        )}
      </Step>

      {creditStale ? <Notice icon="refresh">{s.creditChanged}</Notice> : null}

      {coversAll ? (
        <>
          {renew.error && !creditStale ? <ErrorBox message={errorMessage(renew.error)} /> : null}
          <Button title={s.renewWithCredit} icon="wallet" kind="pop" loading={renew.isPending} onPress={() => renew.mutate()} />
          <Text variant="small" muted style={{ textAlign: 'center' }}>
            {s.renewNow}
          </Text>
        </>
      ) : (
        <PayAndTell>
      {/* 2. How to pay */}
      <Step n={2} title={s.step2}>
        <PayToDetails payTo={payTo} s={s} />
      </Step>

      {/* 3. Tell the gym */}
      <Step n={3} title={s.step3}>
        {methods.length > 1 ? (
          <View style={{ gap: spacing.xs }}>
            <Text variant="label">{s.how}</Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              {methods.map((m) => (
                <Choice key={m} label={methodLabel(m, s)} selected={method === m} onPress={() => setMethod(m)} />
              ))}
            </View>
          </View>
        ) : null}
        <Field
          label={s.amount(currency)}
          value={amountText}
          onChangeText={setAmountText}
          keyboardType="number-pad"
          placeholder="15000"
          error={errors.amount}
        />
        <Field
          label={s.reference}
          value={reference}
          onChangeText={setReference}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder={s.example}
          hint={s.referenceHint}
          error={errors.reference}
        />
        <Field
          label={s.fromNumber}
          value={payerPhone}
          onChangeText={setPayerPhone}
          keyboardType="phone-pad"
          error={errors.payerPhone}
        />
        <Field
          label={s.payerName}
          value={payerName}
          onChangeText={setPayerName}
          placeholder={s.optional}
          error={errors.payerName}
        />
        <WhenPaid value={paidAt} onChange={setPaidAt} error={errors.paidAt} />
      </Step>

      {send.error && !creditStale && !(isApiError(send.error) && send.error.fieldErrors) ? <ErrorBox message={errorMessage(send.error)} /> : null}
      {Object.keys(errors).length > 0 ? <Notice icon="alert-circle">{s.checkFields}</Notice> : null}

      <Button title={s.send} icon="paper-plane" kind="pop" loading={send.isPending} onPress={submit} />
      <Text variant="small" muted style={{ textAlign: 'center' }}>
        {creditOn ? s.afterCredit : s.after}
      </Text>
        </PayAndTell>
      )}
    </Screen>
  );
}

/** Steps 2 and 3 (pay, then tell the gym), not needed when credit pays for it all. */
function PayAndTell({ children }: { children: React.ReactNode }) {
  return <View style={{ gap: spacing.md }}>{children}</View>;
}

/** "Use my credit": what it pays (older debts first), and what is left to send. */
function CreditBox({
  credit,
  price,
  on,
  onChange,
  currency,
  s,
}: {
  credit: SaleCreditOutlook;
  price: number;
  on: boolean;
  onChange: (on: boolean) => void;
  currency: string;
  s: Str;
}) {
  const c = useColors();
  const rest = price - credit.toThis;
  return (
    <View style={[styles.credit, { borderColor: on ? c.primary : c.border, backgroundColor: c.surface }]}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        onPress={() => onChange(!on)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: TAP }}
      >
        <Ionicons name="wallet" size={22} color={on ? c.primary : c.textMuted} />
        <Text style={{ flex: 1, fontWeight: '600' }}>{s.useCredit(money(credit.available, currency))}</Text>
        <Switch value={on} onValueChange={onChange} trackColor={{ true: c.primary }} />
      </Pressable>
      {on ? (
        <View style={{ gap: 2, paddingLeft: 22 + spacing.sm }}>
          {credit.toAlreadyOwed > 0 ? <Text variant="small" muted>{s.creditOwed(money(credit.toAlreadyOwed, currency))}</Text> : null}
          <Text variant="small" muted>
            {s.creditThis(money(credit.toThis, currency))}
          </Text>
          <Text style={{ fontWeight: '700', marginTop: spacing.xs }}>{rest > 0 ? s.youPay(money(rest, currency)) : s.nothingToPay}</Text>
          {credit.left > 0 ? <Text variant="small" muted>{s.creditLeft(money(credit.left, currency))}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

function availableMethods(p: GymPaymentDetails): Method[] {
  const list: Method[] = [];
  if (p.momoPayCode || p.momoNumber) list.push('MTN_MOMO');
  if (p.airtelNumber) list.push('AIRTEL_MONEY');
  if (p.bankAccount) list.push('BANK_TRANSFER');
  return list.length ? list : ['MTN_MOMO'];
}

function PayToDetails({ payTo, s }: { payTo: GymPaymentDetails; s: Str }) {
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {payTo.momoPayCode ? (
        <PayLine
          title="MTN MoMo Pay"
          value={payTo.momoPayCode}
          detail={payTo.momoPayCodeName ? s.showsAs(payTo.momoPayCodeName) : s.dialCode(`*182*8*1*${payTo.momoPayCode}#`)}
          action={{ label: s.dial, icon: 'keypad', onPress: () => Linking.openURL(`tel:${encodeURIComponent(`*182*8*1*${payTo.momoPayCode}#`)}`) }}
        />
      ) : null}
      {payTo.momoNumber ? <PayLine title={s.momoNumber} value={formatPhone(payTo.momoNumber)} copy={payTo.momoNumber} detail={payTo.momoName ?? undefined} /> : null}
      {payTo.airtelNumber ? <PayLine title={s.airtelNumber} value={formatPhone(payTo.airtelNumber)} copy={payTo.airtelNumber} detail={payTo.airtelName ?? undefined} /> : null}
      {payTo.bankAccount ? (
        <PayLine title={payTo.bankName ?? s.bank} value={payTo.bankAccount} detail={payTo.bankAccountName ?? undefined} />
      ) : null}
      {payTo.note ? (
        <View style={{ padding: spacing.md }}>
          <Text muted>{payTo.note}</Text>
        </View>
      ) : null}
    </Card>
  );
}

function PayLine({
  title,
  value,
  detail,
  copy,
  action,
}: {
  title: string;
  value: string;
  detail?: string;
  copy?: string;
  action?: { label: string; icon: IconName; onPress: () => void };
}) {
  const c = useColors();
  const s = useStrings(S);
  const [copied, setCopied] = useState(false);
  const doCopy = async () => {
    await Clipboard.setStringAsync(copy ?? value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <View style={[styles.payLine, { borderBottomColor: c.border }]}>
      <View style={{ flex: 1 }}>
        <Text variant="small" muted>
          {title}
        </Text>
        <Text variant="heading" selectable>
          {value}
        </Text>
        {detail ? (
          <Text variant="small" muted>
            {detail}
          </Text>
        ) : null}
      </View>
      {action ? (
        <Button title={action.label} icon={action.icon} kind="secondary" onPress={action.onPress} />
      ) : (
        <Button title={copied ? s.copied : s.copy} icon={copied ? 'checkmark' : 'copy'} kind="secondary" onPress={() => void doCopy()} />
      )}
    </View>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={[styles.stepNo, { backgroundColor: c.primary }]}>
          <Text variant="label" style={{ color: c.onPrimary }}>
            {n}
          </Text>
        </View>
        <Text variant="heading">{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Choice({ label, icon, selected, onPress }: { label: string; icon?: IconName; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.surfaceMuted : c.surface }]}
    >
      {icon ? <Ionicons name={icon} size={20} color={selected ? c.primary : c.textMuted} /> : null}
      <Text style={{ fontWeight: selected ? '700' : '400' }}>{label}</Text>
      {selected ? <Ionicons name="checkmark-circle" size={18} color={c.primary} /> : null}
    </Pressable>
  );
}

function PlanOption({ title, price, was, selected, onPress }: { title: string; price: string; was: string | null; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.plan, { borderColor: selected ? c.primary : c.border, backgroundColor: c.surface }]}
    >
      <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={24} color={selected ? c.primary : c.textMuted} />
      <Text style={{ flex: 1, fontWeight: '600' }}>{title}</Text>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontWeight: '700' }}>{price}</Text>
        {was ? (
          <Text variant="small" muted style={{ textDecorationLine: 'line-through' }}>
            {was}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepNo: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  choice: { flexGrow: 1, minHeight: TAP, borderRadius: radius.md, borderWidth: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
  plan: { minHeight: TAP + 12, borderRadius: radius.md, borderWidth: 2, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  credit: { borderWidth: 2, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.xs },
  payLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
});
