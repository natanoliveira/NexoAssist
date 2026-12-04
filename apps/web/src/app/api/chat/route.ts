import { z } from 'zod';
import type { TurnEvent } from '@/agent/events';
import { runTurn } from '@/agent/run';
import { addUserMessage, currentConversation, recentHistory, saveAgentReply } from '@/lib/conversation';
import { AppError, errorResponse } from '@/lib/errors';
import { clientIp, limitAgentMessage } from '@/lib/rate-limit';
import { requireSession } from '@/lib/session';

export const maxDuration = 60;

const body = z.object({ message: z.string().trim().min(1).max(2000) });

export async function POST(req: Request) {
  try {
    const session = await requireSession('employee');
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AppError('VALIDATION');

    const conversation = await currentConversation(session);
    // Só conta no limite a mensagem que vai acionar o modelo; com o analista não há custo de IA.
    if (conversation.status === 'agent') await limitAgentMessage(session.employeeId, clientIp(req.headers));
    const userMessageCount = await addUserMessage(conversation, parsed.data.message);
    // Com a conversa transferida, o agent fica em silêncio: a mensagem só é guardada para o analista.
    if (conversation.status !== 'agent') return Response.json({ status: conversation.status, userMessageCount }, { status: 202 });

    const history = await recentHistory(conversation.id);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: TurnEvent) => controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`));
        try {
          const now = new Date();
          const result = await runTurn({ session, conversationId: conversation.id, deviceOs: null, history, now, emit: send, signal: req.signal });
          const messageId = await saveAgentReply({ conversationId: conversation.id, content: result.reply, parts: result.parts, decision: result.decision });
          send({ type: 'done', messageId, decision: { ...result.decision, messageId }, userMessageCount });
        } catch (err) {
          const appErr = err instanceof AppError ? err : new AppError('AGENT_FAILED');
          if (!(err instanceof AppError)) console.error('chat', err);
          send({ type: 'error', code: appErr.code, message: appErr.message });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', connection: 'keep-alive' } });
  } catch (err) {
    return errorResponse(err);
  }
}
