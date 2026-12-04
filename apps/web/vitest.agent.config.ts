import { defineConfig } from 'vitest/config';
import base from './vitest.config';

// Cenários com o modelo real: rodam só sob demanda (pnpm test:agent), pois custam chamadas à API.
// Spread em vez de mergeConfig, que somaria o include dos testes unitários.
export default defineConfig({
  ...base,
  test: { ...base.test, include: ['test/**/*.scenario.ts'], testTimeout: 120_000, hookTimeout: 30_000 },
});
