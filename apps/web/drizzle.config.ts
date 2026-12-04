import { defineConfig } from 'drizzle-kit';

try {
  process.loadEnvFile('../../.env');
} catch {
  // No deploy as variáveis já vêm do ambiente.
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  casing: 'snake_case',
  schemaFilter: ['assist'],
  migrations: { schema: 'assist', table: '__migrations' },
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
