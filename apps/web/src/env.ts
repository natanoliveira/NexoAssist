import 'server-only';
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.url(),
  TICKETS_URL: z.url(),
  TICKETS_API_TOKEN: z.string().min(16),
  SESSION_SECRET: z.string().min(32),
  ANTHROPIC_API_KEY: z.string().default(''),
  AGENT_MODEL: z.string().default('claude-haiku-5-5'),
  RATE_LIMIT_PER_USER_DAY: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_GLOBAL_DAY: z.coerce.number().int().positive().default(1000),
});

export const env = schema.parse(process.env);
