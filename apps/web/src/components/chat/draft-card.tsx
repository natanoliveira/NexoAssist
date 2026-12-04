'use client';

import { CheckIcon, RotateCcwIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Kbd } from '@/components/ui/kbd';
import { Spinner } from '@/components/ui/spinner';
import type { DraftView } from '@/lib/chat-types';
import { formatDue } from '@/lib/format';
import { PriorityBadge } from './ticket-badges';

const AFFECTED = { me: 'Somente você', team: 'Sua equipe', company: 'Toda a empresa' } as const;
const KIND_TITLE = { create: 'Novo chamado', update: 'Atualizar chamado', reopen: 'Reabrir chamado' } as const;

type Props = {
  draft: DraftView;
  now: Date;
  onConfirm: (id: string) => Promise<{ code: string; message: string } | null>;
  onCancel: (id: string) => Promise<{ code: string; message: string } | null>;
};

export function DraftCard({ draft, now, onConfirm, onCancel }: Props) {
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const p = draft.payload;
  const pending = draft.status === 'pending';

  async function run(action: 'confirm' | 'cancel') {
    setBusy(action);
    setError(null);
    setError(await (action === 'confirm' ? onConfirm : onCancel)(draft.id));
    setBusy(null);
  }

  return (
    <Card size="sm" className="max-w-xl border-brand/25 shadow-sm" data-draft={pending ? draft.id : undefined}>
      <CardHeader className="gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold tracking-wide text-ink-3 uppercase">{KIND_TITLE[draft.kind]}</span>
          <span className="flex items-center gap-2">
            <span className="font-data text-xs text-muted-foreground">Rascunho {draft.id}</span>
            {pending && <Badge className="bg-warning-soft text-warning-text">Aguardando confirmação</Badge>}
            {draft.status === 'confirmed' && <Badge className="bg-success-soft text-success-text">Confirmado · {draft.createdTicketId}</Badge>}
            {draft.status === 'cancelled' && <Badge variant="outline">Cancelado</Badge>}
          </span>
        </div>
        <CardTitle className="text-[0.95rem] leading-snug">
          {draft.targetTicketId && <span className="mr-1.5 font-data text-brand-text">{draft.targetTicketId}</span>}
          {p.title}
        </CardTitle>
        <CardDescription className="leading-relaxed">{p.comment ?? p.description}</CardDescription>
      </CardHeader>
      {draft.kind === 'create' && (
        <CardContent>
          <dl className="grid grid-cols-1 gap-3 rounded-lg bg-desk p-3 text-xs sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground">Tipo · Categoria</dt>
              <dd className="font-medium text-ink">
                {p.type} · {p.category}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground">Prioridade</dt>
              <dd className="flex flex-col items-start gap-1">
                <PriorityBadge priority={p.priority} />
                <span className="text-muted-foreground">resposta até {formatDue(new Date(p.dueAt), now)}</span>
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-muted-foreground">Afetados</dt>
              <dd className="font-medium text-ink">{AFFECTED[p.affected]}</dd>
            </div>
          </dl>
        </CardContent>
      )}
      {pending && (
        <CardFooter className="flex-col items-stretch gap-3">
          {error && (
            <Alert variant="destructive">
              <AlertTitle>{error.code === 'TICKETS_UNAVAILABLE' ? 'O sistema de chamados não respondeu' : 'Não foi possível concluir'}</AlertTitle>
              <AlertDescription>{error.code === 'TICKETS_UNAVAILABLE' ? 'Seu rascunho está guardado. Tente de novo em instantes.' : error.message}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => run('confirm')} disabled={busy !== null}>
              {busy === 'confirm' ? <Spinner data-icon="inline-start" /> : error ? <RotateCcwIcon data-icon="inline-start" /> : <CheckIcon data-icon="inline-start" />}
              {error ? 'Tentar de novo' : 'Confirmar'}
              <Kbd className="ml-1 bg-primary-foreground/15 text-primary-foreground">Ctrl ↵</Kbd>
            </Button>
            <Button variant="ghost" onClick={() => run('cancel')} disabled={busy !== null}>
              {busy === 'cancel' ? <Spinner data-icon="inline-start" /> : <XIcon data-icon="inline-start" />}
              Cancelar
            </Button>
          </div>
        </CardFooter>
      )}
    </Card>
  );
}
