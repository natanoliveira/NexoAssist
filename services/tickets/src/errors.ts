import type { ContentfulStatusCode } from 'hono/utils/http-status';

const catalog = {
  UNAUTHORIZED: [401, 'Token de serviço inválido.'],
  EMPLOYEE_REQUIRED: [400, 'Cabeçalho X-Employee-Id ausente.'],
  FORBIDDEN: [403, 'Operação permitida apenas a analistas.'],
  NOT_FOUND: [404, 'Registro não encontrado.'],
  VALIDATION: [422, 'Dados inválidos.'],
  NOT_REOPENABLE: [409, 'Só chamados resolvidos podem ser reabertos.'],
  UNAVAILABLE: [503, 'Sistema de chamados indisponível no momento.'],
} as const satisfies Record<string, readonly [ContentfulStatusCode, string]>;

export type ErrorCode = keyof typeof catalog;

export class AppError extends Error {
  readonly status: ContentfulStatusCode;

  constructor(
    readonly code: ErrorCode,
    message?: string,
  ) {
    super(message ?? catalog[code][1]);
    this.status = catalog[code][0];
  }
}
