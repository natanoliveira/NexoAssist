import 'server-only';
import { and, asc, desc, eq, lt, ne, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { conversations, decisions, drafts, messages } from '@/db/schema';
import type { DraftPayload, Handoff, MessagePart } from '@/db/types';
import type { DecisionView } from '@/agent/events';
import type { ChatData } from './chat-types';
import { AppError } from './errors';
import { formatDue } from './format';
import { tickets } from './tickets';
import type { Caller } from './tickets-client';

export type Conversation = typeof conversations.$inferSelect;

export async function createDraft(input: {
  conversationId: string;
  kind: 'create' | 'update' | 'reopen';
  payload: DraftPayload;
  targetTicketId?: string;
}): Promise<string> {
  const [row] = await db.execute<{ n: string }>(sql`SELECT nextval('assist.draft_number_seq') AS n`);
  const id = `D-${row?.n}`;
  // Um rascunho pendente por conversa: o novo substitui o anterior.
  await db
    .update(drafts)
    .set({ status: 'cancelled', updatedAt: new Date() })
    .where(and(eq(drafts.conversationId, input.conversationId), eq(drafts.status, 'pending')));
  await db.insert(drafts).values({
    id,
    conversationId: input.conversationId,
    kind: input.kind,
    payload: input.payload,
    targetTicketId: input.targetTicketId ?? null,
  });
  return id;
}

export async function markWaitingAnalyst(input: {
  conversationId: string;
  handoff: Handoff;
  level: 'N1' | 'N2';
  ticketId?: string | undefined;
}): Promise<void> {
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(conversations)
      .set({
        status: 'waiting_analyst',
        handoff: input.handoff,
        supportLevel: input.level,
        ...(input.ticketId && { ticketId: input.ticketId }),
        ...(input.handoff.reason === 'low_confidence' && { lowConfidence: input.handoff.confidence }),
        version: sql`${conversations.version} + 1`,
        updatedAt: new Date(),
      })
      .where(and(eq(conversations.id, input.conversationId), eq(conversations.status, 'agent')))
      .returning({ id: conversations.id });
    if (!updated.length) throw new AppError('CONVERSATION_STATE');
    await tx.insert(messages).values({
      conversationId: input.conversationId,
      role: 'system',
      content: `Transferida para o Suporte ${input.level}`,
    });
  });
}

export const MESSAGE_LIMIT = 30;
const HISTORY_SIZE = 20;

type Owner = { employeeId: string; name: string; department: string };

export async function currentConversation(owner: Owner): Promise<Conversation> {
  const [open] = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.employeeId, owner.employeeId), ne(conversations.status, 'closed')))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(1);
  if (open) return open;
  const [created] = await db
    .insert(conversations)
    .values({ employeeId: owner.employeeId, employeeName: owner.name, employeeDepartment: owner.department })
    .returning();
  return created!;
}

// Nova conversa só a partir do agent: com analista, quem encerra é o analista.
export async function startNewConversation(owner: Owner): Promise<Conversation> {
  await db
    .update(conversations)
    .set({ status: 'closed', updatedAt: new Date(), version: sql`${conversations.version} + 1` })
    .where(and(eq(conversations.employeeId, owner.employeeId), eq(conversations.status, 'agent')));
  return currentConversation(owner);
}

export async function loadConversation(conversation: Conversation): Promise<ChatData> {
  const rows = await db
    .select({ message: messages, decision: decisions })
    .from(messages)
    .leftJoin(decisions, eq(decisions.messageId, messages.id))
    .where(eq(messages.conversationId, conversation.id))
    .orderBy(asc(messages.createdAt));
  const draftRows = await db.select().from(drafts).where(eq(drafts.conversationId, conversation.id));
  return {
    conversation: {
      id: conversation.id,
      status: conversation.status,
      userMessageCount: conversation.userMessageCount,
      supportLevel: conversation.supportLevel,
      analystName: conversation.analystName,
    },
    messages: rows.map(({ message, decision }) => ({
      id: message.id,
      role: message.role,
      authorName: message.authorName,
      content: message.content,
      parts: message.parts,
      createdAt: message.createdAt.toISOString(),
      decision: decision && toDecisionView(decision),
    })),
    drafts: draftRows.map((d) => ({
      id: d.id,
      kind: d.kind,
      status: d.status,
      targetTicketId: d.targetTicketId,
      createdTicketId: d.createdTicketId,
      payload: d.payload,
    })),
    limit: MESSAGE_LIMIT,
  };
}

function toDecisionView(d: typeof decisions.$inferSelect): DecisionView {
  const { id, createdAt, ...decision } = d;
  void id;
  void createdAt;
  return decision;
}

