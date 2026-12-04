import type { Category, Ticket } from 'tickets/contracts';

const STOPWORDS = new Set(
  'a o as os um uma de da do das dos em no na nos nas para por com sem que nao meu minha esta estou ele ela isso desde quando como mais muito pra ao aos e ou se ja tem ter foi ser'.split(' '),
);
const MIN_SIMILARITY = 0.2;

export function keywords(text: string): Set<string> {
  const words = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => (w.length >= 3 || /\d/.test(w)) && !STOPWORDS.has(w));
  return new Set(words);
}

function similarity(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  const shared = [...a].filter((w) => b.has(w)).length;
  return shared / (a.size + b.size - shared);
}

export type DuplicateMatch = { ticket: Ticket; similarity: number };

// Candidato a duplicado: mesmo assunto em um chamado ainda ativo. O agent confirma com o funcionário antes de atualizar.
export function findDuplicate(candidate: { category: Category; text: string }, active: Ticket[]): DuplicateMatch | null {
  const words = keywords(candidate.text);
  let best: DuplicateMatch | null = null;
  for (const ticket of active) {
    if (ticket.category !== candidate.category || ticket.status === 'resolved' || ticket.status === 'closed') continue;
    const score = similarity(words, keywords(`${ticket.title} ${ticket.description}`));
    if (score >= MIN_SIMILARITY && (!best || score > best.similarity)) best = { ticket, similarity: Math.round(score * 100) / 100 };
  }
  return best;
}
