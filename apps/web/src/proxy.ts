import { type NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, homeFor, verifySession } from '@/lib/session-token';

const AREAS = [
  { prefix: '/console', role: 'analyst' },
  { prefix: '/api/console', role: 'analyst' },
  { prefix: '/chat', role: 'employee' },
  { prefix: '/perfil', role: 'employee' },
  { prefix: '/api/chat', role: 'employee' },
  { prefix: '/api/conversation', role: 'employee' },
  { prefix: '/api/drafts', role: 'employee' },
] as const;

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value, process.env.SESSION_SECRET ?? '');
  const isApi = pathname.startsWith('/api/');

  if (pathname === '/login' || pathname === '/') {
    return session ? NextResponse.redirect(new URL(homeFor(session.role), req.url)) : pathname === '/' ? NextResponse.redirect(new URL('/login', req.url)) : NextResponse.next();
  }

  const area = AREAS.find((a) => pathname.startsWith(a.prefix));
  if (!area) return NextResponse.next();

  if (!session) {
    if (isApi) return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Sua sessão expirou. Entre de novo para continuar.' } }, { status: 401 });
    return NextResponse.redirect(new URL('/login', req.url));
  }
  if (session.role !== area.role) {
    if (isApi) return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'Você não tem acesso a esta área.' } }, { status: 403 });
    return NextResponse.redirect(new URL(homeFor(session.role), req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)'] };
