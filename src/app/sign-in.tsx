import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { BackButton, Button, ErrorBox, Field, Screen, Text } from '@/components/ui';
import { api, isApiError, errorMessage } from '@/lib/api';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { memberCodeRequestSchema, type MemberCodeSent } from '@/shared';
import { radius, spacing, TAP, useColors } from '@/theme';

type Input = z.input<typeof memberCodeRequestSchema>;
type Body = z.output<typeof memberCodeRequestSchema>;

const S = defineStrings({
  en: {
    title: 'Sign in',
    intro: "Use the phone number your gym has for you. We'll send you a 6-digit code.",
    phone: 'Phone number',
    badPhone: 'Enter a valid phone number, e.g. 0788 123 456',
    sendBy: 'Send the code by',
    send: 'Send code',
    staff: 'I work at a gym',
  },
  fr: {
    title: 'Connexion',
    intro: 'Utilisez le numéro que votre salle a pour vous. Nous vous enverrons un code à 6 chiffres.',
    phone: 'Numéro de téléphone',
    badPhone: 'Entrez un numéro valide, ex. 0788 123 456',
    sendBy: 'Recevoir le code par',
    send: 'Envoyer le code',
    staff: 'Je travaille dans une salle',
  },
  rw: {
    title: 'Injira',
    intro: 'Koresha nimero ya telefoni gym yawe ifite. Turakoherereza kode y’imibare 6.',
    phone: 'Nimero ya telefoni',
    badPhone: 'Andika nimero nyayo, urugero 0788 123 456',
    sendBy: 'Ohereza kode kuri',
    send: 'Ohereza kode',
    staff: 'Nkora kuri gym',
  },
});

export default function SignIn() {
  const { chooseMode, resetMode } = useAuth();
  const s = useStrings(S);
  const { control, handleSubmit, watch, setValue, formState } = useForm<Input, unknown, Body>({
    resolver: zodResolver(memberCodeRequestSchema),
    defaultValues: { phone: '', channel: 'SMS' },
  });
  const channel = watch('channel') ?? 'SMS';

  const send = useMutation({
    mutationFn: (body: Body) => api<MemberCodeSent>('/member-auth/code', { body }),
    onSuccess: (sent, body) => goToCode(body, sent.sentTo, sent.resendAfterSeconds),
    onError: (e, body) => {
      // A code was sent a moment ago: it still works, so go and type it.
      if (isApiError(e) && e.code === 'CODE_RECENTLY_SENT') {
        goToCode(body, '', Number(e.extra.retryAfterSeconds ?? 60));
      }
    },
  });

  const showError = send.error && !(isApiError(send.error) && send.error.code === 'CODE_RECENTLY_SENT');

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <BackButton onPress={() => void resetMode()} />
      <View style={{ gap: spacing.xs }}>
        <Text variant="title">{s.title}</Text>
        <Text muted>{s.intro}</Text>
      </View>

      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <Field
            label={s.phone}
            placeholder="0788 123 456"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="send"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            onSubmitEditing={() => void handleSubmit((b) => send.mutate(b))()}
            error={formState.errors.phone ? s.badPhone : isApiError(send.error) ? send.error.field('phone') : undefined}
          />
        )}
      />

      <View style={{ gap: spacing.xs }}>
        <Text variant="label">{s.sendBy}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <ChannelOption icon="chatbox" label="SMS" selected={channel === 'SMS'} onPress={() => setValue('channel', 'SMS')} />
          <ChannelOption icon="logo-whatsapp" label="WhatsApp" selected={channel === 'WHATSAPP'} onPress={() => setValue('channel', 'WHATSAPP')} />
        </View>
      </View>

      {showError ? <ErrorBox message={errorMessage(send.error)} /> : null}

      <Button title={s.send} icon="arrow-forward" loading={send.isPending} onPress={() => void handleSubmit((b) => send.mutate(b))()} />

      <View style={{ flex: 1 }} />
      <Button title={s.staff} kind="ghost" onPress={() => chooseMode('staff')} />
    </Screen>
  );
}

function goToCode(body: Body, sentTo: string, resendAfter: number) {
  router.push({ pathname: '/code', params: { phone: body.phone, channel: body.channel, sentTo, resendAfter: String(resendAfter) } });
}

function ChannelOption({
  icon,
  label,
  selected,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.option,
        { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.surfaceMuted : c.surface },
      ]}
    >
      <Ionicons name={icon} size={22} color={selected ? c.primary : c.textMuted} />
      <Text style={{ fontWeight: selected ? '700' : '400' }}>{label}</Text>
      {selected ? <Ionicons name="checkmark-circle" size={20} color={c.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    flex: 1,
    minHeight: TAP + 4,
    borderRadius: radius.md,
    borderWidth: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
});
