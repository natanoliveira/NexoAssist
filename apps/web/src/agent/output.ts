import { z } from 'zod';

export const RULES = ['Abertura', 'Prioridade', 'Prazos', 'Sem duplicidade', 'Reabertura', 'Transferência', 'Privacidade', 'Escopo', 'Central de ajuda', 'Condução'] as const;

export const INTENTS = {
  question: 'Tirar dúvida',
  ticket_status: 'Consultar chamado',
  new_problem: 'Relatar problema ou pedido',
  update_ticket: 'Complementar chamado',
  answer: 'Responder pergunta do agent',
  talk_to_analyst: 'Falar com analista',
  out_of_scope: 'Fora de escopo',
  greeting: 'Saudação',
  other: 'Outro',
} as const;

// Ordem importa: o modelo escreve o entendimento e a decisão antes da resposta, e a resposta chega por streaming no fim.
export const turnOutput = z.object({
  understood: z.string().describe('Uma frase com o que o funcionário quer ou relatou, considerando o histórico.'),
  intent: z.enum(Object.keys(INTENTS) as [keyof typeof INTENTS, ...(keyof typeof INTENTS)[]]),
  entities: z.array(z.object({ label: z.string(), value: z.string() })).max(6).describe('Dados extraídos: sintoma, sistema, número do chamado, prazo, quem é afetado.'),
  missing: z.array(z.string()).max(4).describe('Informações que ainda faltam para agir.'),
  action: z.string().describe('O que você fez ou vai fazer neste turno, em uma frase.'),
  discarded: z.array(z.string()).max(3).describe('Alternativas consideradas e descartadas, com o motivo curto.'),
  confidence: z.number().int().min(0).max(100).describe('Sua segurança de que entendeu e escolheu a ação certa.'),
  rules: z
    .array(z.object({ text: z.string(), rule: z.enum(RULES) }))
    .max(4)
    .describe('Regras do service desk que justificam a decisão, cada uma em uma frase.'),
  quickReplies: z.array(z.string().max(40)).max(4).describe('Opções curtas para o funcionário responder com um clique, quando houver pergunta fechada.'),
  reply: z.string().describe('A mensagem para o funcionário, seguindo a voz do Nexo Assist.'),
});

export type TurnOutput = z.infer<typeof turnOutput>;
