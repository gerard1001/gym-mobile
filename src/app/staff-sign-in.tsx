import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { TextInput, View } from 'react-native';
import type { z } from 'zod';
import { BackButton, Button, ErrorBox, Field, Screen, Text } from '@/components/ui';
import { api, errorMessage, isApiError } from '@/lib/api';
import { defineStrings, pick, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { staffKeys } from '@/lib/queries';
import { loginSchema, type LoginResponse, type MeResponse } from '@/shared';
import { spacing } from '@/theme';

type Body = z.infer<typeof loginSchema>;

const S = defineStrings({
  en: {
    noGym: "This account isn't linked to a gym. Ask the gym owner to invite you.",
    title: 'Staff sign in',
    intro: 'Use the email and password you use for GymPin on the web.',
    email: 'Email',
    password: 'Password',
    badEmail: 'Enter a valid email',
    needPassword: 'Enter your password',
    wrong: 'Wrong email or password. Forgot it? Reset it on the GymPin website.',
    signIn: 'Sign in',
    member: "I'm a member",
  },
  fr: {
    noGym: "Ce compte n'est lié à aucune salle. Demandez au propriétaire de la salle de vous inviter.",
    title: 'Connexion du personnel',
    intro: "Utilisez l'e-mail et le mot de passe de GymPin sur le web.",
    email: 'E-mail',
    password: 'Mot de passe',
    badEmail: 'Entrez un e-mail valide',
    needPassword: 'Entrez votre mot de passe',
    wrong: 'E-mail ou mot de passe incorrect. Oublié ? Réinitialisez-le sur le site GymPin.',
    signIn: 'Se connecter',
    member: 'Je suis membre',
  },
  rw: {
    noGym: 'Iyi konti ntifitanye isano na gym. Saba nyiri gym akwohereze ubutumire.',
    title: 'Kwinjira kw’abakozi',
    intro: 'Koresha imeyili n’ijambo ry’ibanga ukoresha kuri GymPin kuri interineti.',
    email: 'Imeyili',
    password: 'Ijambo ry’ibanga',
    badEmail: 'Andika imeyili nyayo',
    needPassword: 'Andika ijambo ry’ibanga',
    wrong: 'Imeyili cyangwa ijambo ry’ibanga si byo. Waryibagiwe? Rihindure ku rubuga rwa GymPin.',
    signIn: 'Injira',
    member: 'Ndi umunyamuryango',
  },
});

export default function StaffSignIn() {
  const { chooseMode, resetMode, completeStaffSignIn } = useAuth();
  const s = useStrings(S);
  const qc = useQueryClient();
  const password = useRef<ComponentRef<typeof TextInput>>(null);
  const { control, handleSubmit, formState } = useForm<Body>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const login = useMutation({
    mutationFn: async (body: Body) => {
      const res = await api<LoginResponse>('/auth/login', { body: { email: body.email, password: body.password } });
      if (!res.tenantId) throw new Error(pick(S).noGym);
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
      <BackButton onPress={() => void resetMode()} />
      <View style={{ gap: spacing.xs }}>
        <Text variant="title">{s.title}</Text>
        <Text muted>{s.intro}</Text>
      </View>

      <Controller
        control={control}
        name="email"
        render={({ field }) => (
          <Field
            label={s.email}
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
            error={formState.errors.email ? s.badEmail : fieldError('email')}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <Field
            ref={password}
            label={s.password}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
            error={formState.errors.password ? s.needPassword : fieldError('password')}
          />
        )}
      />

      {login.error && !fieldError('email') && !fieldError('password') ? (
        <ErrorBox
          message={
            isApiError(login.error) && login.error.code === 'INVALID_CREDENTIALS'
              ? s.wrong
              : isApiError(login.error)
                ? errorMessage(login.error)
                : (login.error as Error).message
          }
        />
      ) : null}

      <Button title={s.signIn} icon="log-in" loading={login.isPending} onPress={submit} />
      <View style={{ flex: 1 }} />
      <Button title={s.member} kind="ghost" onPress={() => chooseMode('member')} />
    </Screen>
  );
}
