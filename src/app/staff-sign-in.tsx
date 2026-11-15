import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { TextInput, View } from 'react-native';
import type { z } from 'zod';
import { Button, ErrorBox, Field, Screen, Text } from '@/components/ui';
import { api, errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { staffKeys } from '@/lib/queries';
import { loginSchema, type LoginResponse, type MeResponse } from '@/shared';
import { spacing } from '@/theme';

type Body = z.infer<typeof loginSchema>;

export default function StaffSignIn() {
  const { chooseMode, completeStaffSignIn } = useAuth();
  const qc = useQueryClient();
  const password = useRef<ComponentRef<typeof TextInput>>(null);
  const { control, handleSubmit, formState } = useForm<Body>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const login = useMutation({
    mutationFn: async (body: Body) => {
      const res = await api<LoginResponse>('/auth/login', { body: { email: body.email, password: body.password } });
      if (!res.tenantId) throw new Error("This account isn't linked to a gym. Ask the gym owner to invite you.");
      return res;
    },
    onSuccess: async (res) => {
      await completeStaffSignIn(res);
      // Role and permissions, so the door is ready (and works offline).
      const me = await api<MeResponse>('/auth/me').catch(() => null);
      if (me) qc.setQueryData(staffKeys.me, me);
    },
  });

  const submit = () => void handleSubmit((b) => login.mutate(b))();
  const fieldError = (name: string) => (isApiError(login.error) ? login.error.field(name) : undefined);

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs, marginTop: spacing.lg }}>
        <Text variant="title">Staff sign in</Text>
        <Text muted>Use the email and password you use for GymPin on the web.</Text>
      </View>

      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Field
            label="Email"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            placeholder="you@gym.rw"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => password.current?.focus()}
            error={formState.errors.email?.message ?? fieldError('email')}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Field
            ref={password}
            label="Password"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
            error={formState.errors.password?.message ?? fieldError('password')}
          />
        )}
      />

      {login.error && !fieldError('email') && !fieldError('password') ? (
        <ErrorBox
          message={
            isApiError(login.error) && login.error.code === 'INVALID_CREDENTIALS'
              ? 'Wrong email or password. Forgot it? Reset it on the GymPin website.'
              : isApiError(login.error)
                ? errorMessage(login.error)
                : (login.error as Error).message
          }
        />
      ) : null}

      <Button title="Sign in" icon="log-in" loading={login.isPending} onPress={submit} />
      <View style={{ flex: 1 }} />
      <Button title="I'm a member" kind="ghost" onPress={() => chooseMode('member')} />
    </Screen>
  );
}
