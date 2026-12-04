import { sql } from 'drizzle-orm';
import { customType, index, integer, pgSchema, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const tickets = pgSchema('tickets');

const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });

export const roleEnum = tickets.enum('role', ['employee', 'analyst']);
export const ticketTypeEnum = tickets.enum('ticket_type', ['INC', 'REQ']);
export const categoryEnum = tickets.enum('category', ['Acesso', 'Rede e VPN', 'Hardware', 'Software', 'E-mail', 'Outros']);
export const priorityEnum = tickets.enum('priority', ['critical', 'high', 'medium', 'low']);
export const statusEnum = tickets.enum('ticket_status', ['open', 'waiting_analyst', 'in_progress', 'approved', 'resolved', 'closed']);
export const affectedEnum = tickets.enum('affected', ['me', 'team', 'company']);
export const levelEnum = tickets.enum('support_level', ['N1', 'N2']);
export const eventKindEnum = tickets.enum('event_kind', ['created', 'updated', 'comment', 'transferred', 'reopened', 'status']);

export const employees = tickets.table('employees', {
  id: text().primaryKey(),
  email: text().notNull().unique(),
  name: text().notNull(),
  department: text().notNull(),
  role: roleEnum().notNull().default('employee'),
  deviceOs: text(),
});

export const ticketsTable = tickets.table(
  'tickets',
  {
    id: text().primaryKey(),
    type: ticketTypeEnum().notNull(),
    category: categoryEnum().notNull(),
    priority: priorityEnum().notNull(),
    status: statusEnum().notNull().default('open'),
    title: text().notNull(),
    description: text().notNull(),
    affected: affectedEnum().notNull(),
    requesterId: text().notNull().references(() => employees.id),
    supportLevel: levelEnum(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    dueAt: timestamp({ withTimezone: true }).notNull(),
    resolvedAt: timestamp({ withTimezone: true }),
  },
  (t) => [index('tickets_requester_status_idx').on(t.requesterId, t.status)],
);

export const ticketEvents = tickets.table(
  'ticket_events',
  {
    id: serial().primaryKey(),
    ticketId: text().notNull().references(() => ticketsTable.id),
    kind: eventKindEnum().notNull(),
    body: text().notNull(),
    actor: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ticket_events_ticket_idx').on(t.ticketId)],
);

export const kbArticles = tickets.table(
  'kb_articles',
  {
    id: text().primaryKey(),
    title: text().notNull(),
    body: text().notNull(),
    tags: text().notNull().default(''),
    views: integer().notNull().default(0),
    search: tsvector().generatedAlwaysAs(
      sql`setweight(to_tsvector('portuguese', tickets.immutable_unaccent(title || ' ' || tags)), 'A') || setweight(to_tsvector('portuguese', tickets.immutable_unaccent(body)), 'B')`,
    ),
  },
  (t) => [index('kb_articles_search_idx').using('gin', t.search)],
);
