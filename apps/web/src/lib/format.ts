// Formatação no horário de Brasília, conforme o guia de estilo (13h43, 04/12).
const tz = 'America/Sao_Paulo';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' });
const hm = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dm = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, day: '2-digit', month: '2-digit' });
const wd = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, weekday: 'short' });

export function formatHour(date: Date): string {
  const [h, m] = hm.format(date).split(':');
  return m === '00' ? `${h}h` : `${h}h${m}`;
}

export function formatDue(date: Date, now: Date): string {
  if (dayKey.format(date) === dayKey.format(now)) return `hoje às ${formatHour(date)}`;
  const tomorrow = new Date(now.getTime() + 86_400_000);
  if (dayKey.format(date) === dayKey.format(tomorrow)) return `amanhã às ${formatHour(date)}`;
  return `${wd.format(date).replace('.', '')}, ${dm.format(date)} às ${formatHour(date)}`;
}

export function formatAgo(date: Date, now: Date): string {
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'há 1 dia' : `há ${days} dias`;
}

export const PRIORITY_LABEL = { critical: 'Crítica', high: 'Alta', medium: 'Média', low: 'Baixa' } as const;
export const STATUS_LABEL = {
  open: 'Aberto',
  waiting_analyst: 'Aguardando analista',
  in_progress: 'Em andamento',
  approved: 'Aprovado',
  resolved: 'Resolvido',
  closed: 'Encerrado',
} as const;
