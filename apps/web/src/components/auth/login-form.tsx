'use client';

import { CircleAlertIcon } from 'lucide-react';
import { useActionState, useRef } from 'react';
import { type LoginState, login } from '@/app/(auth)/login/actions';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const DEMO_ACCOUNTS = [
  { email: 'ana.souza@nexo.com.br', label: 'Funcionária' },
  { email: 'rafael.lima@nexo.com.br', label: 'Analista' },
];

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const fill = (email: string) => {
    if (emailRef.current) emailRef.current.value = email;
    if (passwordRef.current) passwordRef.current.value = 'demonstracao';
    passwordRef.current?.form?.requestSubmit();
  };

  return (
    <form action={action} noValidate className="flex flex-col gap-7">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">Entrar</h1>
        <p className="text-muted-foreground">Use seu e-mail corporativo e a senha da rede Nexo.</p>
      </div>

      <FieldGroup>
        <Field data-invalid={Boolean(state.errors?.email)}>
          <FieldLabel htmlFor="email">E-mail corporativo</FieldLabel>
          <Input
            ref={emailRef}
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="nome.sobrenome@nexo.com.br"
            defaultValue={state.email}
            aria-invalid={Boolean(state.errors?.email)}
            className="h-11"
            required
          />
          <FieldError>{state.errors?.email}</FieldError>
        </Field>

        <Field data-invalid={Boolean(state.errors?.password)}>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="password">Senha</FieldLabel>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="button" variant="link" size="sm" className="h-auto p-0">
                  Esqueci minha senha
                </Button>
              </TooltipTrigger>
              <TooltipContent>A redefinição é feita pelo ramal 4000.</TooltipContent>
            </Tooltip>
          </div>
          <Input
            ref={passwordRef}
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={Boolean(state.errors?.password)}
            className="h-11"
            required
          />
          <FieldError>{state.errors?.password}</FieldError>
        </Field>

        <Field orientation="horizontal">
          <Checkbox id="remember" name="remember" defaultChecked />
          <FieldLabel htmlFor="remember" className="font-normal">
            Manter conectado neste computador
          </FieldLabel>
        </Field>

        {state.errors?.form && (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{state.errors.form}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" size="lg" className="h-11" disabled={pending}>
          {pending && <Spinner data-icon="inline-start" />}
          {pending ? 'Entrando…' : 'Entrar'}
        </Button>

        <Field className="rounded-lg bg-desk p-3">
          <FieldDescription>Ambiente de demonstração: qualquer senha funciona. Entre como</FieldDescription>
          <div className="flex flex-wrap gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button key={account.email} type="button" variant="outline" size="sm" disabled={pending} onClick={() => fill(account.email)}>
                {account.label}
                <span className="font-mono text-muted-foreground">{account.email.split('@')[0]}</span>
              </Button>
            ))}
          </div>
        </Field>
      </FieldGroup>
    </form>
  );
}
