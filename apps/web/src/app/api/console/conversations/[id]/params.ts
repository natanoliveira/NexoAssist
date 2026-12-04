import { z } from 'zod';
import { AppError } from '@/lib/errors';

export function conversationId(value: string): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new AppError('CONVERSATION_NOT_FOUND');
  return parsed.data;
}
