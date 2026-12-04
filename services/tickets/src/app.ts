import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { HTTPException } from 'hono/http-exception';
import { z } from 'zod';
import { createTicketInput, ticketScope, transferInput, updateTicketInput } from './contracts.ts';
import { AppError } from './errors.ts';
import { type Caller, serviceAuth } from './middleware/auth.ts';
import { chaos } from './middleware/chaos.ts';
import type { Repository } from './repository.ts';

type Options = { repo: Repository; token: string; failureRate: number; random?: () => number };

function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError('VALIDATION', z.prettifyError(result.error));
  return result.data;
}

export function createApp({ repo, token, failureRate, random }: Options) {
  const app = new Hono<{ Variables: { caller: Caller } }>();

  app.use('*', secureHeaders());
  app.use('*', bodyLimit({ maxSize: 32 * 1024, onError: () => { throw new AppError('VALIDATION', 'Corpo da requisição grande demais.'); } }));
  app.get('/health', (c) => c.json({ ok: true }));

  app.use('*', serviceAuth(token));
  app.use('*', chaos(failureRate, random));

  app.get('/employees/by-email/:email', async (c) => c.json(await repo.employeeByEmail(c.req.param('email'))));

  app.get('/employees/:id/tickets', async (c) => {
    if (!c.get('caller').isAnalyst) throw new AppError('FORBIDDEN');
    return c.json(await repo.list(c.req.param('id'), 'all'));
  });

  app.get('/tickets', async (c) => {
    const scope = parse(ticketScope, c.req.query('scope') ?? 'active');
    return c.json(await repo.list(c.get('caller').employeeId, scope));
  });

  app.get('/tickets/:id', async (c) => c.json(await repo.get(c.get('caller'), c.req.param('id'))));

  app.post('/tickets', async (c) => {
    const input = parse(createTicketInput, await c.req.json());
    return c.json(await repo.create(c.get('caller'), input), 201);
  });

  app.patch('/tickets/:id', async (c) => {
    const input = parse(updateTicketInput, await c.req.json());
    return c.json(await repo.update(c.get('caller'), c.req.param('id'), input));
  });

  app.post('/tickets/:id/transfer', async (c) => {
    const input = parse(transferInput, await c.req.json());
    return c.json(await repo.transfer(c.get('caller'), c.req.param('id'), input));
  });

  app.get('/kb/search', async (c) => {
    const q = parse(z.string().trim().min(2).max(500), c.req.query('q'));
    return c.json(await repo.searchKb(q));
  });

  app.onError((err, c) => {
    if (err instanceof AppError) return c.json({ error: { code: err.code, message: err.message } }, err.status);
    if (err instanceof HTTPException) return c.json({ error: { code: 'HTTP', message: err.message } }, err.status);
    if (err instanceof SyntaxError) return c.json({ error: { code: 'VALIDATION', message: 'JSON inválido.' } }, 422);
    console.error(err);
    return c.json({ error: { code: 'INTERNAL', message: 'Erro inesperado no sistema de chamados.' } }, 500);
  });

  return app;
}
