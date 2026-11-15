import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { Button, ErrorBox, Field, Screen, Text } from '@/components/ui';
import { api, isApiError, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { memberCodeRequestSchema, type MemberCodeSent } from '@/shared';
import { radius, spacing, TAP, useColors } from '@/theme';

type Input = z.input<typeof memberCodeRequestSchema>;
type Body = z.output<typeof memberCodeRequestSchema>;
type Channel = Body['channel'];

export default function SignIn() {
  const { chooseMode } = useAuth();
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
      <View style={{ gap: spacing.xs, marginTop: spacing.lg }}>
        <Text variant="title">Sign in</Text>
        <Text muted>Use the phone number your gym has for you. We'll send you a 6-digit code.</Text>
      </View>

      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <Field
            label="Phone number"
            placeholder="0788 123 456"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="send"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            onSubmitEditing={() => void handleSubmit((b) => send.mutate(b))()}
            error={formState.errors.phone?.message ?? (isApiError(send.error) ? send.error.field('phone') : undefined)}
          />
        )}
      />

      <View style={{ gap: spacing.xs }}>
        <Text variant="label">Send the code by</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <ChannelOption icon="chatbox" label="SMS" selected={channel === 'SMS'} onPress={() => setValue('channel', 'SMS')} />
          <ChannelOption icon="logo-whatsapp" label="WhatsApp" selected={channel === 'WHATSAPP'} onPress={() => setValue('channel', 'WHATSAPP')} />
        </View>
      </View>

      {showError ? <ErrorBox message={errorMessage(send.error)} /> : null}

      <Button title="Send code" icon="arrow-forward" loading={send.isPending} onPress={() => void handleSubmit((b) => send.mutate(b))()} />

      <View style={{ flex: 1 }} />
      <Button title="I work at a gym" kind="ghost" onPress={() => chooseMode('staff')} />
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
