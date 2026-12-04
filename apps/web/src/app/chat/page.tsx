import { logout } from '@/app/(auth)/login/actions';
import { Button } from '@/components/ui/button';
import { getSession } from '@/lib/session';

export default async function Page() {
  const session = await getSession();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4">
      <p>Olá, {session?.name}. Tela em construção.</p>
      <form action={logout}>
        <Button variant="outline">Sair</Button>
      </form>
    </main>
  );
}
