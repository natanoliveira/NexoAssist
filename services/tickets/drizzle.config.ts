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
  schemaFilter: ['tickets'],
  migrations: { schema: 'tickets', table: '__migrations' },
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
