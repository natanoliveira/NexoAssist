import { createTool } from '@mastra/core/tools';
import { category, ticketType } from 'tickets/contracts';
import { z } from 'zod';
import type { TicketSummary } from '@/db/types';
import { createDraft, markWaitingAnalyst } from '@/lib/conversation';
import { AppError } from '@/lib/errors';
import { PRIORITY_LABEL, STATUS_LABEL, formatAgo, formatDue } from '@/lib/format';
import type { Session } from '@/lib/session-token';
import { tickets } from '@/lib/tickets';
import type { Caller } from '@/lib/tickets-client';
import type { TurnRecorder } from './recorder';
import { findDuplicate } from './rules/duplicate';
import { chooseSupportLevel } from './rules/handoff';
import { classifyPriority } from './rules/priority';
import { canReopen } from './rules/reopen';
import { SLA, calculateDueAt } from './rules/sla';

export type ToolContext = {
  session: Session;
  caller: Caller;
  conversationId: string;
  recorder: TurnRecorder;
  now: Date;
};

const summarize = (t: TicketSummary) => ({
  id: t.id,
  title: t.title,
  status: STATUS_LABEL[t.status],
  priority: PRIORITY_LABEL[t.priority],
  category: t.category,
  overdue: t.overdue,
});

// Falha do sistema de chamados vira resultado da tool, para o modelo explicar ao funcionário em vez de o turno quebrar.
async function safe<T>(fn: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AppError) return { error: err.message };
    throw err;
  }
}

