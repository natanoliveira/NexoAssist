import { AlertTriangleIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { PriorityBadge, StatusBadge } from '@/components/chat/ticket-badges';
import type { ConsoleDetail } from '@/lib/console';
import { formatAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

export function EmployeeTickets({ detail }: { detail: ConsoleDetail }) {
  const { list, error } = detail.tickets;
  const now = new Date();
  const open = list.filter((t) => t.status !== 'resolved' && t.status !== 'closed');
  const ordered = [...list].sort((a, b) => Number(b.id === detail.ticketId) - Number(a.id === detail.ticketId));
  const firstName = detail.employee.name.split(' ')[0];

  return (
    <aside className="hidden w-72 shrink-0 flex-col border-l bg-card 2xl:flex" aria-label={`Chamados de ${firstName}`}>
      <header className="border-b px-4 py-4">
        <h3 className="font-heading text-sm font-semibold text-ink">Chamados de {firstName}</h3>
        <p className="text-xs text-muted-foreground">
          {open.length} abertos · {list.length - open.length} encerrados
        </p>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3">
        {error && (
          <Alert>
            <AlertTriangleIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {!error && list.length === 0 && <p className="px-1 py-6 text-center text-xs text-muted-foreground">Nenhum chamado.</p>}
        {ordered.map((t) => (
          <article key={t.id} className={cn('flex flex-col gap-1.5 rounded-lg border p-3', t.id === detail.ticketId && 'border-brand/40 bg-brand-soft/40')}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-data text-xs font-medium text-brand-text">{t.id}</span>
              <StatusBadge status={t.status} />
            </div>
            <p className="text-sm leading-snug font-medium text-ink">{t.title}</p>
            <div className="flex flex-wrap items-center gap-2 text-[0.7rem] text-muted-foreground">
              <PriorityBadge priority={t.priority} />
              <span>{t.category}</span>
              {t.overdue && <span className="font-medium text-danger-text">prazo vencido</span>}
            </div>
            <p className="text-[0.7rem] text-muted-foreground">Atualizado {formatAgo(new Date(t.updatedAt), now)}</p>
          </article>
        ))}
      </div>
    </aside>
  );
}
