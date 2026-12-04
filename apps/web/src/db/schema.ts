import { doublePrecision, index, integer, jsonb, pgSchema, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { DecisionRule, DecisionStep, DraftPayload, Entity, Handoff, MessagePart } from './types';

export const assist = pgSchema('assist');

export const conversationStatus = assist.enum('conversation_status', ['agent', 'waiting_analyst', 'with_analyst', 'closed']);
export const messageRole = assist.enum('message_role', ['user', 'agent', 'analyst', 'system']);
export const confidenceSource = assist.enum('confidence_source', ['model', 'rule', 'mixed']);
export const draftKind = assist.enum('draft_kind', ['create', 'update', 'reopen']);
export const draftStatus = assist.enum('draft_status', ['pending', 'confirmed', 'cancelled']);
export const supportLevel = assist.enum('support_level', ['N1', 'N2']);

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
};

export const conversations = assist.table(
  'conversations',
  {
    id: uuid().primaryKey().defaultRandom(),
    employeeId: text().notNull(),
    employeeName: text().notNull(),
    employeeDepartment: text().notNull(),
    status: conversationStatus().notNull().default('agent'),
    analystId: text(),
    analystName: text(),
    supportLevel: supportLevel(),
    ticketId: text(),
    handoff: jsonb().$type<Handoff>(),
    lowConfidence: integer(),
    userMessageCount: integer().notNull().default(0),
    version: integer().notNull().default(0),
    lastMessageAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ...timestamps,
  },
  (t) => [index('conversations_employee_status_idx').on(t.employeeId, t.status), index('conversations_status_last_idx').on(t.status, t.lastMessageAt)],
);

export const messages = assist.table(
  'messages',
  {
    id: uuid().primaryKey().defaultRandom(),
    conversationId: uuid()
      .notNull()
      .references(() => conversations.id),
    role: messageRole().notNull(),
    authorName: text(),
    content: text().notNull(),
    parts: jsonb().$type<MessagePart[]>().notNull().default([]),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('messages_conversation_idx').on(t.conversationId, t.createdAt)],
);

export const decisions = assist.table('decisions', {
  id: uuid().primaryKey().defaultRandom(),
  messageId: uuid()
    .notNull()
    .unique()
    .references(() => messages.id),
  understood: text().notNull(),
  intent: text().notNull(),
  entities: jsonb().$type<Entity[]>().notNull().default([]),
  missing: jsonb().$type<string[]>().notNull().default([]),
  action: text().notNull(),
  actionChips: jsonb().$type<string[]>().notNull().default([]),
  discarded: jsonb().$type<string[]>().notNull().default([]),
  confidence: integer().notNull(),
  confidenceSource: confidenceSource().notNull(),
  rules: jsonb().$type<DecisionRule[]>().notNull().default([]),
  steps: jsonb().$type<DecisionStep[]>().notNull().default([]),
  tokensIn: integer().notNull().default(0),
  tokensOut: integer().notNull().default(0),
  costUsd: doublePrecision().notNull().default(0),
  latencyMs: integer().notNull().default(0),
  error: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const drafts = assist.table('drafts', {
  id: text().primaryKey(),
  conversationId: uuid()
    .notNull()
    .references(() => conversations.id),
  kind: draftKind().notNull(),
  targetTicketId: text(),
  createdTicketId: text(),
  payload: jsonb().$type<DraftPayload>().notNull(),
  status: draftStatus().notNull().default('pending'),
  ...timestamps,
});

export const usage = assist.table('usage', {
  key: text().primaryKey(),
  count: integer().notNull().default(0),
});
