import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';
import { Showcase } from '@/components/auth/showcase';
import { Signature } from '@/components/brand/signature';

export const metadata: Metadata = { title: 'Entrar · Nexo Assist' };

export default function LoginPage() {
  return (
    <main className="flex min-h-svh">
      <Showcase />
      <section className="flex flex-1 flex-col bg-card px-6 py-8 sm:px-16">
        <p className="text-right text-sm text-muted-foreground">
          Problema para entrar? <span className="font-medium text-foreground">Ligue no ramal 4000</span>
        </p>
        <div className="my-auto w-full max-w-sm self-center py-10">
          <LoginForm />
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-subtle">
          <span>© 2026 Nexo · Service desk de TI</span>
          <Signature />
        </footer>
      </section>
    </main>
  );
}
