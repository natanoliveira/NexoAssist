import 'server-only';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { conversations, messages } from '@/db/schema';
import type { Handoff } from '@/db/types';
import type { ConversationStatus } from './chat-types';
import { loadConversation } from './conversation';
import { AppError } from './errors';
import type { Session } from './session-token';
import { tickets } from './tickets';

export const CONSOLE_FILTERS = ['all', 'waiting', 'agent', 'mine'] as const;
export type ConsoleFilter = (typeof CONSOLE_FILTERS)[number];

type Analyst = Pick<Session, 'employeeId' | 'name'>;

export type ConversationSummary = {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeDepartment: string;
  status: ConversationStatus;
  analystId: string | null;
  analystName: string | null;
  supportLevel: 'N1' | 'N2' | null;
  ticketId: string | null;
  handoff: Handoff | null;
  lowConfidence: number | null;
  userMessageCount: number;
  lastMessage: string | null;
  lastMessageAt: string;
};

function filterWhere(filter: ConsoleFilter, analystId: string) {
  switch (filter) {
    case 'waiting':
      return eq(conversations.status, 'waiting_analyst');
    case 'agent':
      return eq(conversations.status, 'agent');
    case 'mine':
      return and(eq(conversations.status, 'with_analyst'), eq(conversations.analystId, analystId));
    case 'all':
      return ne(conversations.status, 'closed');
  }
}

export async function listConversations(analyst: Analyst, filter: ConsoleFilter): Promise<ConversationSummary[]> {
  // Última mensagem por conversa numa subconsulta lateral, sem N+1.
  const last = sql<string | null>`(select m.content from ${messages} m where m.conversation_id = ${conversations.id} and m.role <> 'system' order by m.created_at desc limit 1)`;
  const rows = await db
    .select({ c: conversations, lastMessage: last })
    .from(conversations)
    .where(filterWhere(filter, analyst.employeeId))
    // Quem espera atendimento vem primeiro; dentro de cada grupo, o mais recente.
    .orderBy(sql`(${conversations.status} = 'waiting_analyst') desc`, desc(conversations.lastMessageAt))
    .limit(100);
  return rows.map(({ c, lastMessage }) => ({
    id: c.id,
    employeeId: c.employeeId,
    employeeName: c.employeeName,
    employeeDepartment: c.employeeDepartment,
    status: c.status,
    analystId: c.analystId,
    analystName: c.analystName,
    supportLevel: c.supportLevel,
    ticketId: c.ticketId,
    handoff: c.handoff,
    lowConfidence: c.lowConfidence,
    userMessageCount: c.userMessageCount,
    lastMessage,
    lastMessageAt: c.lastMessageAt.toISOString(),
  }));
}

async function findOpen(id: string) {
  const [row] = await db.select().from(conversations).where(eq(conversations.id, id));
  if (!row || row.status === 'closed') throw new AppError('CONVERSATION_NOT_FOUND');
  return row;
}

export async function conversationDetail(analyst: Analyst, id: string) {
  const conversation = await findOpen(id);
  const chat = await loadConversation(conversation);
  // O painel de chamados é complementar: se o serviço cair, a conversa continua visível.
  const employeeTickets = await tickets
    .employeeTickets({ employeeId: analyst.employeeId, role: 'analyst' }, conversation.employeeId)
    .then((list) => ({ list, error: null }))
    .catch((err: unknown) => ({ list: [], error: err instanceof AppError ? err.message : 'Não foi possível carregar os chamados.' }));
  return {
    ...chat,
    summary: (await listConversations(analyst, 'all')).find((c) => c.id === id) ?? null,
    handoff: conversation.handoff,
    lowConfidence: conversation.lowConfidence,
    ticketId: conversation.ticketId,
    analystId: conversation.analystId,
    employee: { id: conversation.employeeId, name: conversation.employeeName, department: conversation.employeeDepartment },
    tickets: employeeTickets,
  };
}

// Troca de estado com controle otimista: o UPDATE só vale se a conversa ainda estiver no estado esperado.
async function transition(id: string, input: { from: ConversationStatus[]; analystId?: string; set: Partial<typeof conversations.$inferInsert>; note: string }) {
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(conversations)
      .set({ ...input.set, version: sql`${conversations.version} + 1`, updatedAt: new Date(), lastMessageAt: new Date() })
      .where(
        and(
          eq(conversations.id, id),
          inArray(conversations.status, input.from),
          ...(input.analystId ? [eq(conversations.analystId, input.analystId)] : []),
        ),
      )
      .returning({ id: conversations.id });
    if (!updated.length) {
      const [current] = await tx.select().from(conversations).where(eq(conversations.id, id));
      if (!current || current.status === 'closed') throw new AppError('CONVERSATION_NOT_FOUND');
      if (current.status === 'with_analyst' && current.analystId !== input.analystId) throw new AppError('CONVERSATION_TAKEN');
      throw new AppError('CONVERSATION_STATE');
    }
    await tx.insert(messages).values({ conversationId: id, role: 'system', content: input.note });
  });
}

export function takeConversation(analyst: Analyst, id: string) {
  return transition(id, {
    from: ['agent', 'waiting_analyst'],
    set: { status: 'with_analyst', analystId: analyst.employeeId, analystName: analyst.name },
    note: `${analyst.name} assumiu a conversa`,
  });
}

export function releaseConversation(analyst: Analyst, id: string) {
  return transition(id, {
    from: ['with_analyst'],
    analystId: analyst.employeeId,
    set: { status: 'agent', analystId: null, analystName: null, handoff: null },
    note: 'Conversa devolvida ao Nexo Assist',
  });
}

export function closeConversation(analyst: Analyst, id: string) {
  return transition(id, {
    from: ['with_analyst'],
    analystId: analyst.employeeId,
    set: { status: 'closed' },
    note: `${analyst.name} encerrou a conversa`,
  });
}

export async function replyAsAnalyst(analyst: Analyst, id: string, content: string): Promise<void> {
  const conversation = await findOpen(id);
  if (conversation.status !== 'with_analyst') throw new AppError('CONVERSATION_STATE', 'Assuma a conversa antes de responder.');
  if (conversation.analystId !== analyst.employeeId) throw new AppError('CONVERSATION_TAKEN');
  await db.transaction(async (tx) => {
    await tx.insert(messages).values({ conversationId: id, role: 'analyst', authorName: analyst.name, content });
    await tx.update(conversations).set({ lastMessageAt: new Date(), updatedAt: new Date() }).where(eq(conversations.id, id));
  });
}

export type ConsoleDetail = Awaited<ReturnType<typeof conversationDetail>>;
