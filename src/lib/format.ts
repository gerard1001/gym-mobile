import { currencyDecimals, fromMinorUnits, type CalendarDate, type MembershipStatus } from '@/shared';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "12 Dec 2026" from an ISO instant, in the phone's timezone. */
export function instantDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "3 days left", "Ends today", "Ended 4 days ago". */
export function daysLeftLabel(daysLeft: number | null): string {
  if (daysLeft === null) return '';
  if (daysLeft === 0) return 'Ends today';
  if (daysLeft === 1) return '1 day left';
  if (daysLeft > 1) return `${daysLeft} days left`;
  const ago = -daysLeft;
  return ago === 1 ? 'Ended yesterday' : `Ended ${ago} days ago`;
}

export type StatusTone = 'good' | 'warn' | 'bad' | 'neutral';

export const STATUS: Record<MembershipStatus, { label: string; tone: StatusTone }> = {
  ACTIVE: { label: 'Active', tone: 'good' },
  EXPIRING_SOON: { label: 'Ending soon', tone: 'warn' },
  UPCOMING: { label: 'Starts soon', tone: 'neutral' },
  SUSPENDED: { label: 'Paused', tone: 'neutral' },
  EXPIRED: { label: 'Expired', tone: 'bad' },
  NONE: { label: 'No membership', tone: 'bad' },
};
