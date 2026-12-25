import { defineConfig } from 'drizzle-kit';

/** Только для drizzle-kit в разработке: создание миграций. К базе он не подключается. */
export default defineConfig({
  dialect: 'postgresql',
  schema: './apps/api/src/database/schema.ts',
  out: './apps/api/drizzle',
});
