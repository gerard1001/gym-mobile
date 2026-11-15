import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { DoorProvider } from '@/lib/door';
import { useCan, useStaffMe } from '@/lib/queries';
import { useColors } from '@/theme';

/** Staff tabs. Members and Money come later (4 tabs at most). */
export default function StaffTabs() {
  const c = useColors();
  const me = useStaffMe();
  const can = useCan();
  // Until /auth/me is known (first start offline: the cached one), try; the server refuses if not allowed.
  const door = !me.data || can('attendance.checkin');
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
          options={{ title: 'Door', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'scan' : 'scan-outline'} size={24} color={color as string} /> }}
        />
        <Tabs.Screen
          name="more"
          options={{ title: 'More', tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? 'menu' : 'menu-outline'} size={24} color={color as string} /> }}
        />
      </Tabs>
    </DoorProvider>
  );
}
