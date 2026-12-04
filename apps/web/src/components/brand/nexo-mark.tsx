import { useId } from 'react';
import { cn } from '@/lib/utils';

// Símbolo "Elo": dois elos de corrente encaixados, o vínculo entre quem pede e quem resolve.
// O primeiro elo usa a cor do texto; o segundo, a cor de destaque. No cruzamento de cima o
// primeiro passa por cima (cópia recortada), o que dá a leitura de elos entrelaçados.
const LINK = { width: 16, height: 10, rx: 5, strokeWidth: 3.4 } as const;
const FIRST = { x: 3.9, y: 8.15, transform: 'rotate(35 11.9 13.15)' } as const;
const SECOND = { x: 12.1, y: 13.85, transform: 'rotate(35 20.1 18.85)' } as const;
const CROSS = { cx: 18.6, cy: 12.2, r: 4.4 } as const;

export function NexoMark({ className, accent = 'var(--brand)' }: { className?: string; accent?: string }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn('size-4', className)}>
      <clipPath id={clip}>
        <circle {...CROSS} />
      </clipPath>
      <rect {...FIRST} {...LINK} stroke="currentColor" />
      <rect {...SECOND} {...LINK} stroke={accent} />
      {/* O recorte fica no <g>: no próprio <rect> ele herdaria a rotação do elo. */}
      <g clipPath={`url(#${clip})`}>
        <rect {...FIRST} {...LINK} stroke="currentColor" />
      </g>
    </svg>
  );
}

// Mesmo desenho em SVG puro, para ícone de app e imagem de compartilhamento.
export function markSvg(first: string, second: string, size = 32): string {
  const rect = (r: { x: number; y: number; transform: string }, color: string) =>
    `<rect x="${r.x}" y="${r.y}" width="${LINK.width}" height="${LINK.height}" rx="${LINK.rx}" transform="${r.transform}" stroke="${color}" stroke-width="${LINK.strokeWidth}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32" fill="none"><clipPath id="x"><circle cx="${CROSS.cx}" cy="${CROSS.cy}" r="${CROSS.r}"/></clipPath>${rect(FIRST, first)}${rect(SECOND, second)}<g clip-path="url(#x)">${rect(FIRST, first)}</g></svg>`;
}
