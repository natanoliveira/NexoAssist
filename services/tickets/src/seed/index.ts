import { sql } from 'drizzle-orm';
import { db, sqlClient } from '../db/client.ts';
import { employees, kbArticles, ticketEvents, ticketsTable } from '../db/schema.ts';
import { seedArticles } from './articles.ts';
import { seedEmployees } from './employees.ts';
import { buildSeedTickets } from './tickets.ts';

// Recria os dados do zero: as datas são relativas a "agora" para que sempre existam chamados vencidos e resolvidos recentemente.
const { tickets, events } = buildSeedTickets(new Date());

await db.transaction(async (tx) => {
  await tx.execute(sql`TRUNCATE tickets.ticket_events, tickets.tickets, tickets.kb_articles, tickets.employees RESTART IDENTITY CASCADE`);
  await tx.insert(employees).values(seedEmployees);
  await tx.insert(kbArticles).values(seedArticles);
  await tx.insert(ticketsTable).values(tickets);
  await tx.insert(ticketEvents).values(events);
});

console.log(`seed: ${seedEmployees.length} funcionários, ${seedArticles.length} artigos, ${tickets.length} chamados`);
await sqlClient.end();
