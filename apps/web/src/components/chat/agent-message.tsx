'use client';

import { AlertTriangleIcon, BookOpenIcon, CheckIcon, ChevronRightIcon, SparklesIcon, UserRoundIcon } from 'lucide-react';
import { NexoMark } from '@/components/brand/nexo-mark';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { Message, MessageContent, MessageHeader } from '@/components/ui/message';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import type { MessagePart } from '@/db/types';
import type { DraftView } from '@/lib/chat-types';
import { cn } from '@/lib/utils';
import { DraftCard } from './draft-card';
import { RichText } from './rich-text';
import { StatusBadge } from './ticket-badges';
import { TicketCard } from './ticket-card';
import type { ActionChip } from './use-chat';

type DraftActions = Pick<React.ComponentProps<typeof DraftCard>, 'onConfirm' | 'onCancel'>;

type Props = DraftActions & {
  chips: ActionChip[];
  text: string;
  parts: MessagePart[];
  confidence?: number | undefined;
  streaming?: boolean;
  interactive: boolean;
  drafts: DraftView[];
  now: Date;
  onSend: (text: string) => void;
  onWhy?: (() => void) | undefined;
  selected?: boolean;
};

function Chip({ chip }: { chip: ActionChip }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] font-medium',
        chip.state === 'failed' ? 'bg-danger-soft text-danger-text' : 'bg-ai-soft text-ai-text',
      )}
    >
      {chip.state === 'running' ? <Spinner className="size-3" /> : chip.state === 'failed' ? <AlertTriangleIcon className="size-3" /> : <CheckIcon className="size-3" />}
      {chip.label}
    </span>
  );
}

export function AgentMessage(props: Props) {
  const { chips, text, parts, confidence, streaming, onWhy, selected } = props;
  const chipRow = (
    <>
      {chips.map((c) => (
        <Chip key={c.label} chip={c} />
      ))}
      {confidence !== undefined && (
        <span className="inline-flex items-center gap-1 rounded-full border border-ai/25 px-2 py-0.5 text-[0.7rem] font-medium text-ai-text">
          <SparklesIcon className="size-3" />
          Por quê? <span className="font-data">{confidence}%</span>
        </span>
      )}
    </>
  );

  return (
    <Message className="animate-in fade-in-0 slide-in-from-bottom-1 duration-300">
      <MessageContent className="w-full max-w-2xl gap-2.5">
        <MessageHeader className="gap-2 px-0 text-ink">
          <span className="flex size-6 items-center justify-center rounded-md bg-ink text-background">
            <NexoMark className="size-3.5" />
          </span>
          Nexo Assist
        </MessageHeader>
        {(chips.length > 0 || confidence !== undefined) &&
          (onWhy ? (
            <button
              type="button"
              onClick={onWhy}
              aria-pressed={selected}
              aria-label="Ver o detalhe desta decisão"
              className={cn(
                '-mx-1.5 flex w-fit flex-wrap items-center gap-1.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-ai-soft/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                selected && 'bg-ai-soft/60',
              )}
            >
              {chipRow}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">{chipRow}</div>
          ))}
        {text ? (
          <div className={cn(streaming && 'after:ml-0.5 after:inline-block after:h-4 after:w-1.5 after:animate-pulse after:bg-brand after:align-middle')}>
            <RichText text={text} />
          </div>
        ) : (
          streaming && (
            <div className="flex flex-col gap-2" aria-label="Nexo está pensando">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          )
        )}
        {parts.map((part, i) => (
          <Part key={i} part={part} {...props} />
        ))}
      </MessageContent>
    </Message>
  );
}

function Part({ part, interactive, drafts, now, onSend, onConfirm, onCancel }: Props & { part: MessagePart }) {
  switch (part.type) {
    case 'quick_replies':
      return (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Respostas rápidas">
          {part.options.map((option, i) => (
            <Button key={option} variant="outline" size="sm" disabled={!interactive} onClick={() => onSend(option)} className="rounded-full">
              {interactive && i < 9 && <Kbd>{i + 1}</Kbd>}
              {option}
            </Button>
          ))}
        </div>
      );
    case 'ticket_select':
      return (
        <ul className="flex max-w-xl flex-col divide-y divide-border overflow-hidden rounded-xl border bg-card" aria-label="Escolha um chamado">
          {part.tickets.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                disabled={!interactive}
                onClick={() => onSend(`Quero ver o ${t.id}`)}
                className="group flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm transition-colors enabled:hover:bg-desk disabled:opacity-70"
              >
                <span className="font-data text-xs font-medium text-brand-text">{t.id}</span>
                <span className="min-w-0 flex-1 truncate text-ink">{t.title}</span>
                {t.overdue && <span className="text-xs font-medium text-danger-text">vencido</span>}
                <StatusBadge status={t.status} />
                <ChevronRightIcon className="size-4 text-ink-3 transition-transform group-enabled:group-hover:translate-x-0.5" />
              </button>
            </li>
          ))}
        </ul>
      );
    case 'ticket':
      return <TicketCard ticket={part.ticket} now={now} />;
    case 'draft': {
      const draft = drafts.find((d) => d.id === part.draftId);
      return draft ? <DraftCard draft={draft} now={now} onConfirm={onConfirm} onCancel={onCancel} /> : <Skeleton className="h-40 max-w-xl rounded-xl" />;
    }
    case 'handoff_offer':
      return interactive ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => onSend('Quero falar com um analista, por favor.')}>
            <UserRoundIcon data-icon="inline-start" />
            Chamar um analista
          </Button>
          <Button size="sm" variant="ghost" onClick={() => onSend('Agora não, obrigado.')}>
            Agora não
          </Button>
        </div>
      ) : null;
    case 'kb_article':
      return (
        <span className="inline-flex w-fit items-center gap-1.5 rounded-md bg-subtle px-2 py-1 text-xs text-ink-2">
          <BookOpenIcon className="size-3.5" />
          <span className="font-data">{part.id}</span> {part.title}
        </span>
      );
  }
}
