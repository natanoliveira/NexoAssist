'use client';

import { SparklesIcon } from 'lucide-react';
import type { DecisionView } from '@/agent/events';
import { Badge } from '@/components/ui/badge';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DecisionDetail } from './decision-detail';

export type DecisionTurn = { messageId: string; decision: DecisionView };

type Props = {
  turns: DecisionTurn[];
  selectedId: string | null;
  onSelect: (messageId: string) => void;
};

function Body({ turns, selectedId, onSelect }: Props) {
  const current = turns.find((t) => t.messageId === selectedId) ?? turns.at(-1);
  if (!current) {
    return (
      <Empty className="border-none">
        <EmptyHeader>
          <EmptyTitle>Nenhuma decisão ainda</EmptyTitle>
          <EmptyDescription>Cada resposta do agent mostra aqui o que ele entendeu, o que fez e por quê.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <ToggleGroup
        type="single"
        size="sm"
        variant="outline"
        value={current.messageId}
        onValueChange={(v) => v && onSelect(v)}
        className="w-full justify-start overflow-x-auto pb-1"
        aria-label="Escolha a resposta"
      >
        {turns.map((t, i) => (
          <ToggleGroupItem key={t.messageId} value={t.messageId} className="shrink-0 px-2.5 text-xs">
            Resposta {i + 1}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div key={current.messageId} className="min-h-0 flex-1 animate-in overflow-y-auto pr-1 fade-in-0 duration-200">
        <DecisionDetail decision={current.decision} />
      </div>
    </div>
  );
}

function Heading() {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h3 className="font-heading text-base font-semibold text-ink">Detalhe da decisão</h3>
        <p className="text-xs text-muted-foreground">O que o agent entendeu, fez e por quê</p>
      </div>
      <Badge className="bg-ai-soft text-ai-text">
        <SparklesIcon data-icon="inline-start" />
        IA
      </Badge>
    </div>
  );
}

export function DecisionPanel(props: Props) {
  return (
    <aside className="hidden w-[23rem] shrink-0 flex-col gap-4 border-l bg-card px-5 py-4 xl:flex" aria-label="Detalhe da decisão">
      <Heading />
      <Body {...props} />
    </aside>
  );
}

// Em telas menores o detalhe abre como gaveta ao clicar no "Por quê?".
export function DecisionSheet({ open, onOpenChange, ...props }: Props & { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-4 sm:max-w-md xl:hidden">
        <SheetHeader className="pb-0">
          <SheetTitle>Detalhe da decisão</SheetTitle>
          <SheetDescription>O que o agent entendeu, fez e por quê</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
          <Body {...props} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
