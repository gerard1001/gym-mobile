import { Ionicons } from '@expo/vector-icons';
import * as Brightness from 'expo-brightness';
import { Image } from 'expo-image';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { StatusBadge } from '@/components/status';
import { ErrorBox, Loading, Notice, Screen, Text } from '@/components/ui';
import { errorMessage, isApiError } from '@/lib/api';
import { defineStrings, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { cardCode, cardStep, msUntilNextStep, type CardTiming } from '@/lib/card-code';
import { useCards, type Card } from '@/lib/cards';
import { daysLeftLabel, timeAgo } from '@/lib/format';
import { radius, spacing, useColors } from '@/theme';

const STALE_MS = 10 * 60_000;

const S = defineStrings({
  en: {
    title: 'Card',
    connectOnce: 'Connect to the internet once to get your card. After that it works offline.',
    noCard: 'No card yet. Pull down to try again.',
    updated: (ago: string) => `Status updated ${ago}. Your card still works offline.`,
    showIt: (n: number) => `Show this at the door. The code changes every ${n} seconds, so a screenshot won't work.`,
    member: (n: string) => `Member ${n}`,
    a11y: 'Your check-in code',
    switchGym: 'Switch gym',
    pickGym: 'Show the card for',
  },
  fr: {
    title: 'Carte',
    connectOnce: 'Connectez-vous à internet une fois pour recevoir votre carte. Ensuite, elle marche sans internet.',
    noCard: 'Pas encore de carte. Tirez vers le bas pour réessayer.',
    updated: (ago: string) => `Statut mis à jour ${ago}. Votre carte marche toujours sans internet.`,
    showIt: (n: number) => `Montrez ceci à l'entrée. Le code change toutes les ${n} secondes : une capture d'écran ne marche pas.`,
    member: (n: string) => `Membre ${n}`,
    a11y: "Votre code d'entrée",
    switchGym: 'Changer de salle',
    pickGym: 'Afficher la carte de',
  },
  rw: {
    title: 'Ikarita',
    connectOnce: 'Fungura interineti rimwe kugira ngo ubone ikarita yawe. Nyuma yaho ikora nta murandasi.',
    noCard: 'Nta karita urabona. Kurura hasi wongere ugerageze.',
    updated: (ago: string) => `Amakuru yavuguruwe ${ago}. Ikarita yawe iracyakora nta murandasi.`,
    showIt: (n: number) => `Erekana ibi ku muryango. Kode ihinduka buri masegonda ${n}, bityo ifoto ya ecran ntikora.`,
    member: (n: string) => `Umunyamuryango ${n}`,
    a11y: 'Kode yawe yo kwinjira',
    switchGym: 'Hindura gym',
    pickGym: 'Erekana ikarita ya',
  },
});
type Str = (typeof S)['en'];

export default function CardScreen() {
  const { memberId } = useAuth();
  const { cards, error, refreshing, refresh } = useCards();
  const [chosen, setChosen] = useState<string | null>(null);
  // Other gyms stay hidden behind a button: the card is shown to door staff.
  const [picking, setPicking] = useState(false);
  const s = useStrings(S);
  useBrightScreen();

  if (cards === undefined) return <Loading />;

  if (!cards || cards.cards.length === 0) {
    return (
      <Screen edges={['top']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
        <Text variant="title">{s.title}</Text>
        {error ? (
          <ErrorBox
            message={isApiError(error) && error.isNetwork ? s.connectOnce : errorMessage(error)}
            onRetry={() => void refresh()}
          />
        ) : (
          <Text muted>{s.noCard}</Text>
        )}
      </Screen>
    );
  }

  const card = cards.cards.find((c) => c.memberId === (chosen ?? memberId)) ?? cards.cards[0];
  const stale = !!error || Date.now() - cards.fetchedAt > STALE_MS;

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
      <MemberCard
        card={card}
        timing={cards}
        s={s}
        onSwitch={cards.cards.length > 1 ? () => setPicking(true) : undefined}
      />
      <GymSheet
        open={picking}
        cards={cards.cards}
        current={card.memberId}
        title={s.pickGym}
        onPick={(id) => {
          setChosen(id);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />

      {stale ? (
        <Notice icon={error ? 'cloud-offline' : 'time'}>
          {s.updated(timeAgo(cards.fetchedAt))}
        </Notice>
      ) : null}
      <Text variant="small" muted style={{ textAlign: 'center' }}>
        {s.showIt(cards.stepSeconds)}
      </Text>
    </Screen>
  );
}

function MemberCard({ card, timing, s, onSwitch }: { card: Card; timing: CardTiming; s: Str; onSwitch?: () => void }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const size = Math.min(width - spacing.md * 2 - spacing.lg * 2, 300);
  const code = useCardCode(card, timing);

  const header = (
    <View style={styles.header}>
      <GymLogo gym={card.gym} size={32} />
      <Text variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
        {card.gym.name}
      </Text>
      {onSwitch ? <Ionicons name="chevron-down" size={18} color={c.textMuted} /> : null}
    </View>
  );

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      {onSwitch ? (
        <Pressable
          onPress={onSwitch}
          accessibilityRole="button"
          accessibilityLabel={`${card.gym.name}. ${s.switchGym}`}
          style={({ pressed }) => [styles.switch, { backgroundColor: c.surfaceMuted, opacity: pressed ? 0.6 : 1 }]}
        >
          {header}
        </Pressable>
      ) : (
        header
      )}

      {/* Always dark on white, whatever the theme: scanners need contrast. */}
      <View style={styles.qrBox} accessible accessibilityLabel={s.a11y}>
        <QRCode value={code} size={size} ecl="M" color="#000000" backgroundColor="#ffffff" quietZone={12} />
      </View>
      <Countdown timing={timing} />

      <View style={{ gap: 4, alignItems: 'center' }}>
        <Text variant="title" style={{ textAlign: 'center' }}>
          {card.fullName}
        </Text>
        <Text muted>{s.member(card.memberNumber)}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', marginTop: spacing.xs }}>
          <StatusBadge status={card.membership.status} />
          {card.membership.daysLeft !== null && card.membership.daysLeft >= 0 ? (
            <Text variant="label" muted>
              {daysLeftLabel(card.membership.daysLeft)}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** Recomputes the code when the 30 s step changes (checked every second). */
function useCardCode(card: Card, timing: CardTiming) {
  const make = useCallback(() => cardCode(card, timing), [card, timing]);
  const [code, setCode] = useState(make);
  const step = useRef(cardStep(timing));
  useEffect(() => {
    setCode(make());
    step.current = cardStep(timing);
    const t = setInterval(() => {
      const s = cardStep(timing);
      if (s !== step.current) {
        step.current = s;
        setCode(make());
      }
    }, 1000);
    return () => clearInterval(t);
  }, [make, timing]);
  return code;
}

/** A thin bar emptying over each step. */
function Countdown({ timing }: { timing: CardTiming }) {
  const c = useColors();
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let stopped = false;
    const run = () => {
      if (stopped) return;
      const left = msUntilNextStep(timing);
      progress.setValue(left / (timing.stepSeconds * 1000));
      Animated.timing(progress, { toValue: 0, duration: left, easing: Easing.linear, useNativeDriver: false }).start(({ finished }) => {
        if (finished) run();
      });
    };
    run();
    return () => {
      stopped = true;
      progress.stopAnimation();
    };
  }, [progress, timing]);
  return (
    <View style={[styles.track, { backgroundColor: c.surfaceMuted }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.bar, { backgroundColor: c.primary, width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
    </View>
  );
}

/** The gym's logo, or its first letter on the brand colour (also when the logo fails to load). */
function GymLogo({ gym, size }: { gym: Card['gym']; size: number }) {
  const c = useColors();
  const [failed, setFailed] = useState(false);
  const box = { width: size, height: size, borderRadius: size / 4 };
  if (gym.logoUrl && !failed) {
    return <Image source={{ uri: gym.logoUrl }} style={box} contentFit="cover" onError={() => setFailed(true)} />;
  }
  return (
    <View style={[box, { backgroundColor: gym.brandColor ?? c.primary, alignItems: 'center', justifyContent: 'center' }]}>
      <Text variant="label" style={{ color: '#fff', fontSize: size * 0.5, lineHeight: size * 0.6 }}>
        {gym.name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

/** Bottom sheet to choose which gym's card to show. */
function GymSheet({
  open,
  cards,
  current,
  title,
  onPick,
  onClose,
}: {
  open: boolean;
  cards: Card[];
  current: string;
  title: string;
  onPick: (memberId: string) => void;
  onClose: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessible={false} />
      <View style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: insets.bottom + spacing.md }]}>
        <View style={[styles.grabber, { backgroundColor: c.border }]} />
        <Text variant="label" muted style={{ marginBottom: spacing.xs }}>
          {title}
        </Text>
        {cards.map((card) => {
          const selected = card.memberId === current;
          return (
            <Pressable
              key={card.memberId}
              onPress={() => onPick(card.memberId)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.option, { backgroundColor: selected ? c.surfaceMuted : 'transparent', opacity: pressed ? 0.6 : 1 }]}
            >
              <GymLogo gym={card.gym} size={36} />
              <View style={{ flex: 1 }}>
                <Text variant="heading" numberOfLines={1}>
                  {card.gym.name}
                </Text>
                <Text variant="small" muted>
                  {card.memberNumber}
                </Text>
              </View>
              {selected ? <Ionicons name="checkmark-circle" size={24} color={c.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Modal>
  );
}

/** Full brightness and no screen sleep while the card is on screen; restored when leaving. */
function useBrightScreen() {
  useFocusEffect(
    useCallback(() => {
      let previous: number | null = null;
      let left = false;
      (async () => {
        try {
          previous = await Brightness.getBrightnessAsync();
          if (!left) await Brightness.setBrightnessAsync(1);
        } catch {
          // Not available (simulator): ignore.
        }
      })();
      void activateKeepAwakeAsync('card').catch(() => undefined);
      return () => {
        left = true;
        if (previous !== null) void Brightness.setBrightnessAsync(previous).catch(() => undefined);
        void deactivateKeepAwake('card').catch(() => undefined);
      };
    }, []),
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, gap: spacing.md, alignItems: 'stretch' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  switch: { alignSelf: 'center', borderRadius: 999, paddingVertical: spacing.xs, paddingLeft: spacing.xs, paddingRight: spacing.md, minHeight: 44, justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: spacing.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radius.md, minHeight: 56 },
  qrBox: { alignSelf: 'center', backgroundColor: '#ffffff', borderRadius: radius.md, padding: 4 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
});
