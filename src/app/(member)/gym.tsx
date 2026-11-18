import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { router } from 'expo-router';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, ErrorBox, Screen, Text } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { mediaUrl } from '@/lib/config';
import { clock, dayTime, instantDate, money } from '@/lib/format';
import { keys, useCalendar, useCurrentMembership, useEvents, usePortalMe, usePosts, usePublicGym } from '@/lib/queries';
import type { MemberGymEvent, PublicClassSession, PublicGymPostCard } from '@/shared';
import { radius, spacing, useColors } from '@/theme';

const S = defineStrings({
  en: {
    gym: 'Gym',
    visits: 'Your visits this month',
    daysAt: (n: number) => (n === 1 ? 'day at the gym' : 'days at the gym'),
    lastVisit: (d: string) => `Last visit: ${d}`,
    noVisits: 'No visits yet this month. See you soon!',
    classes: 'Classes this week',
    events: 'Events',
    noEvents: 'No events coming up. The gym will post them here.',
    news: 'News',
    noNews: 'No news from the gym yet.',
    full: 'Full',
    left: (n: number) => `${n} left`,
    payAtGym: (p: string) => `${p}, pay at the gym`,
    free: 'Free',
    waitlisted: "You're on the waiting list",
    going: "You're going",
    cantCome: "I can't come",
    joinWaitlist: 'Join the waiting list',
    coming: "I'm coming",
    closed: 'Sign-up closed.',
    placesLeft: (n: number, d: string) => `${n} ${n === 1 ? 'place' : 'places'} left · sign up by ${d}`,
    readMore: 'Read more',
  },
  fr: {
    gym: 'Salle',
    visits: 'Vos visites ce mois-ci',
    daysAt: (n: number) => (n === 1 ? 'jour à la salle' : 'jours à la salle'),
    lastVisit: (d: string) => `Dernière visite : ${d}`,
    noVisits: 'Pas encore de visite ce mois-ci. À bientôt !',
    classes: 'Cours cette semaine',
    events: 'Événements',
    noEvents: "Pas d'événement prévu. La salle les publiera ici.",
    news: 'Actualités',
    noNews: "Pas encore d'actualité de la salle.",
    full: 'Complet',
    left: (n: number) => `${n} place${n === 1 ? '' : 's'}`,
    payAtGym: (p: string) => `${p}, à payer à la salle`,
    free: 'Gratuit',
    waitlisted: "Vous êtes sur la liste d'attente",
    going: 'Vous venez',
    cantCome: 'Je ne peux pas venir',
    joinWaitlist: "Liste d'attente",
    coming: 'Je viens',
    closed: 'Inscriptions fermées.',
    placesLeft: (n: number, d: string) => `${n} place${n === 1 ? '' : 's'} · inscription avant le ${d}`,
    readMore: 'Lire la suite',
  },
  rw: {
    gym: 'Gym',
    visits: 'Inshuro waje uku kwezi',
    daysAt: (n: number) => (n === 1 ? 'umunsi kuri gym' : 'iminsi kuri gym'),
    lastVisit: (d: string) => `Waje ubwa nyuma: ${d}`,
    noVisits: 'Nturaza uku kwezi. Tuzakubona vuba!',
    classes: 'Amasomo y’iki cyumweru',
    events: 'Ibikorwa',
    noEvents: 'Nta gikorwa giteganyijwe. Gym izabishyira hano.',
    news: 'Amakuru',
    noNews: 'Nta makuru ya gym araboneka.',
    full: 'Byuzuye',
    left: (n: number) => `Hasigaye ${n}`,
    payAtGym: (p: string) => `${p}, wishyurira kuri gym`,
    free: 'Ni ubuntu',
    waitlisted: 'Uri ku rutonde rwo gutegereza',
    going: 'Uzaza',
    cantCome: 'Sinzaza',
    joinWaitlist: 'Jya ku rutonde rwo gutegereza',
    coming: 'Nzaza',
    closed: 'Kwiyandikisha byafunzwe.',
    placesLeft: (n: number, d: string) => `Hasigaye imyanya ${n} · iyandikishe mbere ya ${d}`,
    readMore: 'Soma byose',
  },
});

