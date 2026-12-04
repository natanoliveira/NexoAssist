import { currentConversation, loadConversation } from '@/lib/conversation';
import { errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await requireSession('employee');
    return Response.json(await loadConversation(await currentConversation(session)));
  } catch (err) {
    return errorResponse(err);
  }
}
