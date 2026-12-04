import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { conversations, drafts, messages } from '@/db/schema';
import type { DraftPayload, Handoff } from '@/db/types';
import { AppError } from './errors';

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
