'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { clearSession, createSession } from '@/lib/session';
import { clientIp, limitLogin } from '@/lib/rate-limit';
import { homeFor } from '@/lib/session-token';
import { tickets } from '@/lib/tickets';

export type LoginState = {
  email?: string;
  errors?: { email?: string; password?: string; form?: string };
};

const input = z.object({
  email: z.email('Digite um e-mail válido.').trim().toLowerCase(),
  password: z.string().min(1, 'Digite sua senha.'),
  remember: z.coerce.boolean(),
});

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const raw = { email: form.get('email') ?? '', password: form.get('password') ?? '', remember: form.get('remember') ?? '' };
  const parsed = input.safeParse(raw);
  const email = String(raw.email);

  if (!parsed.success) {
    const fields = z.flattenError(parsed.error).fieldErrors;
    return { email, errors: { ...(fields.email && { email: fields.email[0] }), ...(fields.password && { password: fields.password[0] }) } };
  }
  if (!parsed.data.email.endsWith('@nexo.com.br')) {
    return { email, errors: { email: 'Use seu e-mail corporativo (@nexo.com.br).' } };
  }

  let destination: string;
  try {
    await limitLogin(clientIp(await headers()));
    // Ambiente de demonstração: qualquer senha é aceita para os funcionários dos dados de exemplo.
    const employee = await tickets.employeeByEmail(parsed.data.email);
    await createSession(
      { employeeId: employee.id, name: employee.name, email: employee.email, department: employee.department, role: employee.role },
      parsed.data.remember,
    );
    destination = homeFor(employee.role);
  } catch (err) {
    if (err instanceof AppError && err.code === 'TICKET_NOT_FOUND') {
      return { email, errors: { email: 'Não encontramos esse e-mail. Confira ou ligue no ramal 4000.' } };
    }
    const message = err instanceof AppError ? err.message : 'Não foi possível entrar agora. Tente de novo.';
    return { email, errors: { form: message } };
  }
  redirect(destination);
}

export async function logout(): Promise<void> {
  await clearSession();
  redirect('/login');
}
