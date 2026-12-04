import { confirmDraft } from '@/lib/conversation';
import { errorResponse } from '@/lib/errors';
import { callerOf, requireSession } from '@/lib/session';

export async function POST(_req: Request, ctx: RouteContext<'/api/drafts/[id]/confirm'>) {
  try {
    const session = await requireSession('employee');
    const { id } = await ctx.params;
    return Response.json(await confirmDraft(callerOf(session), id, new Date()));
  } catch (err) {
    return errorResponse(err);
  }
}
