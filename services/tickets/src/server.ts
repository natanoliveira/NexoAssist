import { serve } from '@hono/node-server';
import { env } from './env.ts';
import app from './index.ts';

serve({ fetch: app.fetch, port: env.TICKETS_PORT }, ({ port }) => {
  console.log(`serviço de chamados em http://localhost:${port}`);
});
