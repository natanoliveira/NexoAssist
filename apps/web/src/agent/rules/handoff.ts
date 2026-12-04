import type { Priority, SupportLevel } from 'tickets/contracts';

export const MIN_CONFIDENCE = 60;

export type HandoffReason = 'requested' | 'critical' | 'low_confidence' | 'overdue';
export type HandoffDecision = { action: 'transfer' | 'offer' | 'none'; reason?: HandoffReason };

export function decideHandoff(input: {
  userAsked: boolean;
  priority?: Priority | undefined;
  overdue: boolean;
  confidence: number;
}): HandoffDecision {
  if (input.userAsked) return { action: 'transfer', reason: 'requested' };
  if (input.priority === 'critical') return { action: 'transfer', reason: 'critical' };
  if (input.confidence < MIN_CONFIDENCE) return { action: 'transfer', reason: 'low_confidence' };
  // Vencido: oferece antes de transferir, porque o funcionário pode ter informação nova para o chamado.
  if (input.overdue) return { action: 'offer', reason: 'overdue' };
  return { action: 'none' };
}

export function chooseSupportLevel(input: { priority?: Priority | undefined; overdue: boolean; kbTried: boolean }): SupportLevel {
  return input.priority === 'critical' || input.overdue || input.kbTried ? 'N2' : 'N1';
}
