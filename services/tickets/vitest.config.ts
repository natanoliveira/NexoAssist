import { defineConfig } from 'vitest/config';

try {
  process.loadEnvFile('../../.env');
} catch {
  // No CI as variáveis já vêm do ambiente.
}

export default defineConfig({
  test: { env: { TICKETS_FAILURE_RATE: '0' }, fileParallelism: false },
});
