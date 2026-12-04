import { conversationDetail } from '@/lib/console';
import { errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';
import { conversationId } from './params';

export async function GET(_req: Request, ctx: RouteContext<'/api/console/conversations/[id]'>) {
  try {
    const session = await requireSession('analyst');
    return Response.json(await conversationDetail(session, conversationId((await ctx.params).id)));
  } catch (err) {
    return errorResponse(err);
  }
}
