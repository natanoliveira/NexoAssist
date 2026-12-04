import { z } from 'zod';

export const ticketType = z.enum(['INC', 'REQ']);
export const category = z.enum(['Acesso', 'Rede e VPN', 'Hardware', 'Software', 'E-mail', 'Outros']);
export const priority = z.enum(['critical', 'high', 'medium', 'low']);
export const ticketStatus = z.enum(['open', 'waiting_analyst', 'in_progress', 'approved', 'resolved', 'closed']);
export const affected = z.enum(['me', 'team', 'company']);
export const supportLevel = z.enum(['N1', 'N2']);

export const employee = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  department: z.string(),
  role: z.enum(['employee', 'analyst']),
  deviceOs: z.string().nullable(),
});

export const ticketEvent = z.object({
  kind: z.enum(['created', 'updated', 'comment', 'transferred', 'reopened', 'status']),
  body: z.string(),
  actor: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const ticket = z.object({
  id: z.string(),
  type: ticketType,
  category,
  priority,
  status: ticketStatus,
  title: z.string(),
  description: z.string(),
  affected,
  requesterId: z.string(),
  supportLevel: supportLevel.nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  dueAt: z.iso.datetime({ offset: true }),
  resolvedAt: z.iso.datetime({ offset: true }).nullable(),
  overdue: z.boolean(),
});

export const ticketDetail = ticket.extend({ events: z.array(ticketEvent) });

export const ticketScope = z.enum(['active', 'recent', 'all']);

export const createTicketInput = z.object({
  type: ticketType,
  category,
  priority,
  title: z.string().trim().min(5).max(120),
  description: z.string().trim().min(10).max(2000),
  affected,
  dueAt: z.iso.datetime({ offset: true }),
});

export const updateTicketInput = z
  .object({
    comment: z.string().trim().min(1).max(2000).optional(),
    priority: priority.optional(),
    dueAt: z.iso.datetime({ offset: true }).optional(),
    reopen: z.boolean().optional(),
    status: ticketStatus.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Nada para atualizar.' });

export const transferInput = z.object({
  level: supportLevel,
  summary: z.string().trim().min(10).max(2000),
});

export const kbArticle = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  relevance: z.number().min(0).max(1),
});

export const apiError = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

export type Employee = z.infer<typeof employee>;
export type Ticket = z.infer<typeof ticket>;
export type TicketDetail = z.infer<typeof ticketDetail>;
export type TicketScope = z.infer<typeof ticketScope>;
export type CreateTicketInput = z.infer<typeof createTicketInput>;
export type UpdateTicketInput = z.infer<typeof updateTicketInput>;
export type TransferInput = z.infer<typeof transferInput>;
export type KbArticle = z.infer<typeof kbArticle>;
export type Priority = z.infer<typeof priority>;
export type Category = z.infer<typeof category>;
export type TicketStatus = z.infer<typeof ticketStatus>;
export type SupportLevel = z.infer<typeof supportLevel>;
