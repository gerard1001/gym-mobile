import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { DoorList, DoorListMember } from '@/shared';
import { base64UrlDecode } from './card-code';

/**
 * Reading a scanned code without the server (see README "Offline door for staff").
 * - App card "GPA1.<session>.<member>.<step>.<mac>": the member id is part 3, base64url of the
 *   16 uuid bytes. The signature needs the server secret, so it is checked when the scan syncs.
 * - Printed card ("GP1-…", older "GD1-" / "GF1-"): sha256 hex of the exact text is in printedCards.
 */
export type ScannedCode = { kind: 'app'; memberId: string } | { kind: 'printed'; codeHash: string } | { kind: 'unknown' };

export function bytesToUuid(b: Uint8Array): string {
  const h = bytesToHex(b);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function readCode(qr: string): ScannedCode {
  const text = qr.trim();
  const parts = text.split('.');
  if (parts.length === 5 && parts[0] === 'GPA1') {
    try {
      const bytes = base64UrlDecode(parts[2]);
      if (bytes.length === 16) return { kind: 'app', memberId: bytesToUuid(bytes) };
    } catch {
      // fall through
    }
    return { kind: 'unknown' };
  }
  if (/^G[A-Z]\d-/.test(text)) return { kind: 'printed', codeHash: bytesToHex(sha256(new TextEncoder().encode(text))) };
  return { kind: 'unknown' };
}

/** The member a scanned code points to in the saved door list (null = not on it). */
export function findByCode(list: DoorList, qr: string): DoorListMember | null {
  const code = readCode(qr);
  let id: string | null = null;
  if (code.kind === 'app') id = code.memberId;
  else if (code.kind === 'printed') id = list.printedCards.find((p) => p.codeHash === code.codeHash)?.memberId ?? null;
  if (!id) return null;
  return list.members.find((m) => m.id === id) ?? null;
}

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/** Name (any word order, no accents) or member number. Best first, at most `limit`. */
export function searchDoorList(list: DoorList, q: string, limit = 8): DoorListMember[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const scored: { m: DoorListMember; score: number }[] = [];
  for (const m of list.members) {
    const name = fold(m.fullName);
    const num = fold(m.memberNumber);
    if (words.length === 1 && num === words[0]) {
      scored.push({ m, score: 100 });
      continue;
    }
    const nameWords = name.split(/\s+/);
    if (!words.every((w) => nameWords.some((n) => n.startsWith(w)) || num.includes(w))) continue;
    const starts = words.filter((w) => nameWords.some((n) => n.startsWith(w))).length;
    scored.push({ m, score: starts * 10 + (name.startsWith(words[0]) ? 5 : 0) });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.m.fullName.localeCompare(b.m.fullName))
    .slice(0, limit)
    .map((s) => s.m);
}
