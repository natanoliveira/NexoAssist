import type { Priority } from 'tickets/contracts';

// Horário de Brasília. Sem horário de verão desde 2019, então o deslocamento é fixo.
const BRT_OFFSET_MS = -3 * 3_600_000;
const OPEN_HOUR = 8;
const CLOSE_HOUR = 18;
const MINUTE = 60_000;
const BUSINESS_DAY_MINUTES = (CLOSE_HOUR - OPEN_HOUR) * 60;

type SlaRule = { label: string; minutes: number; businessTime: boolean };

export const SLA: Record<Priority, SlaRule> = {
  critical: { label: '1 hora', minutes: 60, businessTime: false },
  high: { label: '4 horas úteis', minutes: 4 * 60, businessTime: true },
  medium: { label: '3 dias úteis', minutes: 3 * BUSINESS_DAY_MINUTES, businessTime: true },
  low: { label: '5 dias úteis', minutes: 5 * BUSINESS_DAY_MINUTES, businessTime: true },
};

const toLocal = (d: Date) => new Date(d.getTime() + BRT_OFFSET_MS);
const fromLocal = (d: Date) => new Date(d.getTime() - BRT_OFFSET_MS);

function alignToBusinessTime(local: Date): Date {
  const d = new Date(local);
  for (;;) {
    const weekday = d.getUTCDay();
    const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
    if (weekday === 0 || weekday === 6 || minutes >= CLOSE_HOUR * 60) {
      d.setUTCDate(d.getUTCDate() + 1);
      d.setUTCHours(OPEN_HOUR, 0, 0, 0);
      continue;
    }
    if (minutes < OPEN_HOUR * 60) d.setUTCHours(OPEN_HOUR, 0, 0, 0);
    return d;
  }
}

export function addBusinessMinutes(start: Date, minutes: number): Date {
  let cursor = toLocal(start);
  let left = minutes;
  for (;;) {
    cursor = alignToBusinessTime(cursor);
    const close = new Date(cursor);
    close.setUTCHours(CLOSE_HOUR, 0, 0, 0);
    const available = (close.getTime() - cursor.getTime()) / MINUTE;
    if (left <= available) return fromLocal(new Date(cursor.getTime() + left * MINUTE));
    left -= available;
    cursor = close;
  }
}

export function calculateDueAt(priority: Priority, from: Date): Date {
  const rule = SLA[priority];
  return rule.businessTime ? addBusinessMinutes(from, rule.minutes) : new Date(from.getTime() + rule.minutes * MINUTE);
}

export function isOverdue(dueAt: Date, now: Date): boolean {
  return dueAt.getTime() < now.getTime();
}
