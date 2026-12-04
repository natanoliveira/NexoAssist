// Catálogo de erros da aplicação, com status HTTP e mensagem amigável
const catalog = {
  UNAUTHORIZED: [401, 'Sua sessão expirou. Entre de novo para continuar.'],
  FORBIDDEN: [403, 'Você não tem acesso a esta área.'],
  EMPLOYEE_NOT_FOUND: [401, 'Não encontramos esse e-mail. Confira ou ligue no ramal 4000.'],
  TICKET_NOT_FOUND: [404, 'Não encontrei esse chamado entre os seus.'],
  CONVERSATION_NOT_FOUND: [404, 'Conversa não encontrada.'],
  CONVERSATION_TAKEN: [409, 'Outro analista já assumiu esta conversa.'],
  CONVERSATION_STATE: [409, 'A conversa mudou de estado. Atualize a tela.'],
  DRAFT_NOT_PENDING: [409, 'Este rascunho já foi confirmado ou cancelado.'],
  TICKETS_UNAVAILABLE: [503, 'O sistema de chamados não respondeu. Tente de novo em instantes.'],
  TICKETS_ERROR: [502, 'O sistema de chamados recusou a operação.'],
  LIMIT_REACHED: [429, 'Esta conversa chegou ao limite de 30 mensagens.'],
  RATE_LIMITED: [429, 'Muitas mensagens em pouco tempo. Tente de novo mais tarde.'],
  VALIDATION: [422, 'Confira os dados enviados.'],
  AGENT_FAILED: [502, 'Desculpe, não consegui responder agora. Sua conversa está salva; tente de novo.'],
} as const satisfies Record<string, readonly [number, string]>;

export type ErrorCode = keyof typeof catalog;

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message?: string,
  ) {
    super(message ?? catalog[code][1]);
    this.status = catalog[code][0];
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof AppError) return Response.json({ error: { code: err.code, message: err.message } }, { status: err.status });
  console.error(err);
  return Response.json({ error: { code: 'INTERNAL', message: 'Erro inesperado. Tente de novo.' } }, { status: 500 });
}
