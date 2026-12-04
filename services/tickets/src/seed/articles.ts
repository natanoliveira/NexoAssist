import type { kbArticles } from '../db/schema.ts';

export const seedArticles: (typeof kbArticles.$inferInsert)[] = [
  {
    id: 'KB-001',
    title: 'Horário de atendimento do service desk',
    tags: 'horário plantão atendimento',
    body: 'O service desk atende de segunda a sexta, das 8h às 18h. Chamados críticos têm plantão 24 horas, todos os dias.',
  },
  {
    id: 'KB-004',
    title: 'Notebook lento: diagnóstico rápido',
    tags: 'lento lentidão travando desempenho notebook computador',
    body: 'Reinicie o computador e rode o Diagnóstico Nexo pelo Portal de Softwares. Se a lentidão continuar depois de uma atualização do Windows, abra um chamado informando quando começou.',
  },
  {
    id: 'KB-007',
    title: 'Outlook não sincroniza no celular',
    tags: 'outlook email e-mail celular sincronizar',
    body: 'Remova a conta do aplicativo Outlook, reinstale o aplicativo e entre de novo com o e-mail corporativo. A sincronização volta em até 15 minutos.',
  },
  {
    id: 'KB-009',
    title: 'Trocar ou redefinir a senha da rede',
    tags: 'senha bloqueada expirada redefinir rede login',
    body: 'Acesse senha.nexo.com.br, informe o e-mail corporativo e siga o código enviado por SMS. A nova senha vale para rede, e-mail e VPN em até 5 minutos. Senhas de sistemas como o SAP são redefinidas por chamado.',
  },
  {
    id: 'KB-012',
    title: 'VPN com erro 809',
    tags: 'vpn erro 809 conexão conectar remoto',
    body: 'Reinstale o cliente de VPN pelo Portal de Softwares e reinicie o computador. Vale apenas para Windows 10; no Windows 11, abra um chamado.',
  },
  {
    id: 'KB-015',
    title: 'Wi-Fi para visitantes',
    tags: 'wifi wi-fi internet visitante convidado rede sem fio',
    body: 'A rede Nexo-Visitantes gera uma senha diária, exibida nas recepções. Para o notebook corporativo, use sempre a rede Nexo-Corp, que conecta automaticamente.',
  },
  {
    id: 'KB-018',
    title: 'Impressora não imprime',
    tags: 'impressora imprimir impressão fila papel',
    body: 'Confira se a impressora do andar aparece como padrão e limpe a fila de impressão em Configurações › Impressoras. Se outras pessoas também não conseguem imprimir, abra um chamado.',
  },
  {
    id: 'KB-021',
    title: 'Instalar programas pelo Portal de Softwares',
    tags: 'instalar programa software aplicativo portal licença',
    body: 'Os programas homologados ficam no Portal de Softwares, com instalação em um clique. Programas fora do portal ou que exigem licença são pedidos por requisição.',
  },
];
