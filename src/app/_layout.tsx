import { onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Loading } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { PERSIST_MAX_AGE, persister, queryClient } from '@/lib/query';
import { useColors } from '@/theme';

// We have no NetInfo yet: assume online and let failed requests show cached data + an error.
onlineManager.setOnline(true);

function RootStack() {
  const { status } = useAuth();
  const c = useColors();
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
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="code" options={{ title: 'Enter code' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'needsGym' || member}>
        <Stack.Screen name="pick-gym" options={{ title: 'Choose your gym', headerBackVisible: member }} />
      </Stack.Protected>
      <Stack.Protected guard={member}>
        <Stack.Screen name="(member)" options={{ headerShown: false }} />
        <Stack.Screen name="pay" options={{ title: 'I paid' }} />
        <Stack.Screen name="pay-sent" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: PERSIST_MAX_AGE }}>
        <AuthProvider>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <RootStack />
        </AuthProvider>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}
