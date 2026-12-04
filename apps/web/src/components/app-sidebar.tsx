import { MessagesSquareIcon } from 'lucide-react';
import { LogoutButton } from '@/components/auth/logout-button';
import { NexoMark } from '@/components/brand/nexo-mark';
import { Signature } from '@/components/brand/signature';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import type { Session } from '@/lib/session-token';

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

export function AppSidebar({ session, area }: { session: Session; area: string }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r bg-sidebar lg:flex">
      <div className="flex h-14 items-center gap-2 px-5 font-heading text-lg font-semibold tracking-tight text-ink">
        <NexoMark className="size-5 text-ink" />
        Nexo Assist
      </div>
      <nav className="flex flex-col gap-1 px-3 py-2" aria-label="Navegação">
        <span aria-current="page" className="flex items-center gap-2.5 rounded-lg bg-sidebar-accent px-3 py-2 text-sm font-medium text-sidebar-accent-foreground">
          <MessagesSquareIcon className="size-4" />
          {area}
        </span>
      </nav>
      <div className="flex-1" />
      <div className="flex flex-col gap-3 border-t p-4">
        <div className="flex items-center gap-3">
          <Avatar className="size-9">
            <AvatarFallback className="bg-brand-soft text-xs font-semibold text-brand-text">{initials(session.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 text-sm">
            <p className="truncate font-medium text-ink">{session.name}</p>
            <p className="truncate text-xs text-muted-foreground">{session.email}</p>
          </div>
        </div>
        <LogoutButton className="justify-start hover:cursor-pointer" />
        <Signature />
      </div>
    </aside>
  );
}

export function MobileBar({ session }: { session: Session }) {
  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b px-4 lg:hidden">
      <span className="flex items-center gap-2 font-heading text-base font-semibold text-ink">
        <NexoMark className="size-4 text-ink" />
        Nexo Assist
      </span>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        {session.name.split(' ')[0]}
        <LogoutButton />
      </span>
    </div>
  );
}
