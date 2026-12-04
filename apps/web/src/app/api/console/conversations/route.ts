import { z } from 'zod';
import { CONSOLE_FILTERS, listConversations } from '@/lib/console';
import { errorResponse } from '@/lib/errors';
import { requireSession } from '@/lib/session';

export async function GET(req: Request) {
  try {
    const session = await requireSession('analyst');
    const filter = z.enum(CONSOLE_FILTERS).catch('all').parse(new URL(req.url).searchParams.get('filter') ?? 'all');
    return Response.json(await listConversations(session, filter));
  } catch (err) {
    return errorResponse(err);
  }
}
