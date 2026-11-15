import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, ErrorBox, Screen, Text } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { clock, dayTime, instantDate, money } from '@/lib/format';
import { keys, useCalendar, useCurrentMembership, useEvents, usePortalMe, usePosts, usePublicGym } from '@/lib/queries';
import type { MemberGymEvent, PublicClassSession, PublicGymPost } from '@/shared';
import { radius, spacing, useColors } from '@/theme';

function monthRange() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { from: `${today.slice(0, 8)}01`, to: today };
}

export default function Gym() {
  const { from, to } = useMemo(monthRange, []);
  const membership = useCurrentMembership();
  const portal = usePortalMe();
  const calendar = useCalendar(from, to);
  const events = useEvents();
  const posts = usePosts();
  const publicGym = usePublicGym(membership?.gym.slug);

  const refreshing = calendar.isRefetching || events.isRefetching || posts.isRefetching;
  const refresh = () => {
    void calendar.refetch();
    void events.refetch();
    void posts.refetch();
    void publicGym.refetch();
  };
  const currency = portal.data?.gym.currency ?? 'RWF';

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Text variant="title">{portal.data?.gym.name ?? membership?.gym.name ?? 'Gym'}</Text>

      <Section title="Your visits this month" icon="footsteps">
        {calendar.data ? (
          <Card style={{ flexDirection: 'row', gap: spacing.md }}>
            <Stat value={calendar.data.summary.visitDays} label={calendar.data.summary.visitDays === 1 ? 'day at the gym' : 'days at the gym'} />
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <Text muted>
                {calendar.data.visits.length
                  ? `Last visit: ${instantDate(calendar.data.visits.filter((v) => v.allowed).at(-1)?.checkedInAt ?? calendar.data.visits.at(-1)!.checkedInAt)}`
                  : 'No visits yet this month. See you soon!'}
              </Text>
            </View>
          </Card>
        ) : calendar.error ? (
          <ErrorBox message={errorMessage(calendar.error)} onRetry={() => void calendar.refetch()} />
        ) : null}
      </Section>

      {publicGym.data && publicGym.data.timetable.length > 0 ? (
        <Section title="Classes this week" icon="barbell">
          <Timetable sessions={publicGym.data.timetable} />
        </Section>
      ) : null}

      <Section title="Events" icon="calendar">
        {events.data ? (
          events.data.length === 0 ? (
            <Text muted>No events coming up. The gym will post them here.</Text>
          ) : (
            events.data.map((e) => <EventCard key={e.id} event={e} currency={currency} />)
          )
        ) : events.error ? (
          <ErrorBox message={errorMessage(events.error)} onRetry={() => void events.refetch()} />
        ) : null}
      </Section>

      <Section title="News" icon="megaphone">
        {posts.data ? (
          posts.data.length === 0 ? (
            <Text muted>No news from the gym yet.</Text>
          ) : (
            posts.data.map((p) => <PostCard key={p.id} post={p} />)
          )
        ) : posts.error ? (
          <ErrorBox message={errorMessage(posts.error)} onRetry={() => void posts.refetch()} />
        ) : null}
      </Section>
    </Screen>
  );
}

function Section({ title, icon, children }: { title: string; icon: React.ComponentProps<typeof Ionicons>['name']; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Ionicons name={icon} size={20} color={c.primary} />
        <Text variant="heading">{title}</Text>
      </View>
      {children}
    </View>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', minWidth: 80 }}>
      <Text variant="hero" style={{ color: c.primary }}>
        {value}
      </Text>
      <Text variant="small" muted style={{ textAlign: 'center' }}>
        {label}
      </Text>
    </View>
  );
}

