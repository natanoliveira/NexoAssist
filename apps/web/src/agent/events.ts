import type { MessagePart } from '@/db/types';

export type DecisionView = {
  messageId: string;
  understood: string;
  intent: string;
  entities: { label: string; value: string }[];
  missing: string[];
  action: string;
  actionChips: string[];
  discarded: string[];
  confidence: number;
  confidenceSource: 'model' | 'rule' | 'mixed';
  rules: { text: string; rule: string }[];
  steps: { tool: string; input: string; output: string; ms: number; ok: boolean }[];
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  latencyMs: number;
  error: string | null;
};

// Eventos enviados ao navegador durante um turno do agent (SSE).
export type TurnEvent =
  | { type: 'action'; label: string; state: 'running' | 'done' | 'failed' }
  | { type: 'text'; delta: string }
  | { type: 'part'; part: MessagePart }
  | { type: 'status'; status: 'agent' | 'waiting_analyst' | 'with_analyst' | 'closed' }
  | { type: 'done'; messageId: string; decision: DecisionView; userMessageCount: number }
  | { type: 'error'; code: string; message: string };
