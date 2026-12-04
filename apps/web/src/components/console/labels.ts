import type { Handoff } from '@/db/types';
import type { ConversationSummary } from '@/lib/console';

export function handoffReason(handoff: Handoff | null, lowConfidence: number | null): string | null {
  if (!handoff) return null;
  switch (handoff.reason) {
    case 'low_confidence':
      return `Agent pediu ajuda · confiança ${lowConfidence ?? handoff.confidence}%`;
    case 'requested':
      return 'Pedido do funcionário';
    case 'critical':
      return 'Caso crítico';
    case 'overdue':
      return 'Chamado vencido';
    case 'limit':
      return 'Limite de mensagens';
  }
}

export function statusLabel(c: Pick<ConversationSummary, 'status' | 'analystId' | 'analystName'>, me: string) {
  if (c.status === 'waiting_analyst') return { text: 'Aguardando atendente', tone: 'bg-warning-soft text-warning-text' };
  if (c.status === 'agent') return { text: 'Com o agent', tone: 'bg-ai-soft text-ai-text' };
  if (c.analystId === me) return { text: 'Você está atendendo', tone: 'bg-brand-soft text-brand-text' };
  return { text: `Com ${c.analystName ?? 'outro analista'}`, tone: 'bg-subtle text-ink-2' };
}

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
