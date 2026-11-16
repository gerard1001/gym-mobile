import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { useNotificationTaps, usePushRegistration } from '@/lib/push';
import { defineStrings, useStrings } from '@/i18n';
import { DoorProvider } from '@/lib/door';
import { useLanguageSync } from '@/lib/language-sync';

const S = defineStrings({
  en: { door: 'Door', more: 'More' },
  fr: { door: 'Entrée', more: 'Plus' },
  rw: { door: 'Umuryango', more: 'Ibindi' },
});
import { useCan, useStaffMe } from '@/lib/queries';
import { useColors } from '@/theme';

/** Staff tabs. Members and Money come later (4 tabs at most). */
export default function StaffTabs() {
  const c = useColors();
  const me = useStaffMe();
  const can = useCan();
  const s = useStrings(S);
  // Until /auth/me is known (first start offline: the cached one), try; the server refuses if not allowed.
  const door = !me.data || can('attendance.checkin');
  usePushRegistration('staff', true);
  useLanguageSync('staff', me.data ? me.data.user.language : undefined);
  useNotificationTaps((d) => {
    if (d.kind === 'claim.new' && d.claimId) router.push({ pathname: '/claim/[id]', params: { id: d.claimId } });
  });
  return (
    <DoorProvider enabled={door}>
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
          name="door"
          options={{ title: s.door, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'scan' : 'scan-outline'} size={24} color={color as string} /> }}
        />
        <Tabs.Screen
          name="more"
          options={{ title: s.more, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'menu' : 'menu-outline'} size={24} color={color as string} /> }}
        />
      </Tabs>
    </DoorProvider>
  );
}
