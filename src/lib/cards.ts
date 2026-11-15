import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { MemberCards, MemberMembership } from '@/shared';
import { api } from './api';
import type { CardKey, CardTiming } from './card-code';

/**
 * The offline membership cards (GET /member-auth/cards). Secrets and prefixes (per-device
 * credentials) go to SecureStore, one key per card (SecureStore values should stay small); the
 * rest (gym, status, timing) to AsyncStorage.
 */
export type Card = MemberMembership & CardKey;

export interface Cards extends CardTiming {
  /** When we last got them from the server (phone clock). */
  fetchedAt: number;
  validUntil: string;
  cards: Card[];
}

type StoredMeta = Omit<Cards, 'cards'> & { cards: MemberMembership[] };

const META = 'gympin.cards';
const keyName = (memberId: string) => `gympin.card.${memberId}`;

async function save(cards: Cards) {
  const old = await readMeta();
  const meta: StoredMeta = { ...cards, cards: cards.cards.map(({ prefix: _p, secret: _s, ...m }) => m) };
  await Promise.all(cards.cards.map((c) => SecureStore.setItemAsync(keyName(c.memberId), JSON.stringify({ prefix: c.prefix, secret: c.secret }))));
  await AsyncStorage.setItem(META, JSON.stringify(meta));
  // Gyms that are gone.
  const keep = new Set(cards.cards.map((c) => c.memberId));
  await Promise.all((old?.cards ?? []).filter((m) => !keep.has(m.memberId)).map((m) => SecureStore.deleteItemAsync(keyName(m.memberId))));
}

async function readMeta(): Promise<StoredMeta | null> {
  try {
    const raw = await AsyncStorage.getItem(META);
    return raw ? (JSON.parse(raw) as StoredMeta) : null;
  } catch {
    return null;
  }
}

export async function loadCards(): Promise<Cards | null> {
  const meta = await readMeta();
  if (!meta) return null;
  const cards: Card[] = [];
  for (const m of meta.cards) {
    const raw = await SecureStore.getItemAsync(keyName(m.memberId));
    if (raw) cards.push({ ...m, ...(JSON.parse(raw) as CardKey) });
  }
  return { ...meta, cards };
}

export async function fetchCards(): Promise<Cards> {
  const res = await api<MemberCards>('/member-auth/cards', { memberId: null });
  const now = Date.now();
  const cards: Cards = {
    fetchedAt: now,
    offsetMs: Date.parse(res.serverTime) - now,
    stepSeconds: res.stepSeconds,
    macLength: res.macLength,
    validUntil: res.validUntil,
    cards: res.cards,
  };
  await save(cards);
  return cards;
}

export async function clearCards() {
  const meta = await readMeta();
  await Promise.all((meta?.cards ?? []).map((m) => SecureStore.deleteItemAsync(keyName(m.memberId))));
  await AsyncStorage.removeItem(META);
}

/** Saved cards right away, then a refresh from the server (on open and when the app comes back). */
export function useCards() {
  const [cards, setCards] = useState<Cards | null | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      setCards(await fetchCards());
      setError(null);
    } catch (e) {
      setError(e);
      // Keep showing the saved cards; if there were none, say so.
      setCards((c) => (c === undefined ? null : c));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let live = true;
    // Saved first (instant, offline), then the server.
    loadCards()
      .catch(() => null)
      .then((saved) => {
        if (!live) return;
        setCards((c) => (c === undefined ? saved : c));
        void refresh();
      });
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refresh();
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, [refresh]);

  return { cards, error, refreshing, refresh };
}
