import * as Crypto from 'expo-crypto';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { DoorList, OfflineSyncResult } from '@/shared';
import { api, isApiError } from './api';
import { clearDoorData, doorStore, type ProblemScan, type QueuedScan } from './door-store';

const LIST_EVERY_MS = 15 * 60_000;
const RETRY_EVERY_MS = 60_000;
const BATCH = 500;
const OK_RESULTS = new Set(['RECORDED', 'ALREADY_SYNCED', 'DUPLICATE_VISIT']);

interface DoorState {
  /** undefined = still reading the phone. */
  list: DoorList | null | undefined;
  listError: unknown;
  queue: QueuedScan[];
  problems: ProblemScan[];
  syncing: boolean;
  lastSyncAt: number | null;
  /** Last request to the server failed for lack of network. */
  offline: boolean;
  refreshList(): Promise<void>;
  /** Upload the queue; resolves to how many scans are still waiting. */
  sync(): Promise<number>;
  /** Save a scan made offline; it is uploaded as soon as the server answers. */
  enqueue(scan: Omit<QueuedScan, 'id' | 'scannedAt'>): Promise<void>;
  dismissProblem(id: string): Promise<void>;
  /** A request worked / failed for lack of network (from online check-ins too). */
  markOnline(online: boolean): void;
  /** After switching gym: forget this gym's list and problems, then load the new one. Sync first. */
  resetForNewGym(): Promise<void>;
}

const DoorContext = createContext<DoorState | null>(null);

/** ISO time with the phone's offset, e.g. 2026-11-15T08:15:00+02:00. */
export function isoWithOffset(d = new Date()): string {
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(off / 60)}:${pad(off % 60)}`
  );
}

export function DoorProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [list, setList] = useState<DoorList | null | undefined>(undefined);
  const [listError, setListError] = useState<unknown>(null);
  const [queue, setQueue] = useState<QueuedScan[]>([]);
  const [problems, setProblems] = useState<ProblemScan[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const queueRef = useRef<QueuedScan[]>([]);
  const problemsRef = useRef<ProblemScan[]>([]);
  const syncingRef = useRef(false);
  const loaded = useRef(false);

  const saveQueue = useCallback(async (q: QueuedScan[]) => {
    queueRef.current = q;
    setQueue(q);
    await doorStore.writeQueue(q);
  }, []);
  const saveProblems = useCallback(async (p: ProblemScan[]) => {
    problemsRef.current = p;
    setProblems(p);
    await doorStore.writeProblems(p);
  }, []);

  const noteError = useCallback((e: unknown) => {
    if (isApiError(e) && e.isNetwork) setOffline(true);
  }, []);

  const refreshList = useCallback(async () => {
    if (!enabled) return;
    try {
      const l = await api<DoorList>('/attendance/door-list', { timeoutMs: 30_000 });
      await doorStore.writeList(l);
      setList(l);
      setListError(null);
      setOffline(false);
    } catch (e) {
      setListError(e);
      noteError(e);
    }
  }, [enabled, noteError]);

  const sync = useCallback(async () => {
    if (!enabled || syncingRef.current || queueRef.current.length === 0) return queueRef.current.length;
    syncingRef.current = true;
    setSyncing(true);
    try {
      while (queueRef.current.length > 0) {
        const batch = queueRef.current.slice(0, BATCH);
        const res = await api<OfflineSyncResult>('/attendance/offline-sync', {
          body: { scans: batch.map(({ name: _n, ...s }) => s) },
          timeoutMs: 30_000,
        });
        const byId = new Map(res.results.map((r) => [r.id, r]));
        const newProblems: ProblemScan[] = [];
        const done = new Set<string>();
        for (const s of batch) {
          const r = byId.get(s.id);
          if (!r) continue; // not answered: keep it and retry later
          done.add(s.id);
          if (!OK_RESULTS.has(r.result)) newProblems.push({ scan: s, result: r.result, message: r.message, at: Date.now() });
        }
        // Scans added while uploading stay in the queue.
        await saveQueue(queueRef.current.filter((s) => !done.has(s.id)));
        if (newProblems.length) await saveProblems([...newProblems, ...problemsRef.current]);
        setLastSyncAt(Date.now());
        setOffline(false);
        if (done.size === 0) break;
      }
    } catch (e) {
      // Network or server error: everything stays queued; resending is safe (keyed by id).
      noteError(e);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
    return queueRef.current.length;
  }, [enabled, noteError, saveProblems, saveQueue]);

  const enqueue = useCallback(
    async (scan: Omit<QueuedScan, 'id' | 'scannedAt'>) => {
      const full: QueuedScan = { ...scan, id: Crypto.randomUUID(), scannedAt: isoWithOffset() };
      await saveQueue([...queueRef.current, full]);
      void sync();
    },
    [saveQueue, sync],
  );

  const dismissProblem = useCallback(async (id: string) => saveProblems(problemsRef.current.filter((p) => p.scan.id !== id)), [saveProblems]);

  const markOnline = useCallback(
    (online: boolean) => {
      setOffline(!online);
      if (online && queueRef.current.length) void sync();
    },
    [sync],
  );

  const resetForNewGym = useCallback(async () => {
    await clearDoorData();
    queueRef.current = [];
    problemsRef.current = [];
    setQueue([]);
    setProblems([]);
    setList(null);
    setListError(null);
    await refreshList();
  }, [refreshList]);

  // Saved data first, then the server.
  useEffect(() => {
    if (!enabled || loaded.current) return;
    loaded.current = true;
    (async () => {
      const [l, q, p] = await Promise.all([doorStore.readList(), doorStore.readQueue(), doorStore.readProblems()]);
      queueRef.current = q;
      problemsRef.current = p;
      setQueue(q);
      setProblems(p);
      setList((cur) => (cur === undefined ? l : cur));
      await refreshList();
      await sync();
    })();
  }, [enabled, refreshList, sync]);

  useEffect(() => {
    if (!enabled) return;
    const listTimer = setInterval(() => void refreshList(), LIST_EVERY_MS);
    const retryTimer = setInterval(() => {
      if (queueRef.current.length) void sync();
    }, RETRY_EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void refreshList();
        void sync();
      }
    });
    return () => {
      clearInterval(listTimer);
      clearInterval(retryTimer);
      sub.remove();
    };
  }, [enabled, refreshList, sync]);

  const value = useMemo<DoorState>(
    () => ({ list, listError, queue, problems, syncing, lastSyncAt, offline, refreshList, sync, enqueue, dismissProblem, markOnline, resetForNewGym }),
    [list, listError, queue, problems, syncing, lastSyncAt, offline, refreshList, sync, enqueue, dismissProblem, markOnline, resetForNewGym],
  );
  return <DoorContext.Provider value={value}>{children}</DoorContext.Provider>;
}

export function useDoor(): DoorState {
  const ctx = useContext(DoorContext);
  if (!ctx) throw new Error('useDoor outside DoorProvider');
  return ctx;
}
