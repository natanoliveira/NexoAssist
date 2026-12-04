import type { ticketEvents, ticketsTable } from '../db/schema.ts';

type Ticket = typeof ticketsTable.$inferInsert;
type Event = typeof ticketEvents.$inferInsert;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function buildSeedTickets(now: Date): { tickets: Ticket[]; events: Event[] } {
  const at = (offsetMs: number) => new Date(now.getTime() + offsetMs);

  const tickets: Ticket[] = [
    {
      id: 'INC-20311', type: 'INC', category: 'Hardware', priority: 'medium', status: 'waiting_analyst',
      title: 'Notebook lento após atualização do Windows',
      description: 'Lentidão geral desde a última atualização do Windows. Reiniciar e rodar o diagnóstico da central não resolveu.',
      affected: 'me', requesterId: 'emp-ana', createdAt: at(-8 * DAY), updatedAt: at(-6 * DAY), dueAt: at(-2 * DAY),
    },
    {
      id: 'INC-20298', type: 'INC', category: 'Acesso', priority: 'medium', status: 'in_progress',
      title: 'Acesso à pasta Financeiro no SharePoint',
      description: 'Sem permissão para abrir a pasta Financeiro/Fechamento depois da troca de equipe.',
      affected: 'me', requesterId: 'emp-ana', createdAt: at(-3 * DAY), updatedAt: at(-1 * DAY), dueAt: at(2 * DAY),
    },
    {
      id: 'REQ-10442', type: 'REQ', category: 'Hardware', priority: 'low', status: 'approved',
      title: 'Segundo monitor para home office',
      description: 'Pedido de um segundo monitor para trabalho remoto, aprovado pela gestora.',
      affected: 'me', requesterId: 'emp-ana', createdAt: at(-9 * DAY), updatedAt: at(-7 * DAY), dueAt: at(1 * DAY),
    },
    {
      id: 'INC-20150', type: 'INC', category: 'Acesso', priority: 'medium', status: 'resolved',
      title: 'Senha do SAP bloqueada',
      description: 'Senha do SAP bloqueada após tentativas erradas.',
      affected: 'me', requesterId: 'emp-ana', createdAt: at(-5 * DAY), updatedAt: at(-4 * DAY), dueAt: at(-2 * DAY), resolvedAt: at(-4 * DAY),
    },
    {
      id: 'INC-19877', type: 'INC', category: 'E-mail', priority: 'low', status: 'closed',
      title: 'Outlook não sincroniza no celular',
      description: 'E-mails não chegam no aplicativo do celular.',
      affected: 'me', requesterId: 'emp-ana', createdAt: at(-95 * DAY), updatedAt: at(-93 * DAY), dueAt: at(-88 * DAY), resolvedAt: at(-93 * DAY),
    },
    {
      id: 'INC-20330', type: 'INC', category: 'Hardware', priority: 'medium', status: 'open',
      title: 'Impressora do 3º andar não imprime',
      description: 'Ninguém do 3º andar consegue imprimir desde a manhã; a fila trava.',
      affected: 'team', requesterId: 'emp-bruno', createdAt: at(-5 * HOUR), updatedAt: at(-5 * HOUR), dueAt: at(2 * DAY),
    },
    {
      id: 'INC-20101', type: 'INC', category: 'Rede e VPN', priority: 'high', status: 'resolved',
      title: 'VPN caindo a cada 10 minutos',
      description: 'Conexão da VPN cai com frequência em casa.',
      affected: 'me', requesterId: 'emp-bruno', createdAt: at(-12 * DAY), updatedAt: at(-10 * DAY), dueAt: at(-11 * DAY), resolvedAt: at(-10 * DAY),
    },
    {
      id: 'REQ-10460', type: 'REQ', category: 'Acesso', priority: 'high', status: 'open',
      title: 'Acesso ao módulo de vendas do SAP',
      description: 'Preciso do perfil de vendas no SAP para lançar um pedido de cliente hoje.',
      affected: 'me', requesterId: 'emp-carla', createdAt: at(-2 * HOUR), updatedAt: at(-2 * HOUR), dueAt: at(2 * HOUR),
    },
    {
      id: 'INC-20345', type: 'INC', category: 'Software', priority: 'medium', status: 'open',
      title: 'Teams sem áudio nas reuniões',
      description: 'O Teams não reconhece o headset; o áudio sai pelo alto-falante do notebook.',
      affected: 'me', requesterId: 'emp-diego', createdAt: at(-1 * DAY), updatedAt: at(-1 * DAY), dueAt: at(2 * DAY),
    },
  ];

  const events: Event[] = tickets.map((t) => ({
    ticketId: t.id,
    kind: 'created',
    body: 'Chamado aberto.',
    actor: t.requesterId,
    createdAt: t.createdAt ?? now,
  }));
  events.push(
    { ticketId: 'INC-20311', kind: 'status', body: 'Aguardando analista.', actor: 'service-desk', createdAt: at(-6 * DAY) },
    { ticketId: 'INC-20150', kind: 'status', body: 'Senha desbloqueada. Resolvido.', actor: 'ana-julia', createdAt: at(-4 * DAY) },
  );

  return { tickets, events };
}
