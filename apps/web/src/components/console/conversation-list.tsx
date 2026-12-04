'use client';

import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { ConsoleFilter, ConversationSummary } from '@/lib/console';
import { formatAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { handoffReason, initials, statusLabel } from './labels';

const FILTERS: { value: ConsoleFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'waiting', label: 'Para você' },
  { value: 'agent', label: 'Com o agent' },
  { value: 'mine', label: 'Minhas' },
];

export function matchesFilter(c: ConversationSummary, filter: ConsoleFilter, me: string) {
  if (filter === 'waiting') return c.status === 'waiting_analyst';
  if (filter === 'agent') return c.status === 'agent';
  if (filter === 'mine') return c.status === 'with_analyst' && c.analystId === me;
  return true;
}

type Props = {
  conversations: ConversationSummary[];
  me: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function ConversationList({ conversations, me, selectedId, onSelect }: Props) {
  const [filter, setFilter] = useState<ConsoleFilter>('all');
  const [query, setQuery] = useState('');
  const now = new Date();
  const q = query.trim().toLowerCase();
  const visible = conversations.filter(
    (c) => matchesFilter(c, filter, me) && (!q || c.employeeName.toLowerCase().includes(q) || c.ticketId?.toLowerCase().includes(q)),
  );

  return (
    <div className="flex min-h-0 flex-col">
      <header className="flex flex-col gap-3 border-b px-4 pt-4 pb-3">
        <h2 className="font-heading text-lg font-semibold text-ink">Conversas</h2>
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisar pessoa ou chamado" aria-label="Pesquisar conversa" />
        </InputGroup>
        <ToggleGroup type="single" size="sm" value={filter} onValueChange={(v) => v && setFilter(v as ConsoleFilter)} className="w-full flex-wrap justify-start" aria-label="Filtro">
          {FILTERS.map((f) => {
            const count = conversations.filter((c) => matchesFilter(c, f.value, me)).length;
            return (
              <ToggleGroupItem key={f.value} value={f.value} className="gap-1.5 px-2.5 text-xs">
                {f.label}
                {f.value !== 'all' && <span className="font-data text-[0.68rem] text-muted-foreground">{count}</span>}
              </ToggleGroupItem>
            );
          })}
        </ToggleGroup>
      </header>
      <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Lista de conversas">
        {visible.length === 0 && (
          <Empty className="border-none py-12">
            <EmptyHeader>
              <EmptyTitle className="text-sm">Nada por aqui</EmptyTitle>
              <EmptyDescription>Nenhuma conversa neste filtro.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {visible.map((c) => {
          const status = statusLabel(c, me);
          const reason = handoffReason(c.handoff, c.lowConfidence);
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onSelect(c.id)}
                aria-current={c.id === selectedId}
                className={cn(
                  'flex w-full gap-3 border-b border-l-2 border-l-transparent px-4 py-3 text-left transition-colors hover:bg-desk',
                  c.id === selectedId && 'border-l-brand bg-brand-soft/50 hover:bg-brand-soft/60',
                )}
              >
                <Avatar className="size-9">
                  <AvatarFallback className="bg-subtle text-xs font-semibold text-ink-2">{initials(c.employeeName)}</AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium text-ink">{c.employeeName}</span>
                    <time className="shrink-0 text-[0.68rem] text-muted-foreground">{formatAgo(new Date(c.lastMessageAt), now)}</time>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{c.lastMessage ?? 'Sem mensagens ainda'}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={cn('rounded-full px-2 py-0.5 text-[0.68rem] font-medium', status.tone)}>{status.text}</span>
                    {c.supportLevel && c.status !== 'agent' && <span className="font-data text-[0.68rem] text-ink-3">{c.supportLevel}</span>}
                    {reason && c.status === 'waiting_analyst' && (
                      <span className={cn('truncate text-[0.68rem]', c.handoff?.reason === 'low_confidence' ? 'text-danger-text' : 'text-ink-3')}>{reason}</span>
                    )}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
