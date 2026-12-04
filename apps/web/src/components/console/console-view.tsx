'use client';

import { HeadsetIcon } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import type { ConsoleDetail, ConversationSummary } from '@/lib/console';
import { type PaneAction, ConversationPane } from './conversation-pane';
import { ConversationList } from './conversation-list';
import { EmployeeTickets } from './employee-tickets';

const POLL_MS = 3000;

type ApiError = { error?: { message?: string } };
const errorOf = async (res: Response) => ((await res.json().catch(() => null)) as ApiError | null)?.error?.message ?? 'Erro inesperado. Tente de novo.';

export function ConsoleView({ initial, initialDetail, me }: { initial: ConversationSummary[]; initialDetail: ConsoleDetail | null; me: string }) {
  const [conversations, setConversations] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(initialDetail?.conversation.id ?? null);
  const [detail, setDetail] = useState<ConsoleDetail | null>(initialDetail);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    const res = await fetch('/api/console/conversations?filter=all', { cache: 'no-store' });
    if (res.ok) setConversations((await res.json()) as ConversationSummary[]);
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/console/conversations/${id}`, { cache: 'no-store' });
    if (res.ok) setDetail((await res.json()) as ConsoleDetail);
    else if (res.status === 404) {
      // Encerrada por outro analista: some da lista.
      setDetail(null);
      setSelectedId(null);
    }
  }, []);

  // Polling simples: a fila e a conversa aberta se atualizam a cada 3 s.
  useEffect(() => {
    const timer = setInterval(() => {
      void loadList();
      if (selectedId) void loadDetail(selectedId);
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [selectedId, loadList, loadDetail]);

  function select(id: string) {
    if (id === selectedId) return;
    setSelectedId(id);
    setDetail(null);
    setError(null);
    void loadDetail(id);
  }

  async function onAction(action: PaneAction) {
    if (!selectedId) return;
    setError(null);
    const res = await fetch(`/api/console/conversations/${selectedId}/${action}`, { method: 'POST' });
    if (!res.ok) setError(await errorOf(res));
    if (action === 'close' && res.ok) setSelectedId(null);
    else await loadDetail(selectedId);
    await loadList();
  }

  async function onReply(text: string) {
    if (!selectedId) return false;
    setError(null);
    const res = await fetch(`/api/console/conversations/${selectedId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });
    if (!res.ok) setError(await errorOf(res));
    await loadDetail(selectedId);
    return res.ok;
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="flex w-80 shrink-0 flex-col border-r bg-card max-lg:w-full max-lg:data-[open=true]:hidden" data-open={selectedId !== null}>
        <ConversationList conversations={conversations} me={me} selectedId={selectedId} onSelect={select} />
      </div>
      <div className="flex min-w-0 flex-1 max-lg:data-[open=false]:hidden" data-open={selectedId !== null}>
        {!selectedId ? (
          <Empty className="border-none">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <HeadsetIcon />
              </EmptyMedia>
              <EmptyTitle>Escolha uma conversa</EmptyTitle>
              <EmptyDescription>Quem espera atendimento aparece primeiro na lista.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : !detail ? (
          <div className="flex flex-1 flex-col gap-4 p-6">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-24 w-full max-w-2xl" />
            <Skeleton className="h-16 w-2/3 max-w-xl" />
          </div>
        ) : (
          <>
            <ConversationPane key={detail.conversation.id} detail={detail} me={me} error={error} onAction={onAction} onReply={onReply} />
            <EmployeeTickets detail={detail} />
          </>
        )}
      </div>
    </div>
  );
}