type Str = (typeof S)['en'];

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
  const s = useStrings(S);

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
      <Text variant="title">{portal.data?.gym.name ?? membership?.gym.name ?? s.gym}</Text>

      <Section title={s.visits} icon="footsteps">
        {calendar.data ? (
          <Card style={{ flexDirection: 'row', gap: spacing.md }}>
            <Stat value={calendar.data.summary.visitDays} label={s.daysAt(calendar.data.summary.visitDays)} />
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <Text muted>
                {calendar.data.visits.length
                  ? s.lastVisit(instantDate(calendar.data.visits.filter((v) => v.allowed).at(-1)?.checkedInAt ?? calendar.data.visits.at(-1)!.checkedInAt))
                  : s.noVisits}
              </Text>
            </View>
          </Card>
        ) : calendar.error ? (
          <ErrorBox message={errorMessage(calendar.error)} onRetry={() => void calendar.refetch()} />
        ) : null}
      </Section>

      {publicGym.data && publicGym.data.timetable.length > 0 ? (
        <Section title={s.classes} icon="barbell">
          <Timetable sessions={publicGym.data.timetable} />
        </Section>
      ) : null}

      <Section title={s.events} icon="calendar">
        {events.data ? (
          events.data.length === 0 ? (
            <Text muted>{s.noEvents}</Text>
          ) : (
            events.data.map((e) => <EventCard key={e.id} event={e} currency={currency} />)
          )
        ) : events.error ? (
          <ErrorBox message={errorMessage(events.error)} onRetry={() => void events.refetch()} />
        ) : null}
      </Section>

      <Section title={s.news} icon="megaphone">
        {posts.data ? (
          posts.data.length === 0 ? (
            <Text muted>{s.noNews}</Text>
          ) : (
            posts.data.map((p) => <PostCard key={p.id} post={p} s={s} />)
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
  const t = useStrings(S);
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
                  {s.spotsLeft === 0 ? t.full : t.left(s.spotsLeft)}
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
  const s = useStrings(S);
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
        <Info icon="pricetag" text={e.price > 0 ? s.payAtGym(money(e.price, currency)) : s.free} />
        {e.description ? (
          <Text muted numberOfLines={4}>
            {e.description}
          </Text>
        ) : null}

        {mine ? (
          <View style={[styles.mine, { backgroundColor: mine.status === 'WAITLISTED' ? c.warningSoft : c.successSoft }]}>
            <Ionicons name={mine.status === 'WAITLISTED' ? 'hourglass' : 'checkmark-circle'} size={20} color={mine.status === 'WAITLISTED' ? c.warning : c.success} />
            <Text style={{ flex: 1, fontWeight: '600' }}>{mine.status === 'WAITLISTED' ? s.waitlisted : s.going}</Text>
          </View>
        ) : null}

        {error ? <ErrorBox message={errorMessage(error)} /> : null}

        {mine ? (
          <Button title={s.cantCome} kind="danger" icon="close" loading={cancel.isPending} onPress={() => cancel.mutate()} />
        ) : e.signupOpen ? (
          <Button
            title={e.full ? s.joinWaitlist : s.coming}
            icon="hand-right"
            loading={signUp.isPending}
            onPress={() => signUp.mutate()}
          />
        ) : (
          <Text variant="small" muted>
            {s.closed}
          </Text>
        )}
        {!mine && e.signupOpen && e.spotsLeft !== null && !e.full ? (
          <Text variant="small" muted>
            {s.placesLeft(e.spotsLeft, instantDate(e.signupDeadline))}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

function PostCard({ post: p, s }: { post: PublicGymPostCard; s: Str }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.title}. ${s.readMore}`}
      onPress={() => router.push({ pathname: '/post/[id]', params: { id: p.id } })}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {p.cover ? <Image source={{ uri: mediaUrl(p.cover.url) }} style={{ height: 160 }} contentFit="cover" /> : null}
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
          {p.excerpt ? <Text numberOfLines={4}>{p.excerpt}</Text> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text variant="label" style={{ color: c.primary }}>
              {s.readMore}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={c.primary} />
          </View>
        </View>
      </Card>
    </Pressable>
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
