import { integer, pgTable, uuid } from 'drizzle-orm/pg-core';

/** Таблицы сервиса consumer. После правки: make migration-generate APP=consumer NAME=... и make migrate */
export const noteStats = pgTable('note_stats', {
  // Одна строка на заметку: первичный ключ защищает от повторной обработки события
  noteId: uuid('note_id').primaryKey(),
  words: integer().notNull(),
});
