'use client';

import { ArrowUpIcon, HeadsetIcon, InfoIcon, LockIcon, MessageSquarePlusIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Alert, AlertAction, AlertDescription } from '@/components/ui/alert';
import { Bubble, BubbleContent } from '@/components/ui/bubble';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group';
import { Marker, MarkerContent, MarkerIcon } from '@/components/ui/marker';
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
import type { ChatData, ChatMessage } from '@/lib/chat-types';
import { formatHour } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DecisionPanel, DecisionSheet, type DecisionTurn } from '@/components/decision/decision-panel';
import { AgentMessage } from './agent-message';
import { useChat } from './use-chat';

const SUGGESTIONS = ['Minha VPN não conecta', 'Qual o status do meu chamado?', 'Preciso de acesso a um sistema', 'Como instalo um software?'];

const STATUS_PILL = {
  agent: { label: 'Assistente online', tone: 'bg-success-soft text-success-text', dot: 'bg-success' },
  waiting_analyst: { label: 'Aguardando analista', tone: 'bg-warning-soft text-warning-text', dot: 'bg-warning' },
  with_analyst: { label: 'Com um analista', tone: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },
  closed: { label: 'Encerrada', tone: 'bg-subtle text-ink-2', dot: 'bg-ink-3' },
} as const;

export function ChatView({ initial, firstName }: { initial: ChatData; firstName: string }) {
  const chat = useChat(initial);
  const { data, pending, busy, notice } = chat;
  const { status, userMessageCount, analystName } = data.conversation;
  const [draft, setDraft] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const turns: DecisionTurn[] = data.messages.flatMap((m) => (m.decision ? [{ messageId: m.id, decision: m.decision }] : []));

  function showDecision(messageId: string) {
    setSelected(messageId);
    if (!window.matchMedia('(min-width: 80rem)').matches) setSheetOpen(true);
  }
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const now = new Date();

  const limitReached = userMessageCount >= data.limit || notice?.code === 'LIMIT_REACHED';
  const lastIndex = data.messages.length - 1;
  const lastAgentIndex = data.messages.findLastIndex((m) => m.role === 'agent');
  const canAnswer = status === 'agent' && !busy && !limitReached;
  const quickReplies = lastAgentIndex === lastIndex ? data.messages[lastIndex]?.parts.find((p) => p.type === 'quick_replies') : undefined;

  function submit(text: string) {
    if (!text.trim() || busy || limitReached) return;
    setDraft('');
    void chat.send(text);
  }

  // Atalhos: números escolhem a resposta rápida; Ctrl/⌘ + Enter confirma o rascunho pendente.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        const button = document.querySelector<HTMLButtonElement>('[data-draft] [data-slot=card-footer] button');
        if (button && !button.disabled) {
          e.preventDefault();
          button.click();
        }
        return;
      }
      if (draft || !canAnswer || !quickReplies || e.metaKey || e.ctrlKey || e.altKey) return;
      const option = quickReplies.type === 'quick_replies' ? quickReplies.options[Number(e.key) - 1] : undefined;
      if (option && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        submit(option);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!busy) inputRef.current?.focus();
  }, [busy]);

  const pill = STATUS_PILL[status];
  const placeholder = status === 'agent' ? 'Escreva para o Nexo…' : analystName ? `Escreva para ${analystName}…` : 'Escreva para o analista…';

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background/80 px-5 backdrop-blur lg:px-8">
          <p className="truncate text-sm text-muted-foreground">
            Service desk de TI <span className="mx-1 text-ink-3">/</span> <span className="font-medium text-ink">Atendimento</span>
          </p>
          <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', pill.tone)}>
            <span className={cn('size-1.5 rounded-full', pill.dot, status === 'agent' && 'animate-pulse')} aria-hidden />
            {status === 'with_analyst' && analystName ? `Com ${analystName}` : pill.label}
          </span>
        </header>

        <MessageScrollerProvider>
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport>
              <MessageScrollerContent className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-8 lg:px-8">
                {data.messages.length === 0 && !pending && (
                  <Empty className="mt-[8vh] border-none">
                    <EmptyHeader>
                      <EmptyTitle className="font-heading text-3xl font-semibold tracking-tight text-ink">Oi, {firstName}. Em que posso ajudar?</EmptyTitle>
                      <EmptyDescription>Tiro dúvidas de TI, consulto seus chamados e abro um novo quando for preciso.</EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent className="flex-row flex-wrap justify-center gap-2">
                      {SUGGESTIONS.map((s) => (
                        <Button key={s} variant="outline" size="sm" className="rounded-full" onClick={() => submit(s)}>
                          {s}
                        </Button>
                      ))}
                    </EmptyContent>
                  </Empty>
                )}

                {data.messages.map((m, i) => (
                  <MessageScrollerItem key={m.id} messageId={m.id} scrollAnchor={m.role === 'user'}>
                    <MessageRow
                      message={m}
                      interactive={i === lastIndex && canAnswer}
                      chat={chat}
                      now={now}
                      selected={(selected ?? turns.at(-1)?.messageId) === m.id}
                      onWhy={m.decision ? () => showDecision(m.id) : undefined}
                      onSend={submit}
                    />
                  </MessageScrollerItem>
                ))}

                {pending && (
                  <MessageScrollerItem scrollAnchor={false}>
                    <AgentMessage
                      chips={pending.chips}
                      text={pending.text}
                      parts={pending.parts}
                      streaming
                      interactive={false}
                      drafts={data.drafts}
                      now={now}
                      onSend={submit}
                      onConfirm={chat.confirmDraft}
                      onCancel={chat.cancelDraft}
                    />
                  </MessageScrollerItem>
                )}

                {status === 'waiting_analyst' && (
                  <MessageScrollerItem scrollAnchor={false}>
                    <Marker role="status" className="justify-center">
                      <MarkerIcon>
                        <Spinner />
                      </MarkerIcon>
                      <MarkerContent>Um analista vai assumir a conversa. Você pode deixar mais detalhes aqui.</MarkerContent>
                    </Marker>
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>

        <footer className="shrink-0 border-t bg-background px-5 pt-3 pb-4 lg:px-8">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
            {notice && notice.code !== 'LIMIT_REACHED' && (
              <Alert variant={notice.code === 'RATE_LIMITED' ? 'default' : 'destructive'}>
                <InfoIcon />
                <AlertDescription>{notice.message}</AlertDescription>
                <AlertAction>
                  <Button variant="ghost" size="icon-sm" onClick={chat.dismissNotice} aria-label="Fechar aviso">
                    <XIcon />
                  </Button>
                </AlertAction>
              </Alert>
            )}

            {limitReached ? (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-desk px-4 py-5 text-center">
                <p className="flex items-center gap-2 text-sm text-ink-2">
                  <LockIcon className="size-4" />
                  Esta conversa chegou ao limite de {data.limit} mensagens.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => void chat.newConversation()}>
                    <MessageSquarePlusIcon data-icon="inline-start" />
                    Nova conversa
                  </Button>
                  {status === 'agent' && (
                    <Button variant="outline" onClick={() => void chat.requestAnalyst()}>
                      <HeadsetIcon data-icon="inline-start" />
                      Falar com um analista
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit(draft);
                }}
              >
                <InputGroup className="rounded-xl bg-card shadow-xs">
                  <InputGroupTextarea
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        submit(draft);
                      }
                    }}
                    placeholder={placeholder}
                    aria-label="Mensagem"
                    maxLength={2000}
                    rows={1}
                    className="max-h-40 min-h-12 py-3.5"
                  />
                  <InputGroupAddon align="inline-end" className="self-end pb-2">
                    <InputGroupButton type="submit" variant="default" size="sm" disabled={busy || !draft.trim()} aria-label="Enviar">
                      {busy ? <Spinner /> : <ArrowUpIcon />}
                      <span className="max-sm:sr-only">Enviar</span>
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </form>
            )}
            <p className="flex justify-between text-[0.7rem] text-muted-foreground">
              <span>
                <span className="font-data">{userMessageCount}</span>/{data.limit} mensagens nesta conversa
              </span>
              <span className="max-sm:hidden">Enter envia · Shift + Enter quebra a linha</span>
            </p>
          </div>
        </footer>
      </div>
      <DecisionPanel turns={turns} selectedId={selected} onSelect={setSelected} />
      <DecisionSheet turns={turns} selectedId={selected} onSelect={setSelected} open={sheetOpen} onOpenChange={setSheetOpen} />
    </div>
  );
}

