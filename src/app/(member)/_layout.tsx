import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useLanguageSync } from '@/lib/language-sync';
import { useMemberMe } from '@/lib/queries';
import { useNotificationTaps, usePushRegistration } from '@/lib/push';
import { useColors } from '@/theme';

const S = defineStrings({
  en: { home: 'Home', card: 'Card', gym: 'Gym', me: 'Me' },
  fr: { home: 'Accueil', card: 'Carte', gym: 'Salle', me: 'Moi' },
  rw: { home: 'Ahabanza', card: 'Ikarita', gym: 'Gym', me: 'Njye' },
});

/** Member tabs (4 at most). */
export default function MemberTabs() {
  const c = useColors();
  const { memberId, selectGym } = useAuth();
  const s = useStrings(S);
  usePushRegistration('member', true);
  const me = useMemberMe();
  useLanguageSync('member', me.data ? me.data.language : undefined);
  useNotificationTaps(async (d) => {
    // Open the gym the message is about.
    if (d.memberId && d.memberId !== memberId) await selectGym(d.memberId).catch(() => undefined);
    if (d.kind.startsWith('reminder.') || d.kind.startsWith('claim.')) router.navigate('/home');
    else router.push('/messages');
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, minHeight: 60 },
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{ title: s.home, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={color as string} /> }}
      />
      <Tabs.Screen
        name="card"
        options={{ title: s.card, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'qr-code' : 'qr-code-outline'} size={24} color={color as string} /> }}
      />
      <Tabs.Screen
        name="gym"
        options={{ title: s.gym, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'barbell' : 'barbell-outline'} size={24} color={color as string} /> }}
      />
      <Tabs.Screen
        name="me"
        options={{ title: s.me, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'person' : 'person-outline'} size={24} color={color as string} /> }}
      />
    </Tabs>
  );
}
