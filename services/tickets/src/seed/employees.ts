import type { employees } from '../db/schema.ts';

export const seedEmployees: (typeof employees.$inferInsert)[] = [
  { id: 'emp-ana', email: 'ana.souza@nexo.com.br', name: 'Ana Souza', department: 'Financeiro', deviceOs: 'Windows 11' },
  { id: 'emp-bruno', email: 'bruno.tavares@nexo.com.br', name: 'Bruno Tavares', department: 'Operações', deviceOs: 'Windows 10' },
  { id: 'emp-carla', email: 'carla.mendes@nexo.com.br', name: 'Carla Mendes', department: 'Comercial', deviceOs: 'macOS 15' },
  { id: 'emp-diego', email: 'diego.ramos@nexo.com.br', name: 'Diego Ramos', department: 'Marketing', deviceOs: 'Windows 11' },
  { id: 'ana-rafael', email: 'rafael.lima@nexo.com.br', name: 'Rafael Lima', department: 'Suporte N2', role: 'analyst' },
  { id: 'ana-julia', email: 'julia.costa@nexo.com.br', name: 'Júlia Costa', department: 'Suporte N1', role: 'analyst' },
];
