import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/db/client';
import { conversations, messages } from '@/db/schema';
import { closeConversation, listConversations, releaseConversation, replyAsAnalyst, takeConversation } from './console';
import { currentConversation } from './conversation';

const employee = { employeeId: 'emp-teste-console', name: 'Teste Console', department: 'QA' };
const rafael = { employeeId: 'ana-rafael', name: 'Rafael Lima' };
const julia = { employeeId: 'ana-julia', name: 'Júlia Castro' };

async function cleanup() {
  const ids = (await db.select({ id: conversations.id }).from(conversations).where(eq(conversations.employeeId, employee.employeeId))).map((r) => r.id);
  if (!ids.length) return;
  await db.delete(messages).where(inArray(messages.conversationId, ids));
  await db.delete(conversations).where(inArray(conversations.id, ids));
}

async function waitingConversation() {
  const [row] = await db
    .insert(conversations)
    .values({ employeeId: employee.employeeId, employeeName: employee.name, employeeDepartment: employee.department, status: 'waiting_analyst', supportLevel: 'N1' })
    .returning();
  return row!;
}

const status = async (id: string) => (await db.select().from(conversations).where(eq(conversations.id, id)))[0]!;

describe('console do analista', () => {
  beforeEach(cleanup);
  afterAll(cleanup);

  it('deixa só um analista assumir quando dois tentam ao mesmo tempo', async () => {
    const c = await waitingConversation();
    const results = await Promise.allSettled([takeConversation(rafael, c.id), takeConversation(julia, c.id)]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected');
    expect(rejected?.status === 'rejected' && rejected.reason.code).toBe('CONVERSATION_TAKEN');
    expect((await status(c.id)).status).toBe('with_analyst');
  });

  it('recusa resposta de quem não assumiu a conversa', async () => {
    const c = await waitingConversation();
    await takeConversation(rafael, c.id);

    await expect(replyAsAnalyst(julia, c.id, 'Oi')).rejects.toMatchObject({ code: 'CONVERSATION_TAKEN' });
    await expect(replyAsAnalyst(rafael, c.id, 'Oi, aqui é o Rafael.')).resolves.toBeUndefined();
  });

  it('devolve ao agent e limpa o analista', async () => {
    const c = await waitingConversation();
    await takeConversation(rafael, c.id);
    await releaseConversation(rafael, c.id);

    const after = await status(c.id);
    expect(after.status).toBe('agent');
    expect(after.analystId).toBeNull();
  });

  it('encerra a conversa e a próxima visita abre uma nova', async () => {
    const c = await waitingConversation();
    await takeConversation(rafael, c.id);
    await closeConversation(rafael, c.id);

    expect((await status(c.id)).status).toBe('closed');
    expect((await currentConversation({ ...employee, name: employee.name })).id).not.toBe(c.id);
  });

  it('não deixa outro analista encerrar a conversa assumida', async () => {
    const c = await waitingConversation();
    await takeConversation(rafael, c.id);

    await expect(closeConversation(julia, c.id)).rejects.toMatchObject({ code: 'CONVERSATION_TAKEN' });
  });

  it('lista primeiro quem espera atendimento e filtra as minhas', async () => {
    const waiting = await waitingConversation();
    const mine = await waitingConversation();
    await takeConversation(rafael, mine.id);

    const all = await listConversations(rafael, 'all');
    const ours = all.filter((c) => c.employeeId === employee.employeeId).map((c) => c.id);
    expect(ours).toEqual([waiting.id, mine.id]);
    expect((await listConversations(rafael, 'mine')).map((c) => c.id)).toContain(mine.id);
    expect((await listConversations(julia, 'mine')).map((c) => c.id)).not.toContain(mine.id);
  });
});
