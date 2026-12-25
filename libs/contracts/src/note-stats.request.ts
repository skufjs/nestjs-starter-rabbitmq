import { z } from 'zod';

/** Запрос «сколько слов в заметке». Сервис api ждёт ответа от consumer. */
export const NOTE_STATS = 'note.stats';

export const noteStatsRequestSchema = z.object({ noteId: z.uuid() });
export type NoteStatsRequest = z.infer<typeof noteStatsRequestSchema>;

export const noteStatsSchema = z.object({
  noteId: z.uuid(),
  words: z.number().int(),
});
export type NoteStats = z.infer<typeof noteStatsSchema>;