export function buildTools(ctx: ToolContext) {
  const { recorder, caller, now } = ctx;

  const searchHelpCenter = createTool({
    id: 'search_help_center',
    description: 'Busca artigos na central de ajuda de TI. Use antes de abrir chamado para dúvidas e problemas comuns.',
    inputSchema: z.object({ query: z.string().min(2).describe('Palavras-chave do problema, em português.') }),
    execute: ({ query }) =>
      safe(() =>
        recorder.step('search_help_center', 'buscou na central de ajuda', `“${query}”`, async () => {
          recorder.kbTried = true;
          const found = await tickets.searchKb(caller, query);
          const output = found.length ? found.map((a) => `${a.id} · relevância ${a.relevance.toFixed(2)}`).join(', ') : 'nenhum artigo';
          return { value: { articles: found }, output };
        }),
      ),
  });

  const listMyTickets = createTool({
    id: 'list_my_tickets',
    description:
      'Lista os chamados do funcionário. scope=active para abertos; recent para resolvidos nos últimos 7 dias (podem ser reabertos). Use showSelection quando ele precisar escolher um entre vários.',
    inputSchema: z.object({
      scope: z.enum(['active', 'recent', 'all']).default('active'),
      showSelection: z.boolean().default(false),
    }),
    execute: ({ scope, showSelection }) =>
      safe(() =>
        recorder.step('list_my_tickets', 'consultou seus chamados', `solicitante=${ctx.session.email.split('@')[0]}, ${scope}`, async () => {
          const list = await tickets.listTickets(caller, scope);
          if (showSelection && list.length > 1) recorder.part({ type: 'ticket_select', tickets: list });
          return { value: { tickets: list.map(summarize), count: list.length }, output: `${list.length} chamado(s)` };
        }),
      ),
  });

  const getTicket = createTool({
    id: 'get_ticket',
    description: 'Consulta um chamado do funcionário pelo número (ex.: INC-20311), com histórico e prazo.',
    inputSchema: z.object({ ticketId: z.string().regex(/^(INC|REQ)-\d+$/i) }),
    execute: ({ ticketId }) =>
      safe(() =>
        recorder.step('get_ticket', `consultou o ${ticketId.toUpperCase()}`, ticketId.toUpperCase(), async () => {
          const ticket = await tickets.getTicket(caller, ticketId.toUpperCase());
          recorder.part({ type: 'ticket', ticket });
          const updatedAt = new Date(ticket.updatedAt);
          if (ticket.overdue) {
            recorder.chip('calculou o prazo');
            recorder.rule(`Prazo de ${SLA[ticket.priority].label} para prioridade ${PRIORITY_LABEL[ticket.priority].toLowerCase()} já passou.`, 'Prazos');
            recorder.part({ type: 'handoff_offer' });
          }
          return {
            value: {
              ...summarize(ticket),
              description: ticket.description,
              lastUpdate: formatAgo(updatedAt, now),
              sla: SLA[ticket.priority].label,
              due: formatDue(new Date(ticket.dueAt), now),
              events: ticket.events.slice(-3).map((e) => e.body),
              hint: ticket.overdue ? 'Chamado vencido: ofereça chamar um analista (já há botões na tela).' : undefined,
            },
            output: `${STATUS_LABEL[ticket.status]}${ticket.overdue ? ' · prazo vencido' : ''}`,
          };
        }),
      ),
  });

  const draftNewTicket = createTool({
    id: 'draft_new_ticket',
    description:
      'Monta o rascunho de um chamado novo para o funcionário confirmar. Só chame quando souber o problema, quem é afetado e a urgência. O código calcula prioridade, prazo e verifica duplicidade.',
    inputSchema: z.object({
      type: ticketType.describe('INC quando algo parou ou não funciona; REQ para pedido de acesso, equipamento ou software.'),
      category,
      title: z.string().min(5).max(90),
      description: z.string().min(10).max(600).describe('Descrição completa para o analista não precisar perguntar de novo.'),
      affected: z.enum(['me', 'team', 'company']),
      blocksWork: z.boolean().describe('Impede de trabalhar, sem alternativa.'),
      sameDayCommitment: z.boolean().describe('Há compromisso hoje que depende disso.'),
    }),
    execute: (input) =>
      safe(async () => {
        const active = await recorder.step('list_my_tickets', 'verificou duplicidade', 'chamados ativos', async () => {
          const list = await tickets.listTickets(caller, 'active');
          return { value: list, output: `${list.length} ativo(s)` };
        });
        const duplicate = findDuplicate({ category: input.category, text: `${input.title} ${input.description}` }, active);
        if (duplicate) {
          recorder.rule(`Já existe o ${duplicate.ticket.id} aberto sobre o mesmo assunto (similaridade ${duplicate.similarity}).`, 'Sem duplicidade');
          recorder.part({ type: 'ticket', ticket: duplicate.ticket });
          return { duplicateOf: summarize(duplicate.ticket), hint: 'Não crie outro: proponha complementar este chamado com draft_ticket_update.' };
        }

        const { priority, reason } = classifyPriority(input);
        const dueAt = calculateDueAt(priority, now);
        recorder.chip('classificou a prioridade');
        recorder.rule(`${PRIORITY_LABEL[priority]}: ${reason}`, 'Prioridade');
        recorder.rule(`Prazo de ${SLA[priority].label}: resposta até ${formatDue(dueAt, now)}.`, 'Prazos');
        recorder.rule('Nada é criado antes da confirmação do funcionário.', 'Abertura');

        const draftId = await recorder.step('draft_new_ticket', 'montou o rascunho', `${input.type} · ${input.category}`, async () => {
          const id = await createDraft({
            conversationId: ctx.conversationId,
            kind: 'create',
            payload: { ...input, priority, priorityReason: reason, dueAt: dueAt.toISOString() },
          });
          return { value: id, output: `${id} · ${PRIORITY_LABEL[priority]}` };
        });
        recorder.part({ type: 'draft', draftId });
        return { draftId, priority: PRIORITY_LABEL[priority], priorityReason: reason, dueText: formatDue(dueAt, now), sla: SLA[priority].label };
      }),
  });

  const draftTicketUpdate = createTool({
    id: 'draft_ticket_update',
    description: 'Monta o rascunho para complementar um chamado aberto do funcionário ou reabrir um resolvido há até 7 dias.',
    inputSchema: z.object({
      ticketId: z.string().regex(/^(INC|REQ)-\d+$/i),
      comment: z.string().min(5).max(600).describe('Informação nova, escrita para o analista.'),
      reopen: z.boolean().default(false),
    }),
    execute: ({ ticketId, comment, reopen }) =>
      safe(async () => {
        const ticket = await tickets.getTicket(caller, ticketId.toUpperCase());
        if (reopen && !canReopen(ticket, now)) {
          recorder.rule(`${ticket.id} foi resolvido há mais de 7 dias e não pode ser reaberto.`, 'Reabertura');
          return { error: 'Não pode ser reaberto: resolvido há mais de 7 dias. Ofereça abrir um chamado novo citando este.' };
        }
        if (reopen) recorder.rule(`${ticket.id} foi resolvido há menos de 7 dias e pode ser reaberto.`, 'Reabertura');
        const draftId = await recorder.step('draft_ticket_update', reopen ? 'montou a reabertura' : 'montou a atualização', ticket.id, async () => {
          const id = await createDraft({
            conversationId: ctx.conversationId,
            kind: reopen ? 'reopen' : 'update',
            targetTicketId: ticket.id,
            payload: {
              type: ticket.type,
              category: ticket.category,
              priority: ticket.priority,
              priorityReason: 'Mantida a prioridade do chamado.',
              title: ticket.title,
              description: ticket.description,
              affected: ticket.affected,
              dueAt: calculateDueAt(ticket.priority, now).toISOString(),
              comment,
            },
          });
          return { value: id, output: id };
        });
        recorder.part({ type: 'draft', draftId });
        return { draftId, ticketId: ticket.id };
      }),
  });

  const transferToAnalyst = createTool({
    id: 'transfer_to_analyst',
    description:
      'Transfere a conversa para um analista humano, com um resumo do caso. Use quando o funcionário pedir, em caso crítico, ou quando você não tiver segurança. Depois disso você para de responder.',
    inputSchema: z.object({
      reason: z.enum(['requested', 'critical', 'low_confidence', 'overdue']),
      summary: z.string().min(20).max(800).describe('Resumo para o analista: problema, o que já foi tentado, chamado e motivo.'),
      tried: z.array(z.string()).max(5).default([]),
      ticketId: z.string().regex(/^(INC|REQ)-\d+$/i).optional(),
      confidence: z.number().int().min(0).max(100),
    }),
    execute: (input) =>
      safe(() => transfer(ctx, input)),
  });

  return { searchHelpCenter, listMyTickets, getTicket, draftNewTicket, draftTicketUpdate, transferToAnalyst };
}

