import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DoorResultView, needsDecision, resultTone, type DoorResult, type DoorTarget } from '@/components/door-result';
import { StatusBadge } from '@/components/status';
import { Button, Text } from '@/components/ui';
import { api, isApiError } from '@/lib/api';
import { searchDoorList, findByCode } from '@/lib/door-code';
import { useDoor } from '@/lib/door';
import { clock, instantDate, timeAgo } from '@/lib/format';
import { useCan, useStaffMe } from '@/lib/queries';
import { playDoorSound, prepareDoorSounds } from '@/lib/sounds';
import type { CheckInResponse, DoorView, GlobalSearch, MembershipStatus } from '@/shared';
import { radius, spacing, TAP, type, useColors } from '@/theme';

/** Online answers wait this long before falling back to the saved list. */
const DOOR_TIMEOUT_MS = 6000;
/** A finished result goes back to scanning by itself. */
const AUTO_NEXT_MS = 3500;

interface Hit {
  id: string;
  fullName: string;
  memberNumber: string;
  photoUrl: string | null;
  status: MembershipStatus | null;
  message: string | null;
}

/**
 * The door, online first:
 * - scan: GET /attendance/status; green → check in straight away; amber / red → staff decide.
 * - search pick: always staff decide (a wrong tap must not record a visit).
 * - no network: the saved door list, staff decide, the scan is queued.
 * Nothing is recorded before staff choose, except a green scan.
 */
