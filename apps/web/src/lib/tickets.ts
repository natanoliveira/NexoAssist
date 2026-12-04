import 'server-only';
import { env } from '@/env';
import { createTicketsClient } from './tickets-client';

export const tickets = createTicketsClient({ baseUrl: env.TICKETS_URL, token: env.TICKETS_API_TOKEN });