export async function transfer(
  ctx: ToolContext,
  input: { reason: 'requested' | 'critical' | 'low_confidence' | 'overdue'; summary: string; tried: string[]; ticketId?: string | undefined; confidence: number },
) {
  const { recorder, caller, now } = ctx;
  if (recorder.transferred) return { alreadyTransferred: true };
  const ticketId = input.ticketId?.toUpperCase();
  const ticket = ticketId ? await tickets.getTicket(caller, ticketId).catch(() => null) : null;
  const level = chooseSupportLevel({ priority: ticket?.priority, overdue: ticket?.overdue ?? input.reason === 'overdue', kbTried: recorder.kbTried });
  const contactBy = calculateDueAt(ticket?.priority === 'critical' ? 'critical' : 'high', now);

  await recorder.step('transfer_to_analyst', `transferiu para o Suporte ${level}`, input.reason, async () => {
    if (ticket) await tickets.transfer(caller, ticket.id, { level, summary: input.summary });
    await markWaitingAnalyst({
      conversationId: ctx.conversationId,
      level,
      ticketId: ticket?.id,
      handoff: { summary: input.summary, reason: input.reason, confidence: input.confidence, tried: input.tried, at: now.toISOString() },
    });
    return { value: null, output: `Suporte ${level}${ticket ? ` · ${ticket.id}` : ''}` };
  });
  recorder.transferred = true;
  recorder.rule(`Transferência por ${REASON_TEXT[input.reason]}, com resumo do caso.`, 'Transferência');
  return { level: `Suporte ${level}`, contactBy: formatDue(contactBy, now) };
}

const REASON_TEXT = {
  requested: 'pedido do funcionário',
  critical: 'caso crítico',
  low_confidence: 'baixa segurança do agent',
  overdue: 'chamado vencido',
} as const;
