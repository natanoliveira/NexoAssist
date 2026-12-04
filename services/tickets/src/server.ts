import { serve } from '@hono/node-server';
import { app } from './app.ts';
import { env } from './env.ts';

serve({ fetch: app.fetch, port: env.TICKETS_PORT }, ({ port }) => {
  console.log(`serviço de chamados em http://localhost:${port}`);
});