type RowProps = {
  message: ChatMessage;
  interactive: boolean;
  chat: ReturnType<typeof useChat>;
  now: Date;
  selected: boolean;
  onWhy: (() => void) | undefined;
  onSend: (text: string) => void;
};

function MessageRow({ message: m, interactive, chat, now, selected, onWhy, onSend }: RowProps) {
  if (m.role === 'system') {
    return (
      <Marker variant="separator">
        <MarkerContent>
          {m.content} · {formatHour(new Date(m.createdAt))}
        </MarkerContent>
      </Marker>
    );
  }
  if (m.role === 'user') {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble>
            <BubbleContent className="whitespace-pre-wrap">{m.content}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }
  if (m.role === 'analyst') {
    return (
      <Message>
        <MessageContent className="max-w-2xl">
          <MessageHeader className="gap-2 px-0 text-ink">
            <HeadsetIcon className="size-4 text-brand" />
            {m.authorName ?? 'Analista'} <span className="font-normal text-muted-foreground">· Suporte de TI</span>
          </MessageHeader>
          <Bubble variant="outline">
            <BubbleContent className="whitespace-pre-wrap">{m.content}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    );
  }
  return (
    <AgentMessage
      chips={(m.decision?.actionChips ?? []).map((label) => ({ label, state: 'done' as const }))}
      text={m.content}
      parts={m.parts}
      confidence={m.decision?.confidence}
      interactive={interactive}
      drafts={chat.data.drafts}
      now={now}
      onSend={onSend}
      onConfirm={chat.confirmDraft}
      onCancel={chat.cancelDraft}
      onWhy={onWhy}
      selected={selected}
    />
  );
}
