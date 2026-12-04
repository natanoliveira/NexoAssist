import 'server-only';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '@/env';
import * as schema from './schema';

// Reaproveita a conexão entre recargas do servidor de desenvolvimento.
// prepare: false mantém compatibilidade com poolers em modo transação (PgBouncer, Neon), caso o banco saia do local.
const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof postgres> };
const sql = globalForDb.sql ?? postgres(env.DATABASE_URL, { max: 5, prepare: false });
if (process.env.NODE_ENV !== 'production') globalForDb.sql = sql;

export const db = drizzle(sql, { schema, casing: 'snake_case' });
export type Db = typeof db;