export default function Door() {
  const can = useCan();
  const me = useStaffMe();
  const door = useDoor();
  const c = useColors();
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const [result, setResult] = useState<DoorResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  const lastScan = useRef<{ text: string; at: number } | null>(null);
  const autoNext = useRef<ReturnType<typeof setTimeout> | null>(null);
  const branchId = me.data?.branch?.id;

  useEffect(() => {
    void prepareDoorSounds();
  }, []);

  const done = useCallback(() => {
    if (autoNext.current) clearTimeout(autoNext.current);
    setResult(null);
    setQ('');
    setHits([]);
  }, []);

  const show = useCallback(
    (r: DoorResult, opts: { sound?: boolean } = {}) => {
      setResult(r);
      const tone = resultTone(r);
      if (opts.sound !== false) {
        if (tone === 'go') playDoorSound('ok');
        else if (tone === 'warn') playDoorSound('check');
        else if (tone === 'stop') playDoorSound('stop');
      }
      void Haptics.notificationAsync(
        tone === 'go' ? Haptics.NotificationFeedbackType.Success : tone === 'stop' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Warning,
      );
      if (autoNext.current) clearTimeout(autoNext.current);
      if (!needsDecision(r) && r.kind !== 'error') autoNext.current = setTimeout(done, AUTO_NEXT_MS);
    },
    [done],
  );

  const showOffline = useCallback(
    (target: DoorTarget) => {
      door.markOnline(false);
      const list = door.list;
      const member = list ? ('qr' in target ? findByCode(list, target.qr) : (list.members.find((m) => m.id === target.memberId) ?? null)) : null;
      show({ kind: 'offline', member, target });
    },
    [door, show],
  );

  const showError = useCallback(
    (e: unknown) => {
      if (isApiError(e) && e.code === 'QR_EXPIRED') {
        show({ kind: 'error', title: 'Old code', message: 'This code has expired (a screenshot, or the phone clock is wrong). Ask them to open their card again.' });
      } else if (isApiError(e) && e.code === 'QR_INVALID') {
        show({ kind: 'error', title: 'Card not valid', message: `${e.message}. Ask them to sign in to the app again, or search by name.` });
      } else {
        show({ kind: 'error', title: 'Problem', message: isApiError(e) ? e.message : 'Something went wrong. Try again.' });
      }
    },
    [show],
  );

  /** POST /attendance/check-in: records the visit (or, without an override, a refused attempt). */
  const record = useCallback(
    (target: DoorTarget, override?: string) =>
      api<CheckInResponse>('/attendance/check-in', {
        body: { ...target, ...(branchId ? { branchId } : {}), ...(override ? { override: { reason: override } } : {}) },
        timeoutMs: DOOR_TIMEOUT_MS,
      }),
    [branchId],
  );

  /** Ask the server what the door says, then check in at once (green scan) or let staff decide. */
  const lookUp = useCallback(
    async (target: DoorTarget) => {
      setBusy(true);
      try {
        const q = 'qr' in target ? `qr=${encodeURIComponent(target.qr)}` : `memberId=${target.memberId}`;
        const view = await api<DoorView>(`/attendance/status?${q}${branchId ? `&branchId=${branchId}` : ''}`, { timeoutMs: DOOR_TIMEOUT_MS });
        door.markOnline(true);
        if ('qr' in target && view.allowed && !view.warning && !view.blocked) {
          show({ kind: 'online', res: await record(target) });
        } else {
          show({ kind: 'preview', view, target });
        }
      } catch (e) {
        if (isApiError(e) && e.isNetwork) showOffline(target);
        else showError(e);
      } finally {
        setBusy(false);
      }
    },
    [branchId, door, record, show, showError, showOffline],
  );

  /** Queue an offline decision; it is sent when the server answers again. */
  const queue = useCallback(
    async (target: DoorTarget, name: string, letIn: boolean) => {
      await door.enqueue({ ...target, ...(branchId ? { branchId } : {}), letIn, name });
      show({ kind: 'decided', name, letIn, queued: true }, { sound: letIn });
    },
    [branchId, door, show],
  );

  const nameOf = (r: DoorResult): string =>
    r.kind === 'preview' ? r.view.member.fullName : r.kind === 'online' ? r.res.member.fullName : r.kind === 'offline' ? (r.member?.fullName ?? 'Unknown card') : '';

  const letIn = async (reason?: string) => {
    if (!result) return;
    setBusy(true);
    try {
      if (result.kind === 'offline') {
        await queue(result.target, nameOf(result), true);
      } else if (result.kind === 'preview' || result.kind === 'online') {
        const target: DoorTarget = result.kind === 'preview' ? result.target : { memberId: result.res.member.id };
        try {
          show({ kind: 'online', res: await record(target, reason) });
        } catch (e) {
          // Lost the network between the status and the decision: keep the decision.
          if (isApiError(e) && e.isNetwork) {
            door.markOnline(false);
            await queue(target, nameOf(result), true);
          } else showError(e);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const turnAway = async () => {
    if (!result) return;
    setBusy(true);
    try {
      const name = nameOf(result);
      if (result.kind === 'offline') {
        await queue(result.target, name, false);
      } else {
        // A blocked member's attempt is worth keeping (the web shows refused visits); others leave no trace.
        if (result.kind === 'preview' && result.view.blocked) {
          await record(result.target).catch((e) => {
            if (isApiError(e) && e.isNetwork) return door.enqueue({ ...result.target, ...(branchId ? { branchId } : {}), letIn: false, name });
          });
        }
        show({ kind: 'decided', name, letIn: false, queued: false }, { sound: false });
      }
    } finally {
      setBusy(false);
    }
  };

  const onScan = useCallback(
    ({ data }: { data: string }) => {
      if (result || busy) return;
      const now = Date.now();
      // The camera reports the same code many times a second.
      if (lastScan.current && lastScan.current.text === data && now - lastScan.current.at < 4000) return;
      lastScan.current = { text: data, at: now };
      void lookUp({ qr: data });
    },
    [busy, lookUp, result],
  );

  // Search: the server when online (fuzzy), the saved list when not.
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) {
      setHits([]);
      return;
    }
    const local = () =>
      setHits(
        door.list
          ? searchDoorList(door.list, text).map((m) => ({ id: m.id, fullName: m.fullName, memberNumber: m.memberNumber, photoUrl: m.photoUrl, status: null, message: m.message }))
          : [],
      );
    if (door.offline) {
      local();
      return;
    }
    const { markOnline } = door;
    let live = true;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await api<GlobalSearch>(`/search?q=${encodeURIComponent(text)}`, { timeoutMs: DOOR_TIMEOUT_MS });
        if (live)
          setHits(
            (res.members ?? []).map((m) => ({ id: m.id, fullName: m.fullName, memberNumber: m.memberNumber, photoUrl: m.photoUrl, status: m.membership.status, message: null })),
          );
      } catch (e) {
        if (isApiError(e) && e.isNetwork) markOnline(false);
        if (live) local();
      } finally {
        if (live) setSearching(false);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, door.list, door.offline, door.markOnline]);

  if (me.data && !can('attendance.checkin')) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.background, padding: spacing.md, justifyContent: 'center', gap: spacing.md }}>
        <Ionicons name="lock-closed" size={48} color={c.textMuted} style={{ alignSelf: 'center' }} />
        <Text variant="title" style={{ textAlign: 'center' }}>
          You can't check members in
        </Text>
        <Text muted style={{ textAlign: 'center' }}>
          Ask the gym owner to give your role "Check members in at the door".
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: c.background }}>
      <DoorStatusBar />
      <View style={{ height: Math.round(height * 0.38), marginHorizontal: spacing.md, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#000' }}>
        <Scanner active={focused && !result} onScan={onScan} />
      </View>

      <View style={{ padding: spacing.md, paddingBottom: 0, gap: spacing.xs }}>
        <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="search" size={22} color={c.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Find by name, number or phone"
            placeholderTextColor={c.textMuted}
            style={[type.heading, { flex: 1, color: c.text, minHeight: TAP }]}
            autoCorrect={false}
            returnKeyType="search"
          />
          {q ? (
            <Pressable accessibilityLabel="Clear search" onPress={() => setQ('')} hitSlop={12}>
              <Ionicons name="close-circle" size={22} color={c.textMuted} />
            </Pressable>
          ) : null}
        </View>
        {door.offline && q.trim().length >= 2 ? (
          <Text variant="small" muted>
            Offline: searching the saved door list (names and numbers only).
          </Text>
        ) : null}
      </View>

      <FlatList
        data={hits}
        keyExtractor={(h) => h.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
        ListEmptyComponent={
          q.trim().length >= 2 && !searching ? (
            <Text muted>No member found. Check the spelling, or try the member number.</Text>
          ) : q.trim().length < 2 ? (
            <Text muted>Scan the member's card, or type at least 2 letters of their name.</Text>
          ) : undefined
        }
        renderItem={({ item }) => <HitRow hit={item} onPress={() => void lookUp({ memberId: item.id })} />}
      />

      {result ? (
        <DoorResultView
          result={result}
          canOverride={can('attendance.override')}
          busy={busy}
          onDone={done}
          onLetIn={(reason) => void letIn(reason)}
          onTurnAway={() => void turnAway()}
        />
      ) : null}
    </SafeAreaView>
  );
}

function Scanner({ active, onScan }: { active: boolean; onScan: (r: { data: string }) => void }) {
  const [perm, requestPerm] = useCameraPermissions();
  if (!perm) return null;
  if (!perm.granted) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, gap: spacing.md }}>
        <Ionicons name="camera" size={40} color="#fff" />
        <Text style={{ color: '#fff', textAlign: 'center' }}>GymPin needs the camera to scan membership cards.</Text>
        <Button title={perm.canAskAgain ? 'Allow camera' : 'Open settings'} icon="camera" onPress={() => (perm.canAskAgain ? void requestPerm() : void Linking.openSettings())} />
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      {active ? (
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />
      ) : null}
      <View pointerEvents="none" style={styles.frameWrap}>
        <View style={styles.frame} />
        <Text variant="label" style={{ color: '#fff', marginTop: spacing.sm }}>
          Point at the QR code
        </Text>
      </View>
    </View>
  );
}

