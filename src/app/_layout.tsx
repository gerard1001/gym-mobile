import { onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Loading } from '@/components/ui';
import { defineStrings, LanguageProvider, useStrings } from '@/i18n';
import { AuthProvider, useAuth } from '@/lib/auth';
import '@/lib/push';
import { PERSIST_MAX_AGE, persister, queryClient } from '@/lib/query';
import { useColors } from '@/theme';

// We have no NetInfo yet: assume online and let failed requests show cached data + an error.
onlineManager.setOnline(true);

const S = defineStrings({
  en: { claim: 'Payment to confirm', code: 'Enter code', pickGym: 'Choose your gym', pay: 'I paid', messages: 'Messages', post: 'News' },
  fr: { claim: 'Paiement à confirmer', code: 'Entrez le code', pickGym: 'Choisissez votre salle', pay: "J'ai payé", messages: 'Messages', post: 'Actualité' },
  rw: { claim: 'Ubwishyu bwo kwemeza', code: 'Andika kode', pickGym: 'Hitamo gym yawe', pay: 'Nishyuye', messages: 'Ubutumwa', post: 'Amakuru' },
});

function RootStack() {
  const { status } = useAuth();
  const c = useColors();
  const s = useStrings(S);
  if (status === 'loading') return <Loading />;
  const member = status === 'signedIn';
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.background },
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.text },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Protected guard={status === 'welcome'}>
        <Stack.Screen name="welcome" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'staffSignedOut'}>
        <Stack.Screen name="staff-sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'staffSignedIn'}>
        <Stack.Screen name="(staff)" options={{ headerShown: false }} />
        <Stack.Screen name="claim/[id]" options={{ title: s.claim }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="code" options={{ title: s.code }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'needsGym' || member}>
        <Stack.Screen name="pick-gym" options={{ title: s.pickGym, headerBackVisible: member }} />
      </Stack.Protected>
      <Stack.Protected guard={member}>
        <Stack.Screen name="(member)" options={{ headerShown: false }} />
        <Stack.Screen name="pay" options={{ title: s.pay }} />
        <Stack.Screen name="pay-sent" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="messages" options={{ title: s.messages }} />
        <Stack.Screen name="post/[id]" options={{ title: s.post }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: PERSIST_MAX_AGE }}>
        <LanguageProvider>
          <AuthProvider>
            <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
            <RootStack />
          </AuthProvider>
        </LanguageProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}
