import { LogoutButton } from '@/components/auth/logout-button';
import { getSession } from '@/lib/session';

export default async function Page() {
  const session = await getSession();
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4">
      <p>Olá, {session?.name}. Console em construção.</p>
      <LogoutButton />
    </main>
  );
}
