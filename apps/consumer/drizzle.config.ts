import { defineConfig } from 'drizzle-kit';

/** Только для drizzle-kit в разработке: создание миграций. К базе он не подключается. */
export default defineConfig({
  dialect: 'postgresql',
  schema: './apps/consumer/src/database/schema.ts',
  out: './apps/consumer/drizzle',
});
