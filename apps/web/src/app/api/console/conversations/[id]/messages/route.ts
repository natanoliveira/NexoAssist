import { z } from 'zod';
import { replyAsAnalyst } from '@/lib/console';
import { AppError, errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';
import { conversationId } from '../params';

const body = z.object({ message: z.string().trim().min(1).max(2000) });

export async function POST(req: Request, ctx: RouteContext<'/api/console/conversations/[id]/messages'>) {
  try {
    const session = await requireSession('analyst');
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new AppError('VALIDATION');
    await replyAsAnalyst(session, conversationId((await ctx.params).id), parsed.data.message);
    return new Response(null, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
