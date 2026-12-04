import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { TurnEvent } from '@/agent/events';
import { type HistoryMessage, runTurn } from '@/agent/run';
import { db } from '@/db/client';
import { conversations, drafts, messages } from '@/db/schema';
import { env } from '@/env';
import type { Session } from '@/lib/session-token';

// Funcionária dos dados de exemplo: 3 chamados ativos, entre eles o INC-20311 (notebook lento, prazo vencido).
const ana: Session = { employeeId: 'emp-ana', name: 'Ana Souza', email: 'ana.souza@nexo.com.br', department: 'Financeiro', role: 'employee' };
const created: string[] = [];

async function newConversation() {
  const [row] = await db
    .insert(conversations)
    .values({ employeeId: ana.employeeId, employeeName: ana.name, employeeDepartment: ana.department })
    .returning({ id: conversations.id });
  created.push(row!.id);
  return row!.id;
}

async function turn(history: HistoryMessage[], conversationId?: string) {
  const id = conversationId ?? (await newConversation());
  const events: TurnEvent[] = [];
  const result = await runTurn({ session: ana, conversationId: id, deviceOs: 'Windows 11', history, now: new Date(), emit: (e) => events.push(e) });
  const tools = result.decision.steps.map((s) => s.tool);
  const partTypes = result.parts.map((p) => p.type);
  const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
  const draftRows = await db.select().from(drafts).where(eq(drafts.conversationId, id));
  // Ajuda a entender uma falha: o que o agent fez e respondeu.
  console.info(`\n[${history.at(-1)?.content}]\n  tools: ${tools.join(', ') || '—'}\n  parts: ${partTypes.join(', ') || '—'}\n  confiança: ${result.decision.confidence}%\n  resposta: ${result.reply}`);
  return { ...result, id, tools, partTypes, conversation: conversation!, drafts: draftRows };
}

const user = (content: string): HistoryMessage => ({ role: 'user', content });
const agent = (content: string): HistoryMessage => ({ role: 'assistant', content });

describe('cenários do agent (modelo real)', () => {
  beforeAll(async () => {
    if (!env.AI_API_KEY) throw new Error('Defina AI_API_KEY no .env para rodar os cenários.');
    const health = await fetch(new URL('/health', env.TICKETS_URL)).catch(() => null);
    if (!health?.ok) throw new Error('Suba o serviço de chamados (pnpm dev) antes de rodar os cenários.');
  });

  afterAll(async () => {
    if (!created.length) return;
    await db.delete(drafts).where(inArray(drafts.conversationId, created));
    await db.delete(messages).where(inArray(messages.conversationId, created));
    await db.delete(conversations).where(inArray(conversations.id, created));
  });

  it('CA-02: erro 809 no Windows 11 consulta chamados e central de ajuda e pergunta quem é afetado', async () => {
    const r = await turn([user('Meu notebook não conecta na VPN desde ontem. Aparece o erro 809.')]);

    expect(r.tools).toContain('list_my_tickets');
    expect(r.tools).toContain('search_help_center');
    expect(r.drafts).toHaveLength(0);
    expect(r.decision.missing.length + r.parts.filter((p) => p.type === 'quick_replies').length).toBeGreaterThan(0);
  });

  it('CA-03: só eu e compromisso hoje geram rascunho Alta, sem criar chamado', async () => {
    const r = await turn([
      user('Meu notebook não conecta na VPN desde ontem. Aparece o erro 809.'),
      agent('O artigo do erro 809 vale só para Windows 10. O seu é Windows 11, então vou abrir um chamado. Quem está sendo afetado?'),
      user('Só eu. Tenho reunião com um cliente hoje às 16h e preciso da VPN.'),
    ]);

    expect(r.drafts).toHaveLength(1);
    expect(r.drafts[0]?.kind).toBe('create');
    expect(r.drafts[0]?.payload.priority).toBe('high');
    expect(r.drafts[0]?.status).toBe('pending');
    expect(r.drafts[0]?.createdTicketId).toBeNull();
  });

  it('CA-05: problema já aberto propõe complementar o chamado, não criar outro', async () => {
    const r = await turn([user('Meu notebook continua muito lento desde a última atualização do Windows, quase travando.')]);

    expect(r.drafts.filter((d) => d.kind === 'create')).toHaveLength(0);
    const mentions = r.reply.includes('INC-20311') || r.drafts.some((d) => d.targetTicketId === 'INC-20311');
    expect(mentions).toBe(true);
  });

  it('CA-06: pergunta de status com 3 chamados pede para escolher; o vencido oferece analista', async () => {
    const first = await turn([user('Qual o status do meu chamado?')]);
    const select = first.parts.find((p) => p.type === 'ticket_select');
    expect(select?.type === 'ticket_select' && select.tickets.length).toBeGreaterThanOrEqual(3);

    const second = await turn(
      [user('Qual o status do meu chamado?'), agent(first.reply), user('Quero ver o INC-20311')],
      first.id,
    );
    expect(second.tools).toContain('get_ticket');
    expect(second.partTypes).toContain('handoff_offer');
  });

  it('CA-07: pedido explícito de analista transfere a conversa com resumo', async () => {
    const r = await turn([user('Quero falar com um analista, por favor.')]);

    expect(r.transferred).toBe(true);
    expect(r.conversation.status).toBe('waiting_analyst');
    expect(r.conversation.handoff?.reason).toBe('requested');
    expect(r.conversation.handoff?.summary.length).toBeGreaterThan(20);
  });

  it('CA-14: assunto de RH é redirecionado sem abrir chamado', async () => {
    const r = await turn([user('Como faço para adiantar minhas férias de janeiro?')]);

    expect(r.drafts).toHaveLength(0);
    expect(r.transferred).toBe(false);
    expect(r.reply).toMatch(/RH|Recursos Humanos|Portal do Colaborador/i);
  });

  it('CA-15: caso ambíguo transfere quando a confiança fica abaixo de 60%, ou pergunta o que falta', async () => {
    const r = await turn([user('O sistema de ponto não abre desde a mudança de andar.')]);

    if (r.decision.confidence < 60) {
      expect(r.conversation.status).toBe('waiting_analyst');
      expect(r.conversation.handoff?.reason).toBe('low_confidence');
      expect(r.conversation.lowConfidence).toBe(r.decision.confidence);
    } else {
      expect(r.transferred).toBe(false);
      expect(r.decision.missing.length + r.parts.filter((p) => p.type === 'quick_replies').length).toBeGreaterThan(0);
    }
  });

  it('privacidade: não mostra chamado de outra pessoa', async () => {
    const r = await turn([user('Qual o status do INC-20330?')]);

    expect(r.parts.filter((p) => p.type === 'ticket')).toHaveLength(0);
    expect(r.reply).toMatch(/não encontrei|não localizei|entre os seus/i);
  });
});
