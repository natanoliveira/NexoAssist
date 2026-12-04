import type { Ticket } from 'tickets/contracts';
import { Badge } from '@/components/ui/badge';
import { PRIORITY_LABEL, STATUS_LABEL } from '@/lib/format';
import { cn } from '@/lib/utils';

const PRIORITY_TONE: Record<Ticket['priority'], string> = {
  critical: 'bg-danger-soft text-danger-text',
  high: 'bg-danger-soft text-danger-text',
  medium: 'bg-warning-soft text-warning-text',
  low: 'bg-subtle text-ink-2',
};

export function PriorityBadge({ priority }: { priority: Ticket['priority'] }) {
  return (
    <Badge className={cn('gap-1.5', PRIORITY_TONE[priority])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {PRIORITY_LABEL[priority]}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: Ticket['status'] }) {
  const done = status === 'resolved' || status === 'closed';
  return (
    <Badge variant="outline" className={cn(done && 'border-success/30 bg-success-soft text-success-text')}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}
