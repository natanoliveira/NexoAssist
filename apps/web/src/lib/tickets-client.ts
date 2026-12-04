import { z } from 'zod';
import {
  type CreateTicketInput,
  type TicketScope,
  type TransferInput,
  type UpdateTicketInput,
  apiError,
  employee,
  kbArticle,
  ticket,
  ticketDetail,
} from 'tickets/contracts';
import { AppError } from './errors';

export type Caller = { employeeId: string; role: 'employee' | 'analyst' };

type Options = {
  baseUrl: string;
  token: string;
  timeoutMs?: number;
  attempts?: number;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

type RequestInit = { caller?: Caller; method?: 'GET' | 'POST' | 'PATCH'; body?: unknown };

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// O sistema de chamados é legado e fica fora do ar por alguns segundos: timeout curto e novas tentativas com backoff.
export function createTicketsClient({ baseUrl, token, timeoutMs = 3000, attempts = 3, fetch: doFetch = fetch, sleep = wait }: Options) {
  async function request<T extends z.ZodType>(schema: T, path: string, init: RequestInit = {}): Promise<z.infer<T>> {
    const headers: Record<string, string> = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
    if (init.caller) {
      headers['x-employee-id'] = init.caller.employeeId;
      if (init.caller.role === 'analyst') headers['x-role'] = 'analyst';
    }

    for (let attempt = 1; attempt <= attempts; attempt++) {
      let res: Response;
      try {
        res = await doFetch(`${baseUrl}${path}`, {
          method: init.method ?? 'GET',
          headers,
          ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
          signal: AbortSignal.timeout(timeoutMs),
          cache: 'no-store',
        });
      } catch {
        if (attempt < attempts) await sleep(250 * 2 ** (attempt - 1));
        continue;
      }

      if (res.status === 503 || res.status >= 500) {
        if (attempt < attempts) await sleep(250 * 2 ** (attempt - 1));
        continue;
      }
      const json: unknown = await res.json();
      if (res.status === 404) throw new AppError('TICKET_NOT_FOUND');
      if (!res.ok) {
        const parsed = apiError.safeParse(json);
        throw new AppError('TICKETS_ERROR', parsed.success ? parsed.data.error.message : undefined);
      }
      return schema.parse(json);
    }
    throw new AppError('TICKETS_UNAVAILABLE');
  }

  return {
    employeeByEmail: (email: string) => request(employee, `/employees/by-email/${encodeURIComponent(email)}`),
    listTickets: (caller: Caller, scope: TicketScope = 'active') => request(z.array(ticket), `/tickets?scope=${scope}`, { caller }),
    getTicket: (caller: Caller, id: string) => request(ticketDetail, `/tickets/${encodeURIComponent(id)}`, { caller }),
    createTicket: (caller: Caller, input: CreateTicketInput) => request(ticket, '/tickets', { caller, method: 'POST', body: input }),
    updateTicket: (caller: Caller, id: string, input: UpdateTicketInput) =>
      request(ticket, `/tickets/${encodeURIComponent(id)}`, { caller, method: 'PATCH', body: input }),
    transfer: (caller: Caller, id: string, input: TransferInput) =>
      request(ticket, `/tickets/${encodeURIComponent(id)}/transfer`, { caller, method: 'POST', body: input }),
    employeeTickets: (analyst: Caller, employeeId: string) =>
      request(z.array(ticket), `/employees/${encodeURIComponent(employeeId)}/tickets`, { caller: analyst }),
    searchKb: (caller: Caller, query: string) => request(z.array(kbArticle), `/kb/search?q=${encodeURIComponent(query)}`, { caller }),
  };
}

export type TicketsClient = ReturnType<typeof createTicketsClient>;
