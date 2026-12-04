import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { usage } from '@/db/schema';
import { env } from '@/env';
import { AppError } from './errors';

type Bucket = { key: string; limit: number; message: string };

// Contadores no Postgres: funcionam com várias instâncias serverless sem um Redis à parte.
// Limitação conhecida: as chaves levam o dia ou a hora e nunca são apagadas; um job de limpeza resolve se a tabela crescer.
async function consume(buckets: Bucket[]): Promise<void> {
  for (const bucket of buckets) {
    const [row] = await db
      .insert(usage)
      .values({ key: bucket.key, count: 1 })
      .onConflictDoUpdate({ target: usage.key, set: { count: sql`${usage.count} + 1` } })
      .returning({ count: usage.count });
    if ((row?.count ?? 0) > bucket.limit) throw new AppError('RATE_LIMITED', bucket.message);
  }
}

const day = (now: Date) => now.toISOString().slice(0, 10);
const hour = (now: Date) => now.toISOString().slice(0, 13);

export function clientIp(headers: Headers): string {
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || 'local';
}

const LOGIN_PER_IP_HOUR = 20;

export function limitLogin(ip: string, now = new Date()) {
  return consume([{ key: `login:ip:${ip}:${hour(now)}`, limit: LOGIN_PER_IP_HOUR, message: 'Muitas tentativas de login. Aguarde alguns minutos e tente de novo.' }]);
}

// Cada mensagem para o agent custa uma chamada ao modelo: limite por pessoa, por IP e um teto geral do dia.
export function limitAgentMessage(employeeId: string, ip: string, now = new Date()) {
  const d = day(now);
  return consume([
    {
      key: `msg:user:${employeeId}:${d}`,
      limit: env.RATE_LIMIT_PER_USER_DAY,
      message: 'Você chegou ao limite de mensagens de hoje. Se for urgente, ligue no ramal 4000.',
    },
    { key: `msg:ip:${ip}:${d}`, limit: env.RATE_LIMIT_PER_USER_DAY * 3, message: 'Muitas mensagens desta rede hoje. Tente de novo amanhã ou ligue no ramal 4000.' },
    { key: `msg:global:${d}`, limit: env.RATE_LIMIT_GLOBAL_DAY, message: 'O assistente atingiu o limite de uso de hoje. Ligue no ramal 4000 para falar com o service desk.' },
  ]);
}
