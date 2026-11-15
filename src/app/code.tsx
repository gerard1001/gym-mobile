import { useMutation } from '@tanstack/react-query';
import * as Device from 'expo-device';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { Button, ErrorBox, Field, Screen, Text } from '@/components/ui';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatPhone, type MemberCodeSent, type MemberLogin } from '@/shared';
import { spacing } from '@/theme';

type Channel = 'SMS' | 'WHATSAPP';

export default function Code() {
  const params = useLocalSearchParams<{ phone: string; channel: Channel; sentTo?: string; resendAfter?: string }>();
  const { completeSignIn } = useAuth();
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
        <Text variant="title">Check your {channelName}</Text>
        <Text muted>
          We sent a 6-digit code to {sentTo}. It can take a minute to arrive.
        </Text>
      </View>

      <Field
        ref={input}
        label="Code"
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

      {verify.error ? <ErrorBox message={verifyErrorMessage(verify.error)} /> : null}
      {resend.error ? <ErrorBox message={errorMessage(resend.error)} /> : null}

      <Button title="Sign in" icon="log-in" loading={verify.isPending} disabled={code.length !== 6} onPress={() => verify.mutate(code)} />

      <View style={{ gap: spacing.sm }}>
        {wait > 0 ? (
          <Text muted style={{ textAlign: 'center' }}>
            No code? You can ask for a new one in {wait}s.
          </Text>
        ) : (
          <>
            <Button title={`Send a new code by ${channelName}`} kind="secondary" icon="refresh" loading={resend.isPending} onPress={() => resend.mutate(channel)} />
            <Button
              title={`Send by ${otherChannel === 'SMS' ? 'SMS' : 'WhatsApp'} instead`}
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

function verifyErrorMessage(e: unknown): string {
  if (!isApiError(e)) return errorMessage(e);
  switch (e.code) {
    case 'CODE_WRONG': {
      const left = Number(e.extra.attemptsLeft);
      return Number.isFinite(left) && left > 0
        ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.`
        : 'That code is not right. Ask for a new code.';
    }
    case 'CODE_EXPIRED':
      return 'That code has expired. Ask for a new code below.';
    case 'NO_MEMBERSHIP':
      return "This number isn't a member at any gym on GymPin. Ask your gym to add you, or check the number.";
    default:
      return e.message;
  }
}
