import { Fragment, type ReactNode } from 'react';

// O agent escreve texto simples com **negrito** e listas curtas; não vale uma biblioteca de markdown.
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\b(?:INC|REQ|KB)-\d+\b)/g).map((piece, i) => {
    if (piece.startsWith('**')) return <strong key={i} className="font-semibold text-ink">{piece.slice(2, -2)}</strong>;
    if (/^(INC|REQ|KB)-\d+$/.test(piece)) return <span key={i} className="font-data text-[0.92em] font-medium text-ink">{piece}</span>;
    return <Fragment key={i}>{piece}</Fragment>;
  });
}

export function RichText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-2.5 leading-relaxed text-ink-2">
      {text
        .trim()
        .split(/\n{2,}/)
        .map((block, i) => {
          const lines = block.split('\n');
          const ordered = lines.every((l) => /^\d+[.)]\s/.test(l));
          if (ordered || lines.every((l) => /^[-*•]\s/.test(l))) {
            const List = ordered ? 'ol' : 'ul';
            return (
              <List key={i} className={ordered ? 'list-decimal pl-5' : 'list-disc pl-5'}>
                {lines.map((l, j) => (
                  <li key={j} className="pl-1">{inline(l.replace(/^(\d+[.)]|[-*•])\s/, ''))}</li>
                ))}
              </List>
            );
          }
          return <p key={i} className="whitespace-pre-line">{inline(block)}</p>;
        })}
    </div>
  );
}
