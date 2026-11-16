import { useMutation } from '@tanstack/react-query';
import * as Device from 'expo-device';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { Button, ErrorBox, Field, Screen, Text } from '@/components/ui';
import { api, errorMessage, isApiError } from '@/lib/api';
import { defineStrings, getLang, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { formatPhone, type MemberCodeSent, type MemberLogin } from '@/shared';
import { spacing } from '@/theme';

type Channel = 'SMS' | 'WHATSAPP';

const S = defineStrings({
  en: {
    check: (ch: string) => `Check your ${ch}`,
    sent: (to: string) => `We sent a 6-digit code to ${to}. It can take a minute to arrive.`,
    code: 'Code',
    signIn: 'Sign in',
    wait: (n: number) => `No code? You can ask for a new one in ${n}s.`,
    again: (ch: string) => `Send a new code by ${ch}`,
    instead: (ch: string) => `Send by ${ch} instead`,
    wrong: (n: number) => `That code is not right. ${n} ${n === 1 ? 'try' : 'tries'} left.`,
    wrongLast: 'That code is not right. Ask for a new code.',
    expired: 'That code has expired. Ask for a new code below.',
    noMember: "This number isn't a member at any gym on GymPin. Ask your gym to add you, or check the number.",
  },
  fr: {
    check: (ch: string) => `Regardez vos messages ${ch}`,
    sent: (to: string) => `Nous avons envoyé un code à 6 chiffres au ${to}. Il peut mettre une minute à arriver.`,
    code: 'Code',
    signIn: 'Se connecter',
    wait: (n: number) => `Pas de code ? Vous pourrez en demander un nouveau dans ${n} s.`,
    again: (ch: string) => `Nouveau code par ${ch}`,
    instead: (ch: string) => `Recevoir par ${ch} plutôt`,
    wrong: (n: number) => `Ce code n'est pas bon. Encore ${n} essai${n === 1 ? '' : 's'}.`,
    wrongLast: "Ce code n'est pas bon. Demandez un nouveau code.",
    expired: 'Ce code a expiré. Demandez un nouveau code ci-dessous.',
    noMember: "Ce numéro n'est membre d'aucune salle sur GymPin. Demandez à votre salle de vous ajouter, ou vérifiez le numéro.",
  },
  rw: {
    check: (ch: string) => `Reba ubutumwa bwawe bwa ${ch}`,
    sent: (to: string) => `Twohereje kode y’imibare 6 kuri ${to}. Ishobora gutinda umunota umwe.`,
    code: 'Kode',
    signIn: 'Injira',
    wait: (n: number) => `Nta kode wabonye? Uzasaba indi mu masegonda ${n}.`,
    again: (ch: string) => `Ohereza kode nshya kuri ${ch}`,
    instead: (ch: string) => `Ohereza kuri ${ch} aho`,
    wrong: (n: number) => `Iyo kode si yo. Usigaje kugerageza ${n}.`,
    wrongLast: 'Iyo kode si yo. Saba kode nshya.',
    expired: 'Iyo kode yarangiye. Saba kode nshya hepfo.',
    noMember: 'Iyi nimero ntabwo ari iy’umunyamuryango wa gym iyo ari yo yose kuri GymPin. Saba gym yawe ikwandike, cyangwa urebe nimero.',
  },
});
type Str = (typeof S)['en'];

export default function Code() {
  const params = useLocalSearchParams<{ phone: string; channel: Channel; sentTo?: string; resendAfter?: string }>();
  const { completeSignIn } = useAuth();
  const s = useStrings(S);
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(Number(params.resendAfter ?? 60));
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [channel, setChannel] = useState<Channel>(params.channel === 'WHATSAPP' ? 'WHATSAPP' : 'SMS');
  const [sentTo, setSentTo] = useState(params.sentTo || formatPhone(params.phone));
  const channelName = channel === 'WHATSAPP' ? 'WhatsApp' : 'SMS';
  const otherChannel: Channel = channel === 'WHATSAPP' ? 'SMS' : 'WHATSAPP';

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = useMutation({
    mutationFn: (c: string) =>
      api<MemberLogin>('/member-auth/verify', {
        body: {
          phone: params.phone,
          code: c,
          deviceName: Device.deviceName ?? Device.modelName ?? undefined,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
          // Gyms without a language for this member start sending messages in it.
          language: getLang(),
        },
      }),
    // Navigation happens by itself: the sign-in screens close once signed in.
    onSuccess: (login) => completeSignIn(login),
    onError: () => {
      setCode('');
      input.current?.focus();
    },
  });

  const resend = useMutation({
    mutationFn: (ch: Channel) => api<MemberCodeSent>('/member-auth/code', { body: { phone: params.phone, channel: ch } }),
    onSuccess: (sent) => {
      setWait(sent.resendAfterSeconds);
      setChannel(sent.channel);
      setSentTo(sent.sentTo);
      verify.reset();
    },
    onError: (e) => {
      if (isApiError(e) && typeof e.extra.retryAfterSeconds === 'number') setWait(e.extra.retryAfterSeconds);
    },
  });

  const onChange = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !verify.isPending) verify.mutate(digits);
  };

  return (
    <Screen edges={['bottom']} contentStyle={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <Text variant="title">{s.check(channelName)}</Text>
        <Text muted>{s.sent(sentTo)}</Text>
      </View>

      <Field
        ref={input}
        label={s.code}
        value={code}
        onChangeText={onChange}
        placeholder="123456"
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
        style={{ fontSize: 28, letterSpacing: 8, textAlign: 'center' }}
      />

      {verify.error ? <ErrorBox message={verifyErrorMessage(verify.error, s)} /> : null}
      {resend.error ? <ErrorBox message={errorMessage(resend.error)} /> : null}

      <Button title={s.signIn} icon="log-in" loading={verify.isPending} disabled={code.length !== 6} onPress={() => verify.mutate(code)} />

      <View style={{ gap: spacing.sm }}>
        {wait > 0 ? (
          <Text muted style={{ textAlign: 'center' }}>
            {s.wait(wait)}
          </Text>
        ) : (
          <>
            <Button title={s.again(channelName)} kind="secondary" icon="refresh" loading={resend.isPending} onPress={() => resend.mutate(channel)} />
            <Button
              title={s.instead(otherChannel === 'SMS' ? 'SMS' : 'WhatsApp')}
              kind="ghost"
              disabled={resend.isPending}
              onPress={() => resend.mutate(otherChannel)}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

function verifyErrorMessage(e: unknown, s: Str): string {
  if (!isApiError(e)) return errorMessage(e);
  switch (e.code) {
    case 'CODE_WRONG': {
      const left = Number(e.extra.attemptsLeft);
      return Number.isFinite(left) && left > 0 ? s.wrong(left) : s.wrongLast;
    }
    case 'CODE_EXPIRED':
      return s.expired;
    case 'NO_MEMBERSHIP':
      return s.noMember;
    default:
      return errorMessage(e);
  }
}
