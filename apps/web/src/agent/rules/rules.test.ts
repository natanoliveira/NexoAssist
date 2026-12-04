import { describe, expect, it } from 'vitest';
import type { Ticket } from 'tickets/contracts';
import { findDuplicate } from './duplicate';
import { chooseSupportLevel, decideHandoff } from './handoff';
import { classifyPriority } from './priority';
import { canReopen } from './reopen';
import { calculateDueAt, isOverdue } from './sla';

// Horários em Brasília (UTC-3). Dezembro de 2026: dia 2 é quarta, dia 4 sexta, dia 5 sábado, dia 7 segunda.
const brt = (iso: string) => new Date(`${iso}-03:00`);

describe('prioridade', () => {
  const base = { type: 'INC', affected: 'me', blocksWork: false, sameDayCommitment: false } as const;

  it('é Crítica quando algo parou para uma equipe', () => {
    expect(classifyPriority({ ...base, affected: 'team', blocksWork: true }).priority).toBe('critical');
  });
  it('é Alta quando há compromisso no mesmo dia', () => {
    expect(classifyPriority({ ...base, sameDayCommitment: true }).priority).toBe('high');
  });
  it('é Alta quando impede uma pessoa de trabalhar', () => {
    expect(classifyPriority({ ...base, blocksWork: true }).priority).toBe('high');
  });
  it('é Média quando atrapalha mas há alternativa', () => {
    expect(classifyPriority(base).priority).toBe('medium');
  });
  it('é Média quando a equipe é afetada mas nada parou', () => {
    expect(classifyPriority({ ...base, affected: 'team' }).priority).toBe('medium');
  });
  it('é Baixa para pedido sem urgência', () => {
    expect(classifyPriority({ ...base, type: 'REQ' }).priority).toBe('low');
  });
  it('é Alta para pedido com compromisso hoje', () => {
    expect(classifyPriority({ ...base, type: 'REQ', sameDayCommitment: true }).priority).toBe('high');
  });
});

describe('prazos', () => {
  it('Alta: 4 horas úteis no mesmo dia', () => {
    expect(calculateDueAt('high', brt('2026-12-03T09:43'))).toEqual(brt('2026-12-03T13:43'));
  });
  it('Alta: atravessa o fim de semana', () => {
    expect(calculateDueAt('high', brt('2026-12-04T16:00'))).toEqual(brt('2026-12-07T10:00'));
  });
  it('Alta: aberta no sábado começa a contar na segunda às 8h', () => {
    expect(calculateDueAt('high', brt('2026-12-05T11:00'))).toEqual(brt('2026-12-07T12:00'));
  });
  it('Alta: aberta antes das 8h começa a contar às 8h', () => {
    expect(calculateDueAt('high', brt('2026-12-03T06:30'))).toEqual(brt('2026-12-03T12:00'));
  });
  it('Média: 3 dias úteis', () => {
    expect(calculateDueAt('medium', brt('2026-12-02T10:00'))).toEqual(brt('2026-12-07T10:00'));
  });
  it('Baixa: 5 dias úteis', () => {
    expect(calculateDueAt('low', brt('2026-12-02T10:00'))).toEqual(brt('2026-12-09T10:00'));
  });
  it('Crítica: 1 hora corrida, inclusive de madrugada', () => {
    expect(calculateDueAt('critical', brt('2026-12-05T03:00'))).toEqual(brt('2026-12-05T04:00'));
  });
  it('vence quando o prazo já passou', () => {
    expect(isOverdue(brt('2026-12-03T10:00'), brt('2026-12-03T10:01'))).toBe(true);
    expect(isOverdue(brt('2026-12-03T10:00'), brt('2026-12-03T10:00'))).toBe(false);
  });
});

describe('reabertura', () => {
  const now = brt('2026-12-10T10:00');
  it('permite reabrir resolvido há até 7 dias', () => {
    expect(canReopen({ status: 'resolved', resolvedAt: brt('2026-12-03T10:00').toISOString() }, now)).toBe(true);
  });
  it('não permite depois de 7 dias', () => {
    expect(canReopen({ status: 'resolved', resolvedAt: brt('2026-12-03T09:59').toISOString() }, now)).toBe(false);
  });
  it('não se aplica a chamado ainda aberto', () => {
    expect(canReopen({ status: 'open', resolvedAt: null }, now)).toBe(false);
  });
});

describe('duplicidade', () => {
  const ticket = (over: Partial<Ticket>): Ticket => ({
    id: 'INC-1', type: 'INC', category: 'Rede e VPN', priority: 'high', status: 'open', title: '', description: '',
    affected: 'me', requesterId: 'emp-ana', supportLevel: null, createdAt: '', updatedAt: '', dueAt: '', resolvedAt: null, overdue: false,
    ...over,
  });
  const vpn = ticket({ id: 'INC-1', title: 'VPN não conecta', description: 'Erro 809 ao conectar na VPN de casa.' });

  it('encontra chamado aberto sobre o mesmo problema', () => {
    const match = findDuplicate({ category: 'Rede e VPN', text: 'Minha VPN não conecta, dá erro 809' }, [vpn]);
    expect(match?.ticket.id).toBe('INC-1');
  });
  it('ignora categoria diferente', () => {
    expect(findDuplicate({ category: 'Hardware', text: 'VPN não conecta erro 809' }, [vpn])).toBeNull();
  });
  it('ignora chamado resolvido', () => {
    expect(findDuplicate({ category: 'Rede e VPN', text: 'VPN não conecta erro 809' }, [{ ...vpn, status: 'resolved' }])).toBeNull();
  });
  it('ignora assunto diferente na mesma categoria', () => {
    expect(findDuplicate({ category: 'Rede e VPN', text: 'Wi-Fi do terceiro andar muito lento' }, [vpn])).toBeNull();
  });
});

describe('transferência', () => {
  const base = { userAsked: false, overdue: false, confidence: 90 };
  it('transfere quando o funcionário pede', () => {
    expect(decideHandoff({ ...base, userAsked: true })).toEqual({ action: 'transfer', reason: 'requested' });
  });
  it('transfere casos críticos', () => {
    expect(decideHandoff({ ...base, priority: 'critical' })).toEqual({ action: 'transfer', reason: 'critical' });
  });
  it('transfere quando a confiança fica abaixo de 60%', () => {
    expect(decideHandoff({ ...base, confidence: 59 }).reason).toBe('low_confidence');
    expect(decideHandoff({ ...base, confidence: 60 }).action).toBe('none');
  });
  it('oferece um analista quando o chamado está vencido', () => {
    expect(decideHandoff({ ...base, overdue: true })).toEqual({ action: 'offer', reason: 'overdue' });
  });
  it('escolhe N2 para crítico, vencido ou central de ajuda já tentada', () => {
    expect(chooseSupportLevel({ priority: 'critical', overdue: false, kbTried: false })).toBe('N2');
    expect(chooseSupportLevel({ overdue: true, kbTried: false })).toBe('N2');
    expect(chooseSupportLevel({ priority: 'medium', overdue: false, kbTried: true })).toBe('N2');
    expect(chooseSupportLevel({ priority: 'medium', overdue: false, kbTried: false })).toBe('N1');
  });
});
