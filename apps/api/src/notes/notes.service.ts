import { NOTE_CREATED, noteCreatedSchema } from '@app/contracts';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Outbox } from '@nestjs/outbox';
import type { Database } from '../database/database.js';
import { notes } from '../database/schema.js';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class NotesService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly outbox: Outbox<Transaction>,
  ) {}

  /** Заметка и событие о ней сохраняются в одной транзакции: либо обе, либо ни одной. */
  async create(text: string) {
    const note = await this.db.transaction(async (tx) => {
      const [created] = await tx.insert(notes).values({ text }).returning();
      const event = noteCreatedSchema.parse({
        noteId: created.id,
        text: created.text,
        createdAt: created.createdAt.toISOString(),
      });
      await this.outbox.add(tx, { topic: NOTE_CREATED, key: created.id, payload: event });
      return created;
    });
    // Отправить сразу, а не при следующей проверке раз в секунду
    this.outbox.notify();
    return note;
  }
}
