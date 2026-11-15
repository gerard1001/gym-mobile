import { Ionicons } from '@expo/vector-icons';
import * as Brightness from 'expo-brightness';
import { Image } from 'expo-image';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { StatusBadge } from '@/components/status';
import { ErrorBox, Loading, Notice, Screen, Text } from '@/components/ui';
import { errorMessage, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cardCode, cardStep, msUntilNextStep, type CardTiming } from '@/lib/card-code';
import { useCards, type Card } from '@/lib/cards';
import { daysLeftLabel, timeAgo } from '@/lib/format';
import { radius, spacing, useColors } from '@/theme';

const STALE_MS = 10 * 60_000;

export default function CardScreen() {
  const { memberId } = useAuth();
  const { cards, error, refreshing, refresh } = useCards();
  const [chosen, setChosen] = useState<string | null>(null);
  useBrightScreen();

  if (cards === undefined) return <Loading />;

  if (!cards || cards.cards.length === 0) {
    return (
      <Screen edges={['top']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
        <Text variant="title">Card</Text>
        {error ? (
          <ErrorBox
            message={isApiError(error) && error.isNetwork ? 'Connect to the internet once to get your card. After that it works offline.' : errorMessage(error)}
            onRetry={() => void refresh()}
          />
        ) : (
          <Text muted>No card yet. Pull down to try again.</Text>
        )}
      </Screen>
    );
  }

  const card = cards.cards.find((c) => c.memberId === (chosen ?? memberId)) ?? cards.cards[0];
  const stale = !!error || Date.now() - cards.fetchedAt > STALE_MS;

  return (
    <Screen edges={['top']} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}>
      {cards.cards.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {cards.cards.map((c) => (
            <GymChip key={c.memberId} card={c} selected={c.memberId === card.memberId} onPress={() => setChosen(c.memberId)} />
          ))}
        </ScrollView>
      ) : null}

      <MemberCard card={card} timing={cards} />

      {stale ? (
        <Notice icon={error ? 'cloud-offline' : 'time'}>
          Status updated {timeAgo(cards.fetchedAt)}. Your card still works offline.
        </Notice>
      ) : null}
      <Text variant="small" muted style={{ textAlign: 'center' }}>
        Show this at the door. The code changes every {cards.stepSeconds} seconds, so a screenshot won't work.
      </Text>
    </Screen>
  );
}

function MemberCard({ card, timing }: { card: Card; timing: CardTiming }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const size = Math.min(width - spacing.md * 2 - spacing.lg * 2, 300);
  const code = useCardCode(card, timing);

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        {card.gym.logoUrl ? (
          <Image source={{ uri: card.gym.logoUrl }} style={styles.logo} contentFit="cover" />
        ) : (
          <View style={[styles.logo, { backgroundColor: card.gym.brandColor ?? c.primary, alignItems: 'center', justifyContent: 'center' }]}>
            <Text variant="heading" style={{ color: '#fff' }}>
              {card.gym.name.slice(0, 1).toUpperCase()}
            </Text>
          </View>
        )}
        <Text variant="heading" style={{ flex: 1 }} numberOfLines={2}>
          {card.gym.name}
        </Text>
      </View>

      {/* Always dark on white, whatever the theme: scanners need contrast. */}
      <View style={styles.qrBox} accessible accessibilityLabel="Your check-in code">
        <QRCode value={code} size={size} ecl="M" color="#000000" backgroundColor="#ffffff" quietZone={12} />
      </View>
      <Countdown timing={timing} />

      <View style={{ gap: 4, alignItems: 'center' }}>
        <Text variant="title" style={{ textAlign: 'center' }}>
          {card.fullName}
        </Text>
        <Text muted>Member {card.memberNumber}</Text>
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

function GymChip({ card, selected, onPress }: { card: Card; selected: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { borderColor: selected ? c.primary : c.border, backgroundColor: selected ? c.primary : c.surface }]}
    >
      {selected ? <Ionicons name="checkmark" size={18} color={c.onPrimary} /> : null}
      <Text variant="label" style={{ color: selected ? c.onPrimary : c.text }}>
        {card.gym.name}
      </Text>
    </Pressable>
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
  logo: { width: 44, height: 44, borderRadius: radius.md },
  qrBox: { alignSelf: 'center', backgroundColor: '#ffffff', borderRadius: radius.md, padding: 4 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, paddingHorizontal: spacing.md, borderRadius: 24, borderWidth: 1.5 },
});
