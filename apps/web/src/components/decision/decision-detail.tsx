import { CheckIcon, CircleSlashIcon, XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DecisionView } from '@/agent/events';
import { cn } from '@/lib/utils';

const SOURCE = {
  model: 'Modelo (entendimento e condução)',
  rule: 'Regra do código, não o modelo',
  mixed: 'Modelo + regras do código (prioridade, prazo, duplicidade, transferência)',
} as const;

const TOOL_NAME: Record<string, string> = {
  search_help_center: 'buscarArtigos',
  list_my_tickets: 'listarChamados',
  get_ticket: 'obterChamado',
  draft_new_ticket: 'montarRascunho',
  draft_ticket_update: 'montarAtualizacao',
  transfer_to_analyst: 'transferirChamado',
};

function confidenceTone(c: number) {
  if (c >= 80) return { bar: 'bg-success', text: 'text-success-text', label: 'Alta' };
  if (c >= 60) return { bar: 'bg-warning', text: 'text-warning-text', label: 'Média' };
  return { bar: 'bg-destructive', text: 'text-danger-text', label: 'Baixa · transfere' };
}

const usd = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 });
const int = new Intl.NumberFormat('pt-BR');

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[5.5rem_1fr] gap-3 border-b border-dashed py-3.5 last:border-b-0">
      <h4 className="pt-0.5 text-[0.68rem] font-semibold tracking-wider text-ink-3 uppercase">{title}</h4>
      <div className="min-w-0 text-sm text-ink-2">{children}</div>
    </section>
  );
}

function Tag({ label, value, missing }: { label: string; value: string; missing?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-baseline gap-1 rounded-md border px-1.5 py-0.5 text-xs',
        missing ? 'border-dashed border-warning/50 bg-warning-soft text-warning-text' : 'bg-card text-ink',
      )}
    >
      <i className="text-[0.68rem] text-muted-foreground not-italic">{label}</i>
      <span className="truncate">{value}</span>
    </span>
  );
}

export function DecisionDetail({ decision, compact = false }: { decision: DecisionView; compact?: boolean }) {
  const tone = confidenceTone(decision.confidence);
  return (
    <div className="flex flex-col">
      <Section title="Entendi">
        <p className="leading-relaxed">{decision.understood}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Tag label="intenção" value={decision.intent} />
          {decision.entities.map((e) => (
            <Tag key={`${e.label}-${e.value}`} label={e.label} value={e.value} />
          ))}
          {decision.missing.map((m) => (
            <Tag key={m} label="falta" value={m} missing />
          ))}
        </div>
      </Section>

      <Section title="Decidi">
        <p className="font-medium text-ink">{decision.action}</p>
        {!compact && decision.discarded.length > 0 && (
          <ul className="mt-2 flex flex-col gap-1">
            {decision.discarded.map((d) => (
              <li key={d} className="flex gap-1.5 text-xs text-muted-foreground">
                <CircleSlashIcon className="mt-0.5 size-3 shrink-0" />
                Descartado: {d}
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Segurança">
        <div className="flex items-center gap-2.5">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle" role="meter" aria-valuenow={decision.confidence} aria-valuemin={0} aria-valuemax={100} aria-label="Segurança da decisão">
            <div className={cn('h-full rounded-full transition-[width] duration-500', tone.bar)} style={{ width: `${decision.confidence}%` }} />
          </div>
          <b className="font-data text-sm text-ink">{decision.confidence}%</b>
          <span className={cn('text-xs font-medium', tone.text)}>{tone.label}</span>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">Fonte: {SOURCE[decision.confidenceSource]}</p>
      </Section>

      {decision.rules.length > 0 && (
        <Section title="Por quê">
          <ul className="flex flex-col gap-2">
            {decision.rules.map((r) => (
              <li key={r.text} className="flex gap-2">
                <CheckIcon className="mt-1 size-3.5 shrink-0 text-success" />
                <span className="leading-relaxed">
                  {r.text}
                  <cite className="mt-0.5 block text-[0.7rem] text-ai-text not-italic">Regra: {r.rule}</cite>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!compact && decision.steps.length > 0 && (
        <Section title="Passos">
          <ol className="flex flex-col gap-2">
            {decision.steps.map((s, i) => (
              <li key={i} className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-0.5 rounded-md bg-desk px-2.5 py-2 text-xs">
                <code className="flex items-center gap-1 font-data font-medium text-ink">
                  {s.ok ? <CheckIcon className="size-3 text-success" /> : <XIcon className="size-3 text-destructive" />}
                  {TOOL_NAME[s.tool] ?? s.tool}
                </code>
                <time className="font-data text-muted-foreground">{int.format(s.ms)} ms</time>
                <span className="col-span-2 break-words text-muted-foreground">
                  {s.input} → <b className="font-medium text-ink">{s.output}</b>
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {decision.error && (
        <Section title="Erro">
          <p className="text-danger-text">{decision.error}</p>
        </Section>
      )}

      {!compact && (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[0.7rem] text-muted-foreground">
          <div>
            <dt className="sr-only">Tokens</dt>
            <dd className="font-data">{int.format(decision.tokensIn + decision.tokensOut)} tokens</dd>
          </div>
          <div>
            <dt className="sr-only">Custo</dt>
            <dd className="font-data">≈ {usd.format(decision.costUsd)}</dd>
          </div>
          <div>
            <dt className="sr-only">Tempo</dt>
            <dd className="font-data">{(decision.latencyMs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
