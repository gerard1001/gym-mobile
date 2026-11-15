/// <reference types="jest" />
/// <reference types="node" />
import { createHmac, randomBytes } from 'node:crypto';
import { base64UrlDecode, base64UrlEncode, cardCode, cardStep, msUntilNextStep } from '../card-code';

/** Exactly what the backend test does (backend/test/member-card.test.ts, codeFor). */
function backendCodeFor(card: { prefix: string; secret: string }, info: { stepSeconds: number; macLength: number }, nowMs: number) {
  const step = Math.floor(nowMs / 1000 / info.stepSeconds);
  const mac = createHmac('sha256', Buffer.from(card.secret, 'base64url')).update(`${card.prefix}.${step}`).digest('base64url').slice(0, info.macLength);
  return `${card.prefix}.${step}.${mac}`;
}

// A fixed card, shaped like the server's (prefix = GPA1.<session b64url>.<member b64url>, 32-byte secret).
const card = {
  prefix: 'GPA1.EjRWeJCrze8SNFZ4kKvN7w.qrvM3e7_ABEiM0RVZnd4iQ',
  secret: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8',
};
const timing = { stepSeconds: 30, macLength: 16, offsetMs: 0 };
const FIXED_NOW = Date.parse('2026-11-15T10:00:07Z');

describe('membership card code', () => {
  it('matches a fixed known value', () => {
    // Computed once with node:crypto, exactly as the backend does.
    expect(cardStep(timing, FIXED_NOW)).toBe(59824560);
    expect(cardCode(card, timing, FIXED_NOW)).toBe(backendCodeFor(card, timing, FIXED_NOW));
    expect(cardCode(card, timing, FIXED_NOW)).toBe('GPA1.EjRWeJCrze8SNFZ4kKvN7w.qrvM3e7_ABEiM0RVZnd4iQ.59824560.dEffY1m8SoOWIfPH');
  });

  it('matches the backend for random secrets and times', () => {
    for (let i = 0; i < 200; i++) {
      const c = { prefix: `GPA1.${base64UrlEncode(randomBytes(16))}.${base64UrlEncode(randomBytes(16))}`, secret: randomBytes(32).toString('base64url') };
      const now = 1_700_000_000_000 + Math.floor(Math.random() * 1e11);
      expect(cardCode(c, timing, now)).toBe(backendCodeFor(c, timing, now));
    }
  });

  it('uses the server clock offset', () => {
    const slow = { ...timing, offsetMs: 45_000 }; // phone is 45 s behind the server
    expect(cardCode(card, slow, FIXED_NOW)).toBe(backendCodeFor(card, timing, FIXED_NOW + 45_000));
  });

  it('counts down to the next step', () => {
    expect(msUntilNextStep(timing, FIXED_NOW)).toBe(23_000);
  });

  it('base64url round-trips like Buffer', () => {
    for (let n = 0; n < 40; n++) {
      const bytes = randomBytes(n);
      const enc = base64UrlEncode(bytes);
      expect(enc).toBe(bytes.toString('base64url'));
      expect(Buffer.from(base64UrlDecode(enc)).equals(bytes)).toBe(true);
    }
  });
});
