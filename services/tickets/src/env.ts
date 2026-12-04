import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.url(),
  TICKETS_PORT: z.coerce.number().int().default(4000),
  TICKETS_API_TOKEN: z.string().min(16),
  TICKETS_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0),
});

export const env = schema.parse(process.env);
