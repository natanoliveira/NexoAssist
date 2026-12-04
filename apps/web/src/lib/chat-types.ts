import type { DecisionView } from '@/agent/events';
import type { DraftPayload, MessagePart } from '@/db/types';

export type ConversationStatus = 'agent' | 'waiting_analyst' | 'with_analyst' | 'closed';

export type ChatMessage = {
  id: string;
  role: 'user' | 'agent' | 'analyst' | 'system';
  authorName: string | null;
  content: string;
  parts: MessagePart[];
  createdAt: string;
  decision: DecisionView | null;
};

export type DraftView = {
  id: string;
  kind: 'create' | 'update' | 'reopen';
  status: 'pending' | 'confirmed' | 'cancelled';
  targetTicketId: string | null;
  createdTicketId: string | null;
  payload: DraftPayload;
};

export type ChatData = {
  conversation: {
    id: string;
    status: ConversationStatus;
    userMessageCount: number;
    supportLevel: 'N1' | 'N2' | null;
    analystName: string | null;
  };
  messages: ChatMessage[];
  drafts: DraftView[];
  limit: number;
};
