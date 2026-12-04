import { closeConversation } from '@/lib/console';
import { errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';
import { conversationId } from '../params';

export async function POST(_req: Request, ctx: RouteContext<'/api/console/conversations/[id]/close'>) {
  try {
    const session = await requireSession('analyst');
    await closeConversation(session, conversationId((await ctx.params).id));
    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
