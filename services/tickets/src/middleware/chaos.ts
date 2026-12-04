import { createMiddleware } from 'hono/factory';
import { AppError } from '../errors.ts';

// Simula o sistema legado que fica indisponível por alguns segundos.
export const chaos = (failureRate: number, random: () => number = Math.random) =>
  createMiddleware(async (_c, next) => {
    if (failureRate > 0 && random() < failureRate) throw new AppError('UNAVAILABLE');
    await next();
  });
