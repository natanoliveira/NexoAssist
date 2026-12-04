import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { db } from './db/client.ts';
import { env } from './env.ts';
import { createRepository } from './repository.ts';

const app = createApp({ repo: createRepository(db), token: env.TICKETS_API_TOKEN, failureRate: env.TICKETS_FAILURE_RATE });

serve({ fetch: app.fetch, port: env.TICKETS_PORT }, ({ port }) => {
  console.log(`serviço de chamados em http://localhost:${port}`);
});
