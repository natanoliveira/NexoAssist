import 'server-only';
import { cookies } from 'next/headers';
import { env } from '@/env';
import { AppError } from './errors';
import type { Caller } from './tickets-client';
import { SESSION_COOKIE, type Session, signSession, verifySession } from './session-token';

const SHORT = 12 * 3600;
const LONG = 30 * 24 * 3600;

export async function createSession(session: Session, remember: boolean): Promise<void> {
  const maxAge = remember ? LONG : SHORT;
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(session, env.SESSION_SECRET, maxAge), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    // Sem "manter conectado", o cookie some ao fechar o navegador.
    ...(remember && { maxAge }),
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSession(): Promise<Session | null> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value, env.SESSION_SECRET);
}

export async function requireSession(role?: Session['role']): Promise<Session> {
  const session = await getSession();
  if (!session) throw new AppError('UNAUTHORIZED');
  if (role && session.role !== role) throw new AppError('FORBIDDEN');
  return session;
}

export const callerOf = (session: Session): Caller => ({ employeeId: session.employeeId, role: session.role });
