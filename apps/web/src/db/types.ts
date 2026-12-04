import type { Ticket } from 'tickets/contracts';

export type TicketSummary = Pick<Ticket, 'id' | 'title' | 'status' | 'priority' | 'category' | 'updatedAt' | 'dueAt' | 'overdue'>;

// Conteúdo estruturado que acompanha uma mensagem do agent e vira componente na tela.
export type MessagePart =
  | { type: 'quick_replies'; options: string[] }
  | { type: 'ticket_select'; tickets: TicketSummary[] }
  | { type: 'ticket'; ticket: Ticket }
  | { type: 'draft'; draftId: string }
  | { type: 'handoff_offer' }
  | { type: 'kb_article'; id: string; title: string };

export type DecisionStep = { tool: string; input: string; output: string; ms: number; ok: boolean };
export type DecisionRule = { text: string; rule: string };
export type Entity = { label: string; value: string };

export type Handoff = {
  summary: string;
  reason: 'requested' | 'critical' | 'low_confidence' | 'overdue' | 'limit';
  confidence: number;
  tried: string[];
  at: string;
};

export type DraftPayload = {
  type: 'INC' | 'REQ';
  category: Ticket['category'];
  priority: Ticket['priority'];
  priorityReason: string;
  title: string;
  description: string;
  affected: Ticket['affected'];
  dueAt: string;
  comment?: string;
};
