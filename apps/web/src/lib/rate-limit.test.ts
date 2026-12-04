import { like } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { db } from '@/db/client';
import { usage } from '@/db/schema';
import { limitLogin } from './rate-limit';

const ip = 'teste-rate-limit';
const cleanup = () => db.delete(usage).where(like(usage.key, `%${ip}%`));

describe('limite de uso', () => {
  afterAll(cleanup);

  it('bloqueia o login depois de 20 tentativas na mesma hora', async () => {
    await cleanup();
    const now = new Date('2026-12-04T13:00:00Z');
    for (let i = 0; i < 20; i++) await limitLogin(ip, now);

    await expect(limitLogin(ip, now)).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    await expect(limitLogin(ip, new Date('2026-12-04T14:00:00Z'))).resolves.toBeUndefined();
  });
});