function Timetable({ sessions }: { sessions: PublicClassSession[] }) {
  const c = useColors();
  const days = useMemo(() => {
    const byDay = new Map<string, PublicClassSession[]>();
    for (const s of sessions) {
      const label = dayTime(s.startsAt).split(',')[0];
      byDay.set(label, [...(byDay.get(label) ?? []), s]);
    }
    return [...byDay.entries()];
  }, [sessions]);
  return (
    <Card style={{ padding: 0 }}>
      {days.map(([day, list], i) => (
        <View key={day} style={[{ padding: spacing.md, gap: spacing.sm }, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
          <Text variant="label" muted>
            {day}
          </Text>
          {list.map((s) => (
            <View key={`${s.className}-${s.startsAt}`} style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
              <View style={[styles.dot, { backgroundColor: s.color ?? c.primary }]} />
              <Text style={{ fontWeight: '700', width: 52 }}>{clock(s.startsAt)}</Text>
              <View style={{ flex: 1 }}>
                <Text>{s.className}</Text>
                {s.trainerName || s.branchName ? (
                  <Text variant="small" muted>
                    {[s.trainerName, s.branchName].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
              </View>
              {s.spotsLeft !== null ? (
                <Text variant="small" muted>
                  {s.spotsLeft === 0 ? 'Full' : `${s.spotsLeft} left`}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

function EventCard({ event: e, currency }: { event: MemberGymEvent; currency: string }) {
  const c = useColors();
  const qc = useQueryClient();
  const { memberId } = useAuth();
  const done = () => qc.invalidateQueries({ queryKey: keys.events(memberId) });
  const signUp = useMutation({ mutationFn: () => api(`/portal/events/${e.id}/signup`, { body: { guests: 0 } }), onSuccess: done });
  const cancel = useMutation({ mutationFn: () => api(`/portal/events/${e.id}/cancel`, { method: 'POST' }), onSuccess: done });
  const mine = e.mySignup && e.mySignup.status !== 'CANCELLED' ? e.mySignup : null;
  const error = signUp.error ?? cancel.error;

  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {e.coverUrl ? <Image source={{ uri: e.coverUrl }} style={{ height: 140 }} contentFit="cover" /> : null}
      <View style={{ padding: spacing.md, gap: spacing.sm }}>
        <Text variant="heading">{e.title}</Text>
        <Info icon="time" text={dayTime(e.startsAt)} />
        {e.location || e.branchName ? <Info icon="location" text={[e.location, e.branchName].filter(Boolean).join(' · ')} /> : null}
        <Info icon="pricetag" text={e.price > 0 ? `${money(e.price, currency)}, pay at the gym` : 'Free'} />
        {e.description ? (
          <Text muted numberOfLines={4}>
            {e.description}
          </Text>
        ) : null}

        {mine ? (
          <View style={[styles.mine, { backgroundColor: mine.status === 'WAITLISTED' ? c.warningSoft : c.successSoft }]}>
            <Ionicons name={mine.status === 'WAITLISTED' ? 'hourglass' : 'checkmark-circle'} size={20} color={mine.status === 'WAITLISTED' ? c.warning : c.success} />
            <Text style={{ flex: 1, fontWeight: '600' }}>{mine.status === 'WAITLISTED' ? "You're on the waiting list" : "You're going"}</Text>
          </View>
        ) : null}

        {error ? <ErrorBox message={errorMessage(error)} /> : null}

        {mine ? (
          <Button title="I can't come" kind="danger" icon="close" loading={cancel.isPending} onPress={() => cancel.mutate()} />
        ) : e.signupOpen ? (
          <Button
            title={e.full ? 'Join the waiting list' : "I'm coming"}
            icon="hand-right"
            loading={signUp.isPending}
            onPress={() => signUp.mutate()}
          />
        ) : (
          <Text variant="small" muted>
            Sign-up closed.
          </Text>
        )}
        {!mine && e.signupOpen && e.spotsLeft !== null && !e.full ? (
          <Text variant="small" muted>
            {e.spotsLeft} {e.spotsLeft === 1 ? 'place' : 'places'} left · sign up by {instantDate(e.signupDeadline)}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

function PostCard({ post: p }: { post: PublicGymPost }) {
  const c = useColors();
  return (
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {p.images[0] ? <Image source={{ uri: p.images[0].url }} style={{ height: 160 }} contentFit="cover" /> : null}
      <View style={{ padding: spacing.md, gap: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          {p.pinned ? <Ionicons name="pin" size={16} color={c.primary} /> : null}
          <Text variant="heading" style={{ flex: 1 }}>
            {p.title}
          </Text>
        </View>
        <Text variant="small" muted>
          {instantDate(p.publishAt ?? p.createdAt)}
        </Text>
        <Text>{p.body}</Text>
      </View>
    </Card>
  );
}

function Info({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Ionicons name={icon} size={18} color={c.textMuted} />
      <Text style={{ flex: 1 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.sm },
});
