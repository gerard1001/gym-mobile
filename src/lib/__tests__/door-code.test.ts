/// <reference types="jest" />
/// <reference types="node" />
import { createHash } from 'node:crypto';
import type { DoorList, DoorListMember } from '@/shared';
import { findByCode, readCode, searchDoorList } from '../door-code';

/** As the backend builds it: uuid hex → 16 bytes → base64url. */
const uuidToB64 = (id: string) => Buffer.from(id.replace(/-/g, ''), 'hex').toString('base64url');

const member = (id: string, fullName: string, memberNumber: string): DoorListMember => ({
  id,
  fullName,
  memberNumber,
  photoUrl: null,
  branchId: null,
  status: 'ACTIVE',
  allowed: true,
  warning: false,
  blocked: false,
  message: 'Gold: 12 days left',
  validUntil: '2026-12-01',
});

const ALINE = '3f2c1b0a-9d8e-4f7a-b6c5-d4e3f2a1b0c9';
const JEAN = '11111111-2222-4333-8444-555555555555';
const printed = 'GP1-abcDEF123456ghiJKL7890';
const list: DoorList = {
  generatedAt: '2026-11-15T06:15:00Z',
  today: '2026-11-15',
  policies: { expired: 'BLOCK', owing: 'WARN' },
  members: [member(ALINE, 'Aline Uwase', 'M-0042'), member(JEAN, 'Jean-Paul Habimana', 'M-0007')],
  printedCards: [{ codeHash: createHash('sha256').update(printed).digest('hex'), memberId: JEAN }],
};

describe('door codes offline', () => {
  it('reads the member id out of an app card', () => {
    const qr = `GPA1.${uuidToB64('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee')}.${uuidToB64(ALINE)}.59824560.dEffY1m8SoOWIfPH`;
    expect(readCode(qr)).toEqual({ kind: 'app', memberId: ALINE });
    expect(findByCode(list, qr)?.fullName).toBe('Aline Uwase');
  });

  it('looks printed cards up by sha256 of the exact text', () => {
    expect(readCode(printed)).toEqual({ kind: 'printed', codeHash: list.printedCards[0].codeHash });
    expect(findByCode(list, printed)?.id).toBe(JEAN);
    expect(findByCode(list, 'GP1-somethingElse1234567')).toBeNull();
  });

  it('rejects anything else', () => {
    expect(readCode('https://example.com')).toEqual({ kind: 'unknown' });
    expect(readCode('GPA1.short.bad.1.x')).toEqual({ kind: 'unknown' });
  });

  it('searches by name in any order, without accents, or by number', () => {
    expect(searchDoorList(list, 'uwase al').map((m) => m.id)).toEqual([ALINE]);
    expect(searchDoorList(list, 'jéan').map((m) => m.id)).toEqual([JEAN]);
    expect(searchDoorList(list, 'm-0007').map((m) => m.id)).toEqual([JEAN]);
    expect(searchDoorList(list, 'zzz')).toEqual([]);
  });
});
