import 'server-only';
import { Agent } from '@mastra/core/agent';
import { env } from '@/env';
import { AppError } from '@/lib/errors';
import type { Session } from '@/lib/session-token';
import { callerOf } from '@/lib/session';
import type { DecisionView, TurnEvent } from './events';
import { INTENTS, type TurnOutput, turnOutput } from './output';
import { buildInstructions } from './prompt';
import { TurnRecorder } from './recorder';
import { MIN_CONFIDENCE } from './rules/handoff';
import { type ToolContext, buildTools, transfer } from './tools';

// Claude Haiku 5.5: US$ 0,10 por milhão de tokens de entrada e US$ 0,50 de saída.
const PRICE_IN = 0.1 / 1_000_000;
const PRICE_OUT = 0.5 / 1_000_000;

export type HistoryMessage = { role: 'user' | 'assistant'; content: string };

export type TurnResult = {
  reply: string;
  parts: TurnRecorder['parts'];
  decision: Omit<DecisionView, 'messageId'>;
  transferred: boolean;
};

export async function runTurn(input: {
  session: Session;
  conversationId: string;
  deviceOs: string | null;
  history: HistoryMessage[];
  now: Date;
  emit: (event: TurnEvent) => void;
  signal?: AbortSignal;
}): Promise<TurnResult> {
  const started = Date.now();
  const recorder = new TurnRecorder(input.emit);
  const ctx: ToolContext = { session: input.session, caller: callerOf(input.session), conversationId: input.conversationId, recorder, now: input.now };

  const agent = new Agent({
    id: 'nexo-assist',
    name: 'Nexo Assist',
    instructions: buildInstructions(input.session, input.now, input.deviceOs),
    model: `anthropic/${env.AGENT_MODEL}`,
    tools: buildTools(ctx),
  });

  let output: TurnOutput;
  let tokensIn = 0;
  let tokensOut = 0;
  try {
    const messages = input.history.map((m) => (m.role === 'user' ? { role: 'user' as const, content: m.content } : { role: 'assistant' as const, content: m.content }));
    const stream = await agent.stream(messages, {
      maxSteps: 6,
      structuredOutput: { schema: turnOutput },
      ...(input.signal && { abortSignal: input.signal }),
    });

    let sent = '';
    for await (const partial of stream.objectStream) {
      const reply = (partial as Partial<TurnOutput>).reply ?? '';
      if (reply.length > sent.length && reply.startsWith(sent)) {
        input.emit({ type: 'text', delta: reply.slice(sent.length) });
        sent = reply;
      }
    }
    output = turnOutput.parse(await stream.object);
    if (output.reply.length > sent.length) input.emit({ type: 'text', delta: output.reply.slice(sent.length) });
    const usage = await stream.usage;
    tokensIn = usage?.inputTokens ?? 0;
    tokensOut = usage?.outputTokens ?? 0;
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('agent', err);
    throw new AppError('AGENT_FAILED');
  }

  let reply = output.reply;
  // Regra do código, não do modelo: sem segurança suficiente, a conversa vai para um analista.
  if (output.confidence < MIN_CONFIDENCE && !recorder.transferred) {
    await transfer(ctx, {
      reason: 'low_confidence',
      summary: `${output.understood} O agent não teve segurança para decidir (${output.confidence}%).`,
      tried: recorder.chips,
      confidence: output.confidence,
    });
    const note = '\n\nComo não tenho segurança sobre o melhor caminho, chamei um analista para falar com você.';
    reply += note;
    input.emit({ type: 'text', delta: note });
  }
  if (output.quickReplies.length && !recorder.transferred) recorder.part({ type: 'quick_replies', options: output.quickReplies });
  if (recorder.transferred) input.emit({ type: 'status', status: 'waiting_analyst' });

  const rules = [...recorder.ruleDecisions, ...output.rules.filter((r) => !recorder.ruleDecisions.some((d) => d.rule === r.rule))];
  return {
    reply,
    parts: recorder.parts,
    transferred: recorder.transferred,
    decision: {
      understood: output.understood,
      intent: INTENTS[output.intent],
      entities: output.entities,
      missing: output.missing,
      action: output.action,
      actionChips: recorder.chips,
      discarded: output.discarded,
      confidence: output.confidence,
      confidenceSource: recorder.ruleDecisions.length ? 'mixed' : 'model',
      rules,
      steps: recorder.steps,
      tokensIn,
      tokensOut,
      costUsd: tokensIn * PRICE_IN + tokensOut * PRICE_OUT,
      latencyMs: Date.now() - started,
      error: null,
    },
  };
}
