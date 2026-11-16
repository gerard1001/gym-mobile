import { Ionicons } from '@expo/vector-icons';
import { FlatList, RefreshControl, View } from 'react-native';
import { Card, ErrorBox, Loading, Text } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { dayTime } from '@/lib/format';
import { useMessages } from '@/lib/queries';
import type { PortalMessage } from '@/shared';
import { defineStrings, useStrings } from '@/i18n';
import { spacing, useColors } from '@/theme';

const S = defineStrings({
  en: { app: 'App', empty: 'No messages from the gym in the last 90 days. Reminders and payment answers show up here.', noText: '(no text)' },
  fr: { app: 'Appli', empty: 'Aucun message de la salle ces 90 derniers jours. Les rappels et réponses aux paiements apparaissent ici.', noText: '(sans texte)' },
  rw: { app: 'Porogaramu', empty: 'Nta butumwa bwa gym mu minsi 90 ishize. Ibibutsa n’ibisubizo ku bwishyu bigaragara hano.', noText: '(nta nyandiko)' },
});

const CHANNEL: Record<PortalMessage['channel'], { label: string; icon: 'notifications' | 'logo-whatsapp' | 'chatbox' }> = {
  PUSH: { label: 'App', icon: 'notifications' },
  WHATSAPP: { label: 'WhatsApp', icon: 'logo-whatsapp' },
  SMS: { label: 'SMS', icon: 'chatbox' },
};

/** What the gym sent this member in the last 90 days (app, WhatsApp, SMS), newest first. */
export default function Messages() {
  const messages = useMessages();
  const c = useColors();
  const s = useStrings(S);
  if (messages.isPending) return <Loading />;
  return (
    <FlatList
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, flexGrow: 1 }}
      data={messages.data ?? []}
      keyExtractor={(m) => m.id}
      refreshControl={<RefreshControl refreshing={messages.isRefetching} onRefresh={() => void messages.refetch()} />}
      ListHeaderComponent={messages.error ? <ErrorBox message={errorMessage(messages.error)} onRetry={() => void messages.refetch()} /> : undefined}
      ListEmptyComponent={
        messages.data ? (
          <View style={{ alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl }}>
            <Ionicons name="mail-open" size={40} color={c.textMuted} />
            <Text muted style={{ textAlign: 'center' }}>
              {s.empty}
            </Text>
          </View>
        ) : undefined
      }
      renderItem={({ item }) => {
        const ch = CHANNEL[item.channel];
        return (
          <Card style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Ionicons name={ch.icon} size={16} color={c.textMuted} />
              <Text variant="small" muted style={{ flex: 1 }}>
                {item.channel === 'PUSH' ? s.app : ch.label} · {dayTime(item.sentAt ?? item.createdAt)}
              </Text>
            </View>
            <Text>{item.body ?? s.noText}</Text>
          </Card>
        );
      }}
    />
  );
}
