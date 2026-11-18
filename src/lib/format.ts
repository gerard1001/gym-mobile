import { defineStrings, pick } from '@/i18n';
import { currencyDecimals, fromMinorUnits, type CalendarDate, type MembershipStatus } from '@/shared';

const S = defineStrings({
  en: {
    months: 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
    days: 'Sun,Mon,Tue,Wed,Thu,Fri,Sat',
    endsToday: 'Ends today',
    daysLeft: (n: number) => (n === 1 ? '1 day left' : `${n} days left`),
    endedAgo: (n: number) => (n === 1 ? 'Ended yesterday' : `Ended ${n} days ago`),
    justNow: 'just now',
    minAgo: (n: number) => `${n} min ago`,
    hoursAgo: (n: number) => `${n} h ago`,
    yesterday: 'yesterday',
    daysAgo: (n: number) => `${n} days ago`,
    ACTIVE: 'Active',
    EXPIRING_SOON: 'Ending soon',
    UPCOMING: 'Starts soon',
    SUSPENDED: 'Paused',
    EXPIRED: 'Expired',
    NONE: 'No membership',
  },
  fr: {
    months: 'janv.,févr.,mars,avr.,mai,juin,juil.,août,sept.,oct.,nov.,déc.',
    days: 'dim.,lun.,mar.,mer.,jeu.,ven.,sam.',
    endsToday: "Se termine aujourd'hui",
    daysLeft: (n: number) => (n === 1 ? 'Encore 1 jour' : `Encore ${n} jours`),
    endedAgo: (n: number) => (n === 1 ? 'Terminé hier' : `Terminé il y a ${n} jours`),
    justNow: "à l'instant",
    minAgo: (n: number) => `il y a ${n} min`,
    hoursAgo: (n: number) => `il y a ${n} h`,
    yesterday: 'hier',
    daysAgo: (n: number) => `il y a ${n} jours`,
    ACTIVE: 'Actif',
    EXPIRING_SOON: 'Bientôt fini',
    UPCOMING: 'Commence bientôt',
    SUSPENDED: 'En pause',
    EXPIRED: 'Expiré',
    NONE: "Pas d'abonnement",
  },
  rw: {
    months: 'Mut,Gas,Wer,Mat,Gic,Kam,Nya,Kan,Nze,Ukw,Ugu,Uku',
    days: 'Cyu,Mbe,Kab,Gtu,Kan,Gnu,Gnd',
    endsToday: 'Birangira uyu munsi',
    daysLeft: (n: number) => (n === 1 ? 'Hasigaye umunsi 1' : `Hasigaye iminsi ${n}`),
    endedAgo: (n: number) => (n === 1 ? 'Byarangiye ejo' : `Byarangiye hashize iminsi ${n}`),
    justNow: 'ubu nyine',
    minAgo: (n: number) => `hashize iminota ${n}`,
    hoursAgo: (n: number) => `hashize amasaha ${n}`,
    yesterday: 'ejo hashize',
    daysAgo: (n: number) => `hashize iminsi ${n}`,
    ACTIVE: 'Birakora',
    EXPIRING_SOON: 'Biri hafi kurangira',
    UPCOMING: 'Bizatangira vuba',
    SUSPENDED: 'Byahagaritswe',
    EXPIRED: 'Byarangiye',
    NONE: 'Nta bunyamuryango',
  },
});

const month = (i: number) => pick(S).months.split(',')[i];

/** "15,000 RWF" (amounts from the API are in minor units; RWF has none). */
export function money(minor: number, currency = 'RWF'): string {
  const decimals = currencyDecimals(currency);
  const amount = fromMinorUnits(minor, currency);
  const digits = Math.abs(amount)
    .toFixed(decimals)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${amount < 0 ? '-' : ''}${digits} ${currency}`;
}

/** "12 Dec 2026" from "2026-12-12". */
export function calendarDate(date: CalendarDate | null | undefined): string {
  if (!date) return '';
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${month(m - 1)} ${y}`;
}

/** "12 Dec 2026" from an ISO instant, in the phone's timezone. */
export function instantDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getDate()} ${month(d.getMonth())} ${d.getFullYear()}`;
}

/** "3 days left", "Ends today", "Ended 4 days ago". */
export function daysLeftLabel(daysLeft: number | null): string {
  if (daysLeft === null) return '';
  const s = pick(S);
  if (daysLeft === 0) return s.endsToday;
  if (daysLeft > 0) return s.daysLeft(daysLeft);
  return s.endedAgo(-daysLeft);
}

export type StatusTone = 'good' | 'warn' | 'bad' | 'neutral';

export const STATUS_TONE: Record<MembershipStatus, StatusTone> = {
  ACTIVE: 'good',
  EXPIRING_SOON: 'warn',
  UPCOMING: 'neutral',
  SUSPENDED: 'neutral',
  EXPIRED: 'bad',
  NONE: 'bad',
};

export const statusLabel = (s: MembershipStatus) => pick(S)[s];

/** "just now", "5 min ago", "2 h ago", "3 days ago". */
export function timeAgo(ms: number, now = Date.now()): string {
  const s = pick(S);
  const sec = Math.max(0, Math.round((now - ms) / 1000));
  if (sec < 60) return s.justNow;
  const m = Math.round(sec / 60);
  if (m < 60) return s.minAgo(m);
  const h = Math.round(m / 60);
  if (h < 24) return s.hoursAgo(h);
  const d = Math.round(h / 24);
  return d === 1 ? s.yesterday : s.daysAgo(d);
}

/** "Mon 16 Nov, 18:00" in the phone's timezone. */
export function dayTime(iso: string): string {
  const d = new Date(iso);
  return `${pick(S).days.split(',')[d.getDay()]} ${d.getDate()} ${month(d.getMonth())}, ${clock(iso)}`;
}

/** "18:00" */
export function clock(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** A local Date → "YYYY-MM-DD" (the phone's calendar day). */
export function toCalendarDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** "YYYY-MM-DD" → a local Date at noon (safe from timezone edges). */
export function fromCalendarDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