/** Online / offline, door list age, scans waiting to upload. */
function DoorStatusBar() {
  const door = useDoor();
  const c = useColors();
  const list = door.list;
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const oldList = !!list && list.today !== todayStr;
  const bad = door.offline || oldList || (!list && !!door.listError);

  let text: string;
  if (!list) text = door.listError ? 'No door list yet: connect to the internet once' : 'Getting the door list…';
  else if (oldList) text = `Door list from ${instantDate(list.generatedAt)}: old, statuses may be wrong`;
  else if (door.offline) text = `Offline · door list from ${clock(list.generatedAt)}`;
  else text = `Online · door list updated ${timeAgo(Date.parse(list.generatedAt))}`;

  return (
    <View style={[styles.statusBar, { backgroundColor: bad ? c.warningSoft : c.surfaceMuted }]}>
      <Ionicons name={door.offline ? 'cloud-offline' : 'cloud-done'} size={18} color={bad ? c.warning : c.success} />
      <Text variant="small" style={{ flex: 1, color: bad ? c.warning : c.textMuted }} numberOfLines={2}>
        {text}
      </Text>
      {door.queue.length ? (
        <Text variant="small" style={{ fontWeight: '700', color: c.warning }}>
          {door.syncing ? 'Sending…' : `${door.queue.length} to send`}
        </Text>
      ) : null}
    </View>
  );
}

function HitRow({ hit, onPress }: { hit: Hit; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.hit, { backgroundColor: pressed ? c.surfaceMuted : c.surface, borderColor: c.border }]}
    >
      {hit.photoUrl ? (
        <Image source={{ uri: hit.photoUrl }} style={styles.avatar} contentFit="cover" cachePolicy="disk" />
      ) : (
        <View style={[styles.avatar, { backgroundColor: c.surfaceMuted, alignItems: 'center', justifyContent: 'center' }]}>
          <Ionicons name="person" size={22} color={c.textMuted} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontWeight: '700' }}>{hit.fullName}</Text>
        <Text variant="small" muted numberOfLines={1}>
          {hit.memberNumber}
          {hit.message ? ` · ${hit.message}` : ''}
        </Text>
      </View>
      {hit.status ? <StatusBadge status={hit.status} /> : null}
      <Ionicons name="log-in" size={22} color={c.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  statusBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.md, marginBottom: spacing.sm, padding: spacing.sm, borderRadius: radius.sm },
  frameWrap: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 200, height: 200, borderWidth: 3, borderColor: 'rgba(255,255,255,0.9)', borderRadius: radius.lg },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: spacing.md },
  hit: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, minHeight: 64 },
  avatar: { width: 44, height: 44, borderRadius: 22 },
});
