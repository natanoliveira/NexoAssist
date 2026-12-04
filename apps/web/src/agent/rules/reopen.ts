import type { Ticket } from 'tickets/contracts';

export const REOPEN_WINDOW_DAYS = 7;

export function canReopen(ticket: Pick<Ticket, 'status' | 'resolvedAt'>, now: Date): boolean {
  if ((ticket.status !== 'resolved' && ticket.status !== 'closed') || !ticket.resolvedAt) return false;
  return now.getTime() - new Date(ticket.resolvedAt).getTime() <= REOPEN_WINDOW_DAYS * 24 * 3_600_000;
}
