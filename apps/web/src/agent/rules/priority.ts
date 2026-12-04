import type { Priority } from 'tickets/contracts';

export type PriorityInput = {
  type: 'INC' | 'REQ';
  affected: 'me' | 'team' | 'company';
  blocksWork: boolean;
  sameDayCommitment: boolean;
};

export type PriorityDecision = { priority: Priority; reason: string };

// Impacto (quantas pessoas) × urgência (compromisso em risco), conforme a tabela do service desk.
export function classifyPriority(input: PriorityInput): PriorityDecision {
  if (input.type === 'INC' && input.blocksWork && input.affected !== 'me') {
    return { priority: 'critical', reason: `Algo está parado para ${input.affected === 'team' ? 'uma equipe' : 'a empresa'}.` };
  }
  if (input.sameDayCommitment) return { priority: 'high', reason: 'Há um compromisso hoje que depende disso.' };
  if (input.blocksWork) return { priority: 'high', reason: 'Impede você de trabalhar.' };
  if (input.type === 'REQ') return { priority: 'low', reason: 'Pedido sem urgência.' };
  return { priority: 'medium', reason: 'Atrapalha, mas há alternativa.' };
}
