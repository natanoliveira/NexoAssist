import { createMiddleware } from 'hono/factory';
import { AppError } from '../errors.ts';

export type Caller = { employeeId: string; isAnalyst: boolean };

// O único cliente é o app web, que conhece o token e informa quem está na sessão.
// A busca por e-mail acontece no login, antes de existir sessão, por isso dispensa X-Employee-Id.
export const serviceAuth = (token: string) =>
  createMiddleware<{ Variables: { caller: Caller } }>(async (c, next) => {
    if (c.req.header('authorization') !== `Bearer ${token}`) throw new AppError('UNAUTHORIZED');
    const employeeId = c.req.header('x-employee-id');
    if (!employeeId && !c.req.path.startsWith('/employees/by-email/')) throw new AppError('EMPLOYEE_REQUIRED');
    c.set('caller', { employeeId: employeeId ?? '', isAnalyst: c.req.header('x-role') === 'analyst' });
    await next();
  });
