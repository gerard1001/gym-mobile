import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';

/**
 * The rotating membership QR, made on the phone with no network. Must match
 * ../backend/src/member-auth/member-card.ts:
 *   step = floor(serverNow / 1000 / stepSeconds)
 *   mac  = base64url(HMAC-SHA256(base64urlDecode(secret), `${prefix}.${step}`)).slice(0, macLength)
 *   qr   = `${prefix}.${step}.${mac}`
 */
export interface CardKey {
  prefix: string;
  /** base64url, no padding. */
  secret: string;
}

export interface CardTiming {
  stepSeconds: number;
  macLength: number;
  /** Server clock minus phone clock, measured when the cards were fetched. */
  offsetMs: number;
}

const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const B64_INDEX: Record<string, number> = Object.fromEntries([...B64URL].map((ch, i) => [ch, i]));

export function base64UrlEncode(bytes: Uint8Array): string {
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += B64URL[(n >> 18) & 63] + B64URL[(n >> 12) & 63] + B64URL[(n >> 6) & 63] + B64URL[n & 63];
  }
  const rest = bytes.length - i;
  if (rest === 1) {
    const n = bytes[i] << 16;
    out += B64URL[(n >> 18) & 63] + B64URL[(n >> 12) & 63];
  } else if (rest === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out += B64URL[(n >> 18) & 63] + B64URL[(n >> 12) & 63] + B64URL[(n >> 6) & 63];
  }
  return out;
}

/** Accepts base64url or base64, with or without padding. */
export function base64UrlDecode(text: string): Uint8Array {
  const s = text.replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const out: number[] = [];
  let buf = 0;
  let bits = 0;
  for (const ch of s) {
    const v = B64_INDEX[ch];
    if (v === undefined) throw new Error('Bad base64url');
    buf = (buf << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((buf >> bits) & 0xff);
    }
  }
  return Uint8Array.from(out);
}

const utf8 = (s: string) => new TextEncoder().encode(s);

export function cardStep(timing: Pick<CardTiming, 'stepSeconds' | 'offsetMs'>, nowMs = Date.now()): number {
  return Math.floor((nowMs + timing.offsetMs) / 1000 / timing.stepSeconds);
}

export function cardMac(key: CardKey, step: number, macLength: number): string {
  return base64UrlEncode(hmac(sha256, base64UrlDecode(key.secret), utf8(`${key.prefix}.${step}`))).slice(0, macLength);
}

export function cardCode(key: CardKey, timing: CardTiming, nowMs = Date.now()): string {
  const step = cardStep(timing, nowMs);
  return `${key.prefix}.${step}.${cardMac(key, step, timing.macLength)}`;
}

/** Milliseconds until the code changes (for the countdown bar). */
export function msUntilNextStep(timing: Pick<CardTiming, 'stepSeconds' | 'offsetMs'>, nowMs = Date.now()): number {
  const stepMs = timing.stepSeconds * 1000;
  const t = nowMs + timing.offsetMs;
  return stepMs - (((t % stepMs) + stepMs) % stepMs);
}
