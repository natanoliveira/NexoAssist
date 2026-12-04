import { createApp } from './app.ts';
import { db } from './db/client.ts';
import { env } from './env.ts';
import { createRepository } from './repository.ts';

// A app montada fica separada do servidor HTTP: o server.ts sobe localmente e um ambiente serverless pode usar o export default.
const app = createApp({ repo: createRepository(db), token: env.TICKETS_API_TOKEN, failureRate: env.TICKETS_FAILURE_RATE });

export default app;
