import { loadConversation, startNewConversation } from '@/lib/conversation';
import { errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';

export async function POST() {
  try {
    const session = await requireSession('employee');
    return Response.json(await loadConversation(await startNewConversation(session)));
  } catch (err) {
    return errorResponse(err);
  }
}
