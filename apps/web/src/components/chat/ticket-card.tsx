import { AlertTriangleIcon } from 'lucide-react';
import type { Ticket } from 'tickets/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatAgo, formatDue } from '@/lib/format';
import { PriorityBadge, StatusBadge } from './ticket-badges';

export function TicketCard({ ticket, now }: { ticket: Ticket; now: Date }) {
  return (
    <Card size="sm" className="max-w-xl">
      <CardHeader className="gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <span className="font-data text-xs font-medium text-brand-text">{ticket.id}</span>
          <StatusBadge status={ticket.status} />
        </div>
        <CardTitle className="text-[0.95rem] leading-snug">{ticket.title}</CardTitle>
        <CardDescription>
          {ticket.type} · {ticket.category} · atualizado {formatAgo(new Date(ticket.updatedAt), now)}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
        <PriorityBadge priority={ticket.priority} />
        {ticket.overdue ? (
          <span className="inline-flex items-center gap-1 font-medium text-danger-text">
            <AlertTriangleIcon className="size-3.5" aria-hidden />
            Prazo vencido
          </span>
        ) : (
          ticket.status !== 'resolved' && ticket.status !== 'closed' && <span>Resposta até {formatDue(new Date(ticket.dueAt), now)}</span>
        )}
      </CardContent>
    </Card>
  );
}
