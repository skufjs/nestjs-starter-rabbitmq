import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Таблицы сервиса api. После правки: make migration-generate APP=api NAME=... и make migrate */
export const notes = pgTable('notes', {
  id: uuid().primaryKey().defaultRandom(),
  text: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
