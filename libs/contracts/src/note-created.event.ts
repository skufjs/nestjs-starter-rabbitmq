import { z } from 'zod';

/** Событие «заметка создана». Сервис api сообщает о ней и ответа не ждёт. */
export const NOTE_CREATED = 'note.created';

export const noteCreatedSchema = z.object({
  noteId: z.uuid(),
  text: z.string().min(1),
  createdAt: z.iso.datetime(),
});
export type NoteCreated = z.infer<typeof noteCreatedSchema>;

/** Обёртка, в которой событие приходит из outbox. id не меняется при повторной отправке. */
export const noteCreatedEnvelopeSchema = z.object({
  id: z.string().min(1),
  topic: z.string(),
  payload: noteCreatedSchema,
});
export type NoteCreatedEnvelope = z.infer<typeof noteCreatedEnvelopeSchema>;
