import { and, asc, desc, eq, gte, inArray, notInArray, sql } from 'drizzle-orm';
import type { CreateTicketInput, KbArticle, Ticket, TicketDetail, TicketScope, TransferInput, UpdateTicketInput } from './contracts.ts';
import type { Db } from './db/client.ts';
import { employees, kbArticles, ticketEvents, ticketsTable } from './db/schema.ts';
import { AppError } from './errors.ts';
import type { Caller } from './middleware/auth.ts';

const CLOSED = ['resolved', 'closed'] as const;
const REOPEN_WINDOW_MS = 7 * 24 * 3_600_000;

type Row = typeof ticketsTable.$inferSelect;

export function toTicket(row: Row, now = new Date()): Ticket {
  const active = !(CLOSED as readonly string[]).includes(row.status);
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    dueAt: row.dueAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    overdue: active && row.dueAt < now,
  };
}

export function createRepository(db: Db) {
  async function findOwned(caller: Caller, id: string): Promise<Row> {
    const [row] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
    // Chamado de outra pessoa responde como inexistente, para não revelar que ele existe.
    if (!row || (row.requesterId !== caller.employeeId && !caller.isAnalyst)) throw new AppError('NOT_FOUND');
    return row;
  }

  return {
    async employeeByEmail(email: string) {
      const [row] = await db.select().from(employees).where(eq(employees.email, email.toLowerCase()));
      if (!row) throw new AppError('NOT_FOUND');
      return row;
    },

    async list(requesterId: string, scope: TicketScope): Promise<Ticket[]> {
      const filters = [eq(ticketsTable.requesterId, requesterId)];
      if (scope === 'active') filters.push(notInArray(ticketsTable.status, [...CLOSED]));
      if (scope === 'recent') {
        filters.push(inArray(ticketsTable.status, [...CLOSED]));
        filters.push(gte(ticketsTable.resolvedAt, new Date(Date.now() - REOPEN_WINDOW_MS)));
      }
      const rows = await db.select().from(ticketsTable).where(and(...filters)).orderBy(desc(ticketsTable.updatedAt));
      return rows.map((r) => toTicket(r));
    },

    async get(caller: Caller, id: string): Promise<TicketDetail> {
      const row = await findOwned(caller, id);
      const events = await db.select().from(ticketEvents).where(eq(ticketEvents.ticketId, id)).orderBy(asc(ticketEvents.createdAt));
      return {
        ...toTicket(row),
        events: events.map((e) => ({ kind: e.kind, body: e.body, actor: e.actor, createdAt: e.createdAt.toISOString() })),
      };
    },

    async create(caller: Caller, input: CreateTicketInput): Promise<Ticket> {
      return db.transaction(async (tx) => {
        const seq = input.type === 'INC' ? 'tickets.inc_number_seq' : 'tickets.req_number_seq';
        const [next] = await tx.execute<{ n: string }>(sql`SELECT nextval(${seq}::regclass) AS n`);
        const id = `${input.type}-${next?.n}`;
        const [row] = await tx
          .insert(ticketsTable)
          .values({ ...input, id, requesterId: caller.employeeId, dueAt: new Date(input.dueAt) })
          .returning();
        await tx.insert(ticketEvents).values({ ticketId: id, kind: 'created', body: 'Chamado aberto pelo Nexo Assist.', actor: caller.employeeId });
        if (!row) throw new AppError('NOT_FOUND');
        return toTicket(row);
      });
    },

    async update(caller: Caller, id: string, input: UpdateTicketInput): Promise<Ticket> {
      const current = await findOwned(caller, id);
      if (input.status && !caller.isAnalyst) throw new AppError('FORBIDDEN');
      if (input.reopen && !(CLOSED as readonly string[]).includes(current.status)) throw new AppError('NOT_REOPENABLE');

      return db.transaction(async (tx) => {
        const [row] = await tx
          .update(ticketsTable)
          .set({
            ...(input.priority && { priority: input.priority }),
            ...(input.dueAt && { dueAt: new Date(input.dueAt) }),
            ...(input.status && { status: input.status }),
            ...(input.reopen && { status: 'open' as const, resolvedAt: null }),
            updatedAt: new Date(),
          })
          .where(eq(ticketsTable.id, id))
          .returning();
        const events: (typeof ticketEvents.$inferInsert)[] = [];
        if (input.reopen) events.push({ ticketId: id, kind: 'reopened', body: 'Chamado reaberto.', actor: caller.employeeId });
        if (input.comment) events.push({ ticketId: id, kind: 'comment', body: input.comment, actor: caller.employeeId });
        if (input.priority || input.dueAt) events.push({ ticketId: id, kind: 'updated', body: 'Prioridade ou prazo atualizados.', actor: caller.employeeId });
        if (input.status) events.push({ ticketId: id, kind: 'status', body: `Status alterado para ${input.status}.`, actor: caller.employeeId });
        if (events.length) await tx.insert(ticketEvents).values(events);
        if (!row) throw new AppError('NOT_FOUND');
        return toTicket(row);
      });
    },

    async transfer(caller: Caller, id: string, input: TransferInput): Promise<Ticket> {
      await findOwned(caller, id);
      return db.transaction(async (tx) => {
        const [row] = await tx
          .update(ticketsTable)
          .set({ status: 'waiting_analyst', supportLevel: input.level, updatedAt: new Date() })
          .where(eq(ticketsTable.id, id))
          .returning();
        await tx.insert(ticketEvents).values({ ticketId: id, kind: 'transferred', body: input.summary, actor: caller.employeeId });
        if (!row) throw new AppError('NOT_FOUND');
        return toTicket(row);
      });
    },

    async searchKb(query: string, limit = 3): Promise<KbArticle[]> {
      // plainto_tsquery junta os termos com AND; trocar por OR deixa frases naturais encontrarem artigos parciais.
      const tsq = sql`to_tsquery('portuguese', replace(plainto_tsquery('portuguese', tickets.immutable_unaccent(${query}))::text, '&', '|'))`;
      const rank = sql<number>`ts_rank_cd(${kbArticles.search}, ${tsq}, 32)`;
      const rows = await db
        .select({ id: kbArticles.id, title: kbArticles.title, body: kbArticles.body, relevance: rank })
        .from(kbArticles)
        .where(sql`${kbArticles.search} @@ ${tsq}`)
        .orderBy(desc(rank))
        .limit(limit);
      return rows.map((r) => ({ ...r, relevance: Math.round(Number(r.relevance) * 100) / 100 }));
    },
  };
}

export type Repository = ReturnType<typeof createRepository>;
