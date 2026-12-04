import { MessagesSquareIcon } from 'lucide-react';
import type { Metadata } from 'next';
import { LogoutButton } from '@/components/auth/logout-button';
import { NexoMark } from '@/components/brand/nexo-mark';
import { Signature } from '@/components/brand/signature';
import { ConsoleView } from '@/components/console/console-view';
import { initials } from '@/components/console/labels';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { conversationDetail, listConversations } from '@/lib/console';
import { requireSession } from '@/lib/session';

export const metadata: Metadata = { title: 'Console · Nexo Assist' };

export default async function ConsolePage() {
  const session = await requireSession('analyst');
  const initial = await listConversations(session, 'all');
  // Abre direto quem espera atendimento há mais tempo na fila.
  const first = initial.find((c) => c.status === 'waiting_analyst') ?? initial[0];
  const initialDetail = first ? await conversationDetail(session, first.id) : null;
  return (
    <div className="flex h-svh flex-col bg-background">
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-16 shrink-0 flex-col items-center gap-3 border-r bg-ink py-4 text-background" aria-label="Navegação">
          <NexoMark className="size-7 text-background" />
          <span className="mt-4 flex size-10 items-center justify-center rounded-lg bg-background/10" aria-current="page" title="Conversas">
            <MessagesSquareIcon className="size-5" />
          </span>
          <div className="flex-1" />
          <Tooltip>
            <TooltipTrigger asChild>
              <Avatar className="size-9">
                <AvatarFallback className="bg-brand text-xs font-semibold text-primary-foreground">{initials(session.name)}</AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent side="right">
              {session.name} · {session.department}
            </TooltipContent>
          </Tooltip>
          <LogoutButton iconOnly className="text-background hover:bg-background/10 hover:text-background hover:cursor-pointer" />
        </nav>
        <main className="min-w-0 flex-1">
          <ConsoleView initial={initial} initialDetail={initialDetail} me={session.employeeId} />
        </main>
      </div>
      <footer className="flex h-8 shrink-0 items-center justify-between border-t px-4">
        <span className="text-xs text-muted-foreground">Console do service desk de TI</span>
        <Signature />
      </footer>
    </div>
  );
}
