import { describe, expect, it, vi } from 'vitest';
import { AppError } from './errors';
import { createTicketsClient } from './tickets-client';

const caller = { employeeId: 'emp-ana', role: 'employee' } as const;
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const article = { id: 'KB-012', title: 'VPN com erro 809', body: '...', relevance: 0.9 };

function setup(...responses: (Response | Error)[]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const r of responses) {
    if (r instanceof Error) fetch.mockRejectedValueOnce(r);
    else fetch.mockResolvedValueOnce(r);
  }
  const sleep = vi.fn(async () => {});
  return { fetch, sleep, client: createTicketsClient({ baseUrl: 'http://t', token: 'tok', fetch, sleep }) };
}

describe('cliente do serviço de chamados', () => {
  it('envia o token e o funcionário da sessão', async () => {
    const { fetch, client } = setup(json(200, [article]));
    await client.searchKb(caller, 'vpn');
    const headers = fetch.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.authorization).toBe('Bearer tok');
    expect(headers['x-employee-id']).toBe('emp-ana');
    expect(headers['x-role']).toBeUndefined();
  });

  it('tenta de novo quando o sistema responde 503 e depois funciona', async () => {
    const { fetch, sleep, client } = setup(json(503, {}), json(200, [article]));
    await expect(client.searchKb(caller, 'vpn')).resolves.toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(250);
  });

  it('desiste após 3 tentativas com TICKETS_UNAVAILABLE', async () => {
    const { fetch, sleep, client } = setup(new Error('timeout'), json(503, {}), json(503, {}));
    await expect(client.searchKb(caller, 'vpn')).rejects.toMatchObject({ code: 'TICKETS_UNAVAILABLE' });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls).toEqual([[250], [500]]);
  });

  it('não repete quando o chamado não existe', async () => {
    const { fetch, client } = setup(json(404, { error: { code: 'NOT_FOUND', message: 'x' } }));
    await expect(client.getTicket(caller, 'INC-1')).rejects.toBeInstanceOf(AppError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('rejeita resposta fora do contrato', async () => {
    const { client } = setup(json(200, [{ id: 1 }]));
    await expect(client.searchKb(caller, 'vpn')).rejects.toThrow();
  });
});
