import { SignJWT, jwtVerify } from 'jose';
import { z } from 'zod';

export const SESSION_COOKIE = 'nexo_session';

export const sessionSchema = z.object({
  employeeId: z.string(),
  name: z.string(),
  email: z.string(),
  department: z.string(),
  role: z.enum(['employee', 'analyst']),
});

export type Session = z.infer<typeof sessionSchema>;

const encode = (secret: string) => new TextEncoder().encode(secret);

export async function signSession(session: Session, secret: string, maxAgeSeconds: number): Promise<string> {
  return new SignJWT(session).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(`${maxAgeSeconds}s`).sign(encode(secret));
}

export async function verifySession(token: string | undefined, secret: string): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, encode(secret), { algorithms: ['HS256'] });
    const parsed = sessionSchema.safeParse(payload);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const homeFor = (role: Session['role']) => (role === 'analyst' ? '/console' : '/chat');
