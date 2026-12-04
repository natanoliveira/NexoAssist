import { cancelDraft } from '@/lib/conversation';
import { errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';

export async function POST(_req: Request, ctx: RouteContext<'/api/drafts/[id]/cancel'>) {
  try {
    const session = await requireSession('employee');
    const { id } = await ctx.params;
    await cancelDraft(session.employeeId, id);
    return new Response(null, { status: 204 });
  } catch (err) {
    return errorResponse(err);
  }
}
