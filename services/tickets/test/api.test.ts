import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { db, sqlClient } from '../src/db/client.ts';
import { employees, kbArticles, ticketEvents, ticketsTable } from '../src/db/schema.ts';
import { createRepository } from '../src/repository.ts';
import { seedArticles } from '../src/seed/articles.ts';
import { seedEmployees } from '../src/seed/employees.ts';
import { buildSeedTickets } from '../src/seed/tickets.ts';
import { sql } from 'drizzle-orm';

const TOKEN = 'token-de-teste-com-tamanho-suficiente';
const app = createApp({ repo: createRepository(db), token: TOKEN, failureRate: 0 });

const call = (path: string, init: RequestInit & { as?: string; analyst?: boolean } = {}) => {
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bearer ${TOKEN}`);
  headers.set('content-type', 'application/json');
  if (init.as) headers.set('x-employee-id', init.as);
  if (init.analyst) headers.set('x-role', 'analyst');
  return app.request(path, { ...init, headers });
};

beforeAll(async () => {
  const { tickets, events } = buildSeedTickets(new Date());
  await db.transaction(async (tx) => {
    await tx.execute(sql`TRUNCATE tickets.ticket_events, tickets.tickets, tickets.kb_articles, tickets.employees RESTART IDENTITY CASCADE`);
    await tx.insert(employees).values(seedEmployees);
    await tx.insert(kbArticles).values(seedArticles);
    await tx.insert(ticketsTable).values(tickets);
    await tx.insert(ticketEvents).values(events);
  });
});

afterAll(() => sqlClient.end());

describe('autenticação', () => {
  it('recusa chamada sem o token de serviço', async () => {
    const res = await app.request('/tickets', { headers: { 'x-employee-id': 'emp-ana' } });
    expect(res.status).toBe(401);
  });

  it('exige o funcionário da sessão', async () => {
    const res = await call('/tickets');
    expect(res.status).toBe(400);
  });
});

describe('privacidade', () => {
  it('lista só os chamados do próprio funcionário', async () => {
    const res = await call('/tickets?scope=all', { as: 'emp-ana' });
    const body = (await res.json()) as { requesterId: string }[];
    expect(body.length).toBeGreaterThan(0);
    expect(body.every((t) => t.requesterId === 'emp-ana')).toBe(true);
  });

  it('responde 404 para chamado de outro funcionário', async () => {
    const res = await call('/tickets/REQ-10460', { as: 'emp-ana' });
    expect(res.status).toBe(404);
  });

  it('não deixa transferir nem comentar chamado alheio', async () => {
    const res = await call('/tickets/REQ-10460', { as: 'emp-ana', method: 'PATCH', body: JSON.stringify({ comment: 'oi' }) });
    expect(res.status).toBe(404);
  });

  it('libera o histórico de outro funcionário só para analistas', async () => {
    expect((await call('/employees/emp-carla/tickets', { as: 'emp-ana' })).status).toBe(403);
    expect((await call('/employees/emp-carla/tickets', { as: 'ana-rafael', analyst: true })).status).toBe(200);
  });
});

describe('chamados', () => {
  it('marca como vencido o chamado ativo com prazo passado', async () => {
    const res = await call('/tickets/INC-20311', { as: 'emp-ana' });
    const body = (await res.json()) as { overdue: boolean; events: unknown[] };
    expect(body.overdue).toBe(true);
    expect(body.events.length).toBeGreaterThan(0);
  });

  it('lista em "recent" só os resolvidos há até 7 dias', async () => {
    const ana = (await (await call('/tickets?scope=recent', { as: 'emp-ana' })).json()) as { id: string }[];
    const bruno = (await (await call('/tickets?scope=recent', { as: 'emp-bruno' })).json()) as { id: string }[];
    expect(ana.map((t) => t.id)).toEqual(['INC-20150']);
    expect(bruno).toEqual([]);
  });

  it('cria chamado com número sequencial e evento de abertura', async () => {
    const res = await call('/tickets', {
      as: 'emp-diego',
      method: 'POST',
      body: JSON.stringify({
        type: 'INC', category: 'Rede e VPN', priority: 'high', affected: 'me',
        title: 'VPN não conecta', description: 'Erro 809 ao conectar na VPN.', dueAt: new Date().toISOString(),
      }),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { id: string; requesterId: string };
    expect(body.id).toMatch(/^INC-\d{5}$/);
    expect(body.requesterId).toBe('emp-diego');
  });

  it('reabre apenas chamado resolvido', async () => {
    const ok = await call('/tickets/INC-20150', { as: 'emp-ana', method: 'PATCH', body: JSON.stringify({ reopen: true }) });
    expect(((await ok.json()) as { status: string }).status).toBe('open');
    const no = await call('/tickets/INC-20298', { as: 'emp-ana', method: 'PATCH', body: JSON.stringify({ reopen: true }) });
    expect(no.status).toBe(409);
  });

  it('rejeita entrada inválida com 422', async () => {
    const res = await call('/tickets', { as: 'emp-ana', method: 'POST', body: JSON.stringify({ type: 'XYZ' }) });
    expect(res.status).toBe(422);
  });
});

describe('central de ajuda', () => {
  it('encontra o artigo por variação da palavra e sem acento', async () => {
    const res = await call('/kb/search?q=' + encodeURIComponent('meu notebook nao conecta na vpn, erro 809'), { as: 'emp-ana' });
    const body = (await res.json()) as { id: string; relevance: number }[];
    expect(body[0]?.id).toBe('KB-012');
    expect(body[0]?.relevance).toBeGreaterThan(0);
  });
});

describe('instabilidade simulada', () => {
  it('responde 503 quando a falha é sorteada', async () => {
    const flaky = createApp({ repo: createRepository(db), token: TOKEN, failureRate: 0.5, random: () => 0.1 });
    const res = await flaky.request('/tickets', { headers: { authorization: `Bearer ${TOKEN}`, 'x-employee-id': 'emp-ana' } });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: { code: 'UNAVAILABLE', message: 'Sistema de chamados indisponível no momento.' } });
  });
});