// Pedido de analista sem passar pelo agent: usado quando a conversa bate o limite de mensagens.
export async function requestAnalyst(owner: Owner, now: Date): Promise<void> {
  const conversation = await currentConversation(owner);
  if (conversation.status !== 'agent') return;
  await markWaitingAnalyst({
    conversationId: conversation.id,
    level: 'N1',
    ticketId: conversation.ticketId ?? undefined,
    handoff: {
      summary: `${owner.name} pediu um analista depois de a conversa atingir o limite de ${MESSAGE_LIMIT} mensagens. Leia o histórico para o contexto.`,
      reason: 'limit',
      confidence: 0,
      tried: [],
      at: now.toISOString(),
    },
  });
}

export async function addUserMessage(conversation: Conversation, content: string): Promise<number> {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(conversations)
      .set({ userMessageCount: sql`${conversations.userMessageCount} + 1`, lastMessageAt: new Date(), updatedAt: new Date() })
      .where(and(eq(conversations.id, conversation.id), lt(conversations.userMessageCount, MESSAGE_LIMIT)))
      .returning({ count: conversations.userMessageCount });
    if (!updated) throw new AppError('LIMIT_REACHED');
    await tx.insert(messages).values({ conversationId: conversation.id, role: 'user', content });
    return updated.count;
  });
}

export async function recentHistory(conversationId: string) {
  const rows = await db
    .select({ role: messages.role, content: messages.content, authorName: messages.authorName })
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(HISTORY_SIZE);
  return rows
    .reverse()
    .filter((m) => m.role !== 'system')
    .map((m) =>
      m.role === 'user'
        ? { role: 'user' as const, content: m.content }
        : { role: 'assistant' as const, content: m.role === 'analyst' ? `[Analista ${m.authorName ?? ''}] ${m.content}` : m.content },
    );
}

export async function saveAgentReply(input: {
  conversationId: string;
  content: string;
  parts: MessagePart[];
  decision: Omit<typeof decisions.$inferInsert, 'messageId'>;
}): Promise<string> {
  return db.transaction(async (tx) => {
    const [message] = await tx
      .insert(messages)
      .values({ conversationId: input.conversationId, role: 'agent', authorName: 'Nexo Assist', content: input.content, parts: input.parts })
      .returning({ id: messages.id });
    await tx.insert(decisions).values({ ...input.decision, messageId: message!.id });
    await tx.update(conversations).set({ lastMessageAt: new Date(), updatedAt: new Date() }).where(eq(conversations.id, input.conversationId));
    return message!.id;
  });
}

async function ownedDraft(tx: Tx, employeeId: string, draftId: string) {
  // FOR UPDATE: um segundo "Confirmar" espera o primeiro terminar e encontra o rascunho já confirmado.
  const [row] = await tx
    .select({ draft: drafts })
    .from(drafts)
    .innerJoin(conversations, eq(conversations.id, drafts.conversationId))
    .where(and(eq(drafts.id, draftId), eq(conversations.employeeId, employeeId)))
    .for('update');
  if (!row) throw new AppError('CONVERSATION_NOT_FOUND', 'Rascunho não encontrado.');
  return row.draft;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function confirmDraft(caller: Caller, draftId: string, now: Date) {
  return db.transaction(async (tx) => {
    const draft = await ownedDraft(tx, caller.employeeId, draftId);
    if (draft.status !== 'pending') throw new AppError('DRAFT_NOT_PENDING');
    const p = draft.payload;
    // Se o sistema de chamados falhar, o erro desfaz a transação e o rascunho continua pendente.
    const ticket =
      draft.kind === 'create'
        ? await tickets.createTicket(caller, {
            type: p.type,
            category: p.category,
            priority: p.priority,
            title: p.title,
            description: p.description,
            affected: p.affected,
            dueAt: p.dueAt,
          })
        : await tickets.updateTicket(caller, draft.targetTicketId!, { comment: p.comment ?? p.description, ...(draft.kind === 'reopen' && { reopen: true }) });

    await tx.update(drafts).set({ status: 'confirmed', createdTicketId: ticket.id, updatedAt: now }).where(eq(drafts.id, draft.id));
    const content =
      draft.kind === 'create'
        ? `Pronto, abri o ${ticket.id}. O prazo de resposta é ${formatDue(new Date(ticket.dueAt), now)}.`
        : draft.kind === 'reopen'
          ? `Pronto, reabri o ${ticket.id} com a sua informação.`
          : `Pronto, atualizei o ${ticket.id} com a sua informação.`;
    await tx.insert(messages).values({
      conversationId: draft.conversationId,
      role: 'agent',
      authorName: 'Nexo Assist',
      content,
      parts: [{ type: 'ticket', ticket }],
    });
    await tx.update(conversations).set({ ticketId: ticket.id, lastMessageAt: now, updatedAt: now }).where(eq(conversations.id, draft.conversationId));
    return { ticket, message: content };
  });
}

export async function cancelDraft(employeeId: string, draftId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const draft = await ownedDraft(tx, employeeId, draftId);
    if (draft.status !== 'pending') throw new AppError('DRAFT_NOT_PENDING');
    await tx.update(drafts).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(drafts.id, draft.id));
  });
}
