import 'server-only';
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.url(),
  TICKETS_URL: z.url(),
  TICKETS_API_TOKEN: z.string().min(16),
  SESSION_SECRET: z.string().min(32),
  AI_API_KEY: z.string().default(''),
  AI_MODEL: z.string().regex(/^[a-z0-9-]+\/.+/, 'use provedor/modelo').default('anthropic/claude-haiku-5-5'),
  AI_PRICE_INPUT: z.coerce.number().nonnegative().default(0.1),
  AI_PRICE_OUTPUT: z.coerce.number().nonnegative().default(0.5),
  RATE_LIMIT_PER_USER_DAY: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_GLOBAL_DAY: z.coerce.number().int().positive().default(1000),
});

export const env = schema.parse(process.env);
