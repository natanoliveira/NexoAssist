import { cn } from '@/lib/utils';

export function Signature({ className }: { className?: string }) {
  return (
    <p className={cn('text-xs text-subtle', className)}>
      Desenvolvido por <span className="font-medium text-ink-3">Natan Sousa Tech</span>
    </p>
  );
}
