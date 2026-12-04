'use client';

import { ArrowUpIcon, LockIcon, SparklesIcon, Undo2Icon, UserCheckIcon, XCircleIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { RichText } from '@/components/chat/rich-text';
import { DecisionDetail } from '@/components/decision/decision-detail';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { Button } from '@/components/ui/button';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group';
import { Marker, MarkerContent } from '@/components/ui/marker';
import { Message, MessageContent, MessageHeader } from '@/components/ui/message';
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller';
import { Spinner } from '@/components/ui/spinner';
import type { MessagePart } from '@/db/types';
import type { ChatMessage } from '@/lib/chat-types';
import type { ConsoleDetail } from '@/lib/console';
import { formatDue, formatHour } from '@/lib/format';
import { cn } from '@/lib/utils';
import { handoffReason, initials, statusLabel } from './labels';

export type PaneAction = 'take' | 'release' | 'close';

type Props = {
  detail: ConsoleDetail;
  me: string;
  error: string | null;
  onAction: (action: PaneAction) => Promise<void>;
  onReply: (text: string) => Promise<boolean>;
};

function partSummary(part: MessagePart): string | null {
  switch (part.type) {
    case 'draft':
      return `Mostrou o rascunho ${part.draftId}`;
    case 'ticket':
      return `Mostrou o ${part.ticket.id}`;
    case 'ticket_select':
      return `Pediu para escolher entre ${part.tickets.map((t) => t.id).join(', ')}`;
    case 'quick_replies':
      return `Opções: ${part.options.join(' · ')}`;
    case 'handoff_offer':
      return 'Ofereceu chamar um analista';
    case 'kb_article':
      return `Indicou o ${part.id}`;
  }
}

function AgentRow({ m }: { m: ChatMessage }) {
  const [open, setOpen] = useState(false);
  return (
    <Message>
      <MessageContent className="w-full max-w-2xl gap-1.5">
        <MessageHeader className="gap-2 px-0 text-ink">
          Nexo Assist
          <Badge className="h-4 bg-ai-soft px-1.5 text-[0.62rem] text-ai-text">IA</Badge>
          {m.decision && (
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className="inline-flex items-center gap-1 rounded-full border border-ai/25 px-2 py-0.5 text-[0.68rem] font-medium text-ai-text transition-colors hover:bg-ai-soft"
            >
              <SparklesIcon className="size-3" />
              por quê? <span className="font-data">{m.decision.confidence}%</span>
            </button>
          )}
          <time className="ml-auto font-normal text-muted-foreground">{formatHour(new Date(m.createdAt))}</time>
        </MessageHeader>
        <div className="rounded-xl rounded-tl-sm border bg-card px-3.5 py-2.5 text-sm">
          <RichText text={m.content} />
          {m.parts.map((p, i) => {
            const text = partSummary(p);
            return text ? (
              <p key={i} className="mt-1.5 text-xs text-muted-foreground italic">
                {text}
              </p>
            ) : null;
          })}
        </div>
        {open && m.decision && (
          <div className="animate-in rounded-xl border border-ai/20 bg-ai-soft/30 px-3.5 py-1 fade-in-0 slide-in-from-top-1">
            <DecisionDetail decision={m.decision} compact />
          </div>
        )}
      </MessageContent>
    </Message>
  );
}

function HandoffCard({ detail }: { detail: ConsoleDetail }) {
  const h = detail.handoff;
  if (!h) return null;
  const reason = handoffReason(h, detail.lowConfidence);
  return (
    <section className="rounded-xl border border-warning/40 bg-warning-soft/40 p-4 text-sm" aria-label="Resumo do agent para o analista">
      <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-warning-text uppercase">
        <SparklesIcon className="size-3.5" />
        Resumo do agent para o analista
      </h4>
      <p className="leading-relaxed text-ink-2">{h.summary}</p>
      <dl className="mt-3 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1 text-xs">
        {detail.ticketId && (
          <>
            <dt className="text-muted-foreground">Chamado</dt>
            <dd className="font-data text-ink">{detail.ticketId}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Motivo</dt>
        <dd className={cn('text-ink', h.reason === 'low_confidence' && 'font-medium text-danger-text')}>{reason}</dd>
        {h.tried.length > 0 && (
          <>
            <dt className="text-muted-foreground">Já tentado</dt>
            <dd className="text-ink">{h.tried.join(', ')}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Nível</dt>
        <dd className="text-ink">Suporte {detail.summary?.supportLevel ?? 'N1'}</dd>
      </dl>
    </section>
  );
}

function ConfirmClose({ onConfirm, disabled }: { onConfirm: () => Promise<void>; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={disabled} className="text-destructive">
          <XCircleIcon data-icon="inline-start" />
          Encerrar
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Encerrar este atendimento?</AlertDialogTitle>
          <AlertDialogDescription>A conversa sai da fila. Na próxima visita, o funcionário começa uma conversa nova com o agent.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Voltar</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm();
              setBusy(false);
              setOpen(false);
            }}
          >
            {busy && <Spinner data-icon="inline-start" />}
            Encerrar atendimento
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ConversationPane({ detail, me, error, onAction, onReply }: Props) {
  const [busy, setBusy] = useState<PaneAction | 'reply' | null>(null);
  const [text, setText] = useState('');
  const summary = detail.summary;
  const status = detail.conversation.status;
  const mine = status === 'with_analyst' && detail.analystId === me;
  const label = summary ? statusLabel(summary, me) : null;
  const firstName = detail.employee.name.split(' ')[0];
  const transferIndex = detail.messages.findLastIndex((m) => m.role === 'system' && m.content.startsWith('Transferida'));

  async function act(action: PaneAction) {
    setBusy(action);
    await onAction(action);
    setBusy(null);
  }

  async function reply() {
    if (!text.trim() || busy) return;
    setBusy('reply');
    if (await onReply(text)) setText('');
    setBusy(null);
  }

  const rows: ReactNode[] = [];
  detail.messages.forEach((m, i) => {
    rows.push(
      <MessageScrollerItem key={m.id} messageId={m.id} scrollAnchor={false}>
        {m.role === 'system' ? (
          <Marker variant="separator">
            <MarkerContent>
              {m.content} · {formatHour(new Date(m.createdAt))}
            </MarkerContent>
          </Marker>
        ) : m.role === 'agent' ? (
          <AgentRow m={m} />
        ) : (
          <Message align={m.role === 'analyst' ? 'end' : 'start'}>
            <MessageContent className="max-w-xl">
              <MessageHeader className={cn('gap-2 px-0', m.role === 'analyst' && 'justify-end')}>
                {m.role === 'analyst' ? (m.authorName ?? 'Analista') : detail.employee.name}
                <time className="font-normal">{formatHour(new Date(m.createdAt))}</time>
              </MessageHeader>
              <Bubble variant={m.role === 'analyst' ? 'default' : 'muted'}>
                <BubbleContent className="whitespace-pre-wrap">{m.content}</BubbleContent>
              </Bubble>
            </MessageContent>
          </Message>
        )}
      </MessageScrollerItem>,
    );
    if (i === transferIndex) {
      rows.push(
        <MessageScrollerItem key="handoff" scrollAnchor={false}>
          <HandoffCard detail={detail} />
        </MessageScrollerItem>,
      );
    }
  });

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label={`Conversa com ${detail.employee.name}`}>
      <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-3 border-b px-5 py-3">
        <Avatar className="size-9">
          <AvatarFallback className="bg-subtle text-xs font-semibold text-ink-2">{initials(detail.employee.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{detail.employee.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {detail.employee.department}
            {detail.ticketId && <span className="font-data"> · {detail.ticketId}</span>}
            {' · '}
            {detail.conversation.userMessageCount}/{detail.limit} mensagens
          </p>
        </div>
        {label && <span className={cn('rounded-full px-2.5 py-1 text-xs font-medium', label.tone)}>{label.text}</span>}
        {mine && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => act('release')}>
              {busy === 'release' ? <Spinner data-icon="inline-start" /> : <Undo2Icon data-icon="inline-start" />}
              Devolver ao agent
            </Button>
            <ConfirmClose disabled={busy !== null} onConfirm={() => act('close')} />
          </div>
        )}
      </header>

      <MessageScrollerProvider>
        <MessageScroller className="min-h-0 flex-1 bg-desk/60">
          <MessageScrollerViewport>
            <MessageScrollerContent className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 py-6">
              {rows}
              {detail.handoff && transferIndex === -1 && (
                <MessageScrollerItem scrollAnchor={false}>
                  <HandoffCard detail={detail} />
                </MessageScrollerItem>
              )}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>

      <footer className="shrink-0 border-t bg-background px-5 py-3">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {mine ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void reply();
              }}
            >
              <InputGroup className="rounded-xl bg-card">
                <InputGroupTextarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void reply();
                    }
                  }}
                  placeholder={`Responder para ${firstName}…`}
                  aria-label="Resposta"
                  maxLength={2000}
                  rows={1}
                  className="max-h-40 min-h-12 py-3.5"
                />
                <InputGroupAddon align="inline-end" className="self-end pb-2">
                  <InputGroupButton type="submit" variant="default" size="sm" disabled={busy !== null || !text.trim()}>
                    {busy === 'reply' ? <Spinner /> : <ArrowUpIcon />}
                    Enviar
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </form>
          ) : status === 'with_analyst' ? (
            <p className="flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground">
              <LockIcon className="size-4" />
              {detail.summary?.analystName ?? 'Outro analista'} está atendendo esta conversa.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">
                  {status === 'waiting_analyst' ? `${firstName} espera um atendente` : `${firstName} está conversando com o agent`}
                </p>
                <p className="text-xs text-muted-foreground">
                  {status === 'waiting_analyst' && detail.handoff
                    ? `Agent pausado · transferida ${formatDue(new Date(detail.handoff.at), new Date())}`
                    : 'Assuma para pausar o agent e responder'}
                </p>
              </div>
              <Button disabled={busy !== null} onClick={() => act('take')}>
                {busy === 'take' ? <Spinner data-icon="inline-start" /> : <UserCheckIcon data-icon="inline-start" />}
                Assumir atendimento
              </Button>
            </div>
          )}
        </div>
      </footer>
    </section>
  );
}
