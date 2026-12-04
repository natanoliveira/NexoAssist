import { currentConversation, loadConversation, requestAnalyst } from '@/lib/conversation';
import { errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';

export async function POST() {
  try {
    const session = await requireSession('employee');
    await requestAnalyst(session, new Date());
    return Response.json(await loadConversation(await currentConversation(session)));
  } catch (err) {
    return errorResponse(err);
  }
}
