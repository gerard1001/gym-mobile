import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { RefreshControl, Switch, View } from 'react-native';
import { Button, Card, ErrorBox, Notice, Row, Screen, Text } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useDoor } from '@/lib/door';
import { dayTime, timeAgo } from '@/lib/format';
import { staffKeys, useStaffMe } from '@/lib/queries';
import { useDoorSoundsSetting } from '@/lib/sounds';
import type { MeResponse } from '@/shared';
import { spacing, useColors } from '@/theme';

const RESULT_LABEL: Record<string, string> = {
  INVALID_CODE: 'Card did not check out',
  TOO_OLD: 'Too old to record',
  NOT_FOUND: 'Member not found',
  ARCHIVED: 'Member archived',
};

export default function More() {
  const me = useStaffMe();
  const door = useDoor();
  const { signOut } = useAuth();
  const qc = useQueryClient();
  const c = useColors();
  const [confirmOut, setConfirmOut] = useState(false);
  const [showGyms, setShowGyms] = useState(false);
  const [sounds, setSounds] = useDoorSoundsSetting();

  const switchGym = useMutation({
    mutationFn: async (tenantId: string) => {
      // Scans belong to the gym they were made at: send them first.
      if ((await door.sync()) > 0) throw new Error('Some door scans are not sent yet. Connect to the internet, tap "Send now", then switch.');
      await api('/auth/switch-tenant', { body: { tenantId } });
      const fresh = await api<MeResponse>('/auth/me');
      qc.clear();
      qc.setQueryData(staffKeys.me, fresh);
      await door.resetForNewGym();
    },
    onSuccess: () => setShowGyms(false),
  });

  const data = me.data;

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={() => void me.refetch()} />}>
      <Text variant="title">More</Text>

      {data ? (
        <Card style={{ gap: 4 }}>
          <Text variant="heading">{data.user.fullName}</Text>
          <Text muted>
            {roleLabel(data.role)} at {data.tenant?.name ?? 'no gym'}
            {data.branch ? ` · ${data.branch.name}` : ''}
          </Text>
          <Text variant="small" muted>
            {data.user.email}
          </Text>
        </Card>
      ) : me.error ? (
        <ErrorBox message={errorMessage(me.error)} onRetry={() => void me.refetch()} />
      ) : null}

      {/* Door sync */}
      <View style={{ gap: spacing.sm }}>
        <Text variant="heading">Door</Text>
        <Card style={{ gap: spacing.sm }}>
          <Text>
            {door.queue.length === 0
              ? 'All door scans are sent.'
              : `${door.queue.length} door ${door.queue.length === 1 ? 'scan is' : 'scans are'} waiting to be sent.`}
          </Text>
          {door.lastSyncAt ? (
            <Text variant="small" muted>
              Last sent {timeAgo(door.lastSyncAt)}
            </Text>
          ) : null}
          {door.list ? (
            <Text variant="small" muted>
              Door list: {door.list.members.length} members, updated {timeAgo(Date.parse(door.list.generatedAt))}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 }}>
            <Ionicons name={sounds ? 'volume-high' : 'volume-mute'} size={22} color={c.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>Door sounds</Text>
              <Text variant="small" muted>
                Ding = OK, two beeps = check, buzz = stop
              </Text>
            </View>
            <Switch value={sounds} onValueChange={setSounds} accessibilityLabel="Door sounds" trackColor={{ true: c.primary }} />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button title="Send now" icon="cloud-upload" kind="secondary" loading={door.syncing} disabled={!door.queue.length} onPress={() => void door.sync()} style={{ flex: 1 }} />
            <Button title="Update list" icon="refresh" kind="secondary" onPress={() => void door.refreshList()} style={{ flex: 1 }} />
          </View>
        </Card>
      </View>

      {door.problems.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="heading">Needs a look</Text>
          <Text variant="small" muted>
            These offline scans could not be recorded. Check with the member, then remove them from the list.
          </Text>
          {door.problems.map((p) => (
            <Card key={p.scan.id} style={{ gap: spacing.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Ionicons name="alert-circle" size={22} color={c.danger} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700' }}>{p.scan.name}</Text>
                  <Text variant="small" muted>
                    {dayTime(p.scan.scannedAt)} · {p.scan.letIn ? 'was let in' : 'was turned away'}
                  </Text>
                </View>
              </View>
              <Text style={{ color: c.danger, fontWeight: '600' }}>{RESULT_LABEL[p.result] ?? p.result}</Text>
              <Text muted>{p.message}</Text>
              <Button title="Remove" kind="ghost" icon="checkmark" onPress={() => void door.dismissProblem(p.scan.id)} />
            </Card>
          ))}
        </View>
      ) : null}

      {/* Gyms */}
      {data && data.gyms.length > 1 ? (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Row icon="business" label={data.tenant?.name ?? 'Gym'} detail={`Change gym (${data.gyms.length})`} onPress={() => setShowGyms((v) => !v)} />
          {showGyms
            ? data.gyms
                .filter((g) => g.id !== data.tenant?.id)
                .map((g) => <Row key={g.id} icon="swap-horizontal" label={g.name} detail={roleLabel(g.role)} onPress={() => switchGym.mutate(g.id)} />)
            : null}
        </Card>
      ) : null}
      {switchGym.isPending ? <Notice icon="sync">Switching gym…</Notice> : null}
      {switchGym.error ? <ErrorBox message={switchGym.error instanceof Error && !('code' in switchGym.error) ? switchGym.error.message : errorMessage(switchGym.error)} /> : null}

      <View style={{ flex: 1 }} />

      {confirmOut ? (
        <Card style={{ gap: spacing.sm, borderColor: c.danger }}>
          <Text style={{ fontWeight: '700' }}>
            {door.queue.length} door {door.queue.length === 1 ? 'scan has' : 'scans have'} not been sent. Signing out deletes {door.queue.length === 1 ? 'it' : 'them'}.
          </Text>
          <Button title="Sign out anyway" kind="danger" icon="log-out" onPress={() => void signOut()} />
          <Button title="Keep them, stay signed in" kind="secondary" onPress={() => setConfirmOut(false)} />
        </Card>
      ) : (
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Row
            icon="log-out"
            label="Sign out"
            detail="Removes the door list from this phone"
            danger
            onPress={async () => {
              if ((await door.sync()) > 0) setConfirmOut(true);
              else void signOut();
            }}
          />
        </Card>
      )}
    </Screen>
  );
}

function roleLabel(role: string | null): string {
  if (!role) return 'Staff';
  return role.charAt(0) + role.slice(1).toLowerCase().replace(/_/g, ' ');
}
