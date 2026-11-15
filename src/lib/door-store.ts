import { File, Paths } from 'expo-file-system';
import type { DoorList, OfflineScanResult } from '@/shared';

/**
 * Door data kept on the phone, in the app's private documents folder (it has member names, so
 * never in shared storage). Plain files: the list can be large (AsyncStorage rows are limited).
 */

/** A scan waiting to be uploaded (offlineScanSchema). */
export interface QueuedScan {
  id: string;
  qr?: string;
  memberId?: string;
  scannedAt: string;
  branchId?: string;
  letIn: boolean;
  /** For showing the queue; not sent. */
  name: string;
}

/** A scan the server could not record (INVALID_CODE, TOO_OLD, NOT_FOUND, ARCHIVED). */
export interface ProblemScan {
  scan: QueuedScan;
  result: OfflineScanResult['result'];
  message: string;
  at: number;
}

const files = {
  list: () => new File(Paths.document, 'door-list.json'),
  queue: () => new File(Paths.document, 'door-queue.json'),
  problems: () => new File(Paths.document, 'door-problems.json'),
};

async function read<T>(f: File): Promise<T | null> {
  try {
    if (!f.exists) return null;
    return JSON.parse(await f.text()) as T;
  } catch {
    return null;
  }
}

async function write(f: File, value: unknown) {
  if (!f.exists) f.create();
  await f.write(JSON.stringify(value));
}

export const doorStore = {
  readList: () => read<DoorList>(files.list()),
  writeList: (l: DoorList) => write(files.list(), l),
  readQueue: async () => (await read<QueuedScan[]>(files.queue())) ?? [],
  writeQueue: (q: QueuedScan[]) => write(files.queue(), q),
  readProblems: async () => (await read<ProblemScan[]>(files.problems())) ?? [],
  writeProblems: (p: ProblemScan[]) => write(files.problems(), p),
};

/**
 * Sign-out / gym switch: nothing of this gym stays on the phone. `keepQueue` (session expired, not
 * a chosen sign-out): unsent scans survive and go up after the next sign-in (re-sending is safe).
 */
export async function clearDoorData(keepQueue = false) {
  for (const f of [files.list(), files.problems(), ...(keepQueue ? [] : [files.queue()])]) {
    try {
      if (f.exists) f.delete();
    } catch {
      // already gone
    }
  }
}
