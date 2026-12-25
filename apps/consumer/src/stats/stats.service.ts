import type { NoteCreated, NoteStats } from '@app/contracts';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { noteStats } from '../database/schema.js';

@Injectable()
export class StatsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * RabbitMQ может доставить событие дважды. Поэтому вставляем одним запросом,
   * который при повторе ничего не делает. false — событие уже обработано.
   */
  async countWords({ noteId, text }: NoteCreated): Promise<boolean> {
    const words = text.trim().split(/\s+/).length;
    const created = await this.db
      .insert(noteStats)
      .values({ noteId, words })
      .onConflictDoNothing({ target: noteStats.noteId })
      .returning({ noteId: noteStats.noteId });
    return created.length === 1;
  }

  async find(noteId: string): Promise<NoteStats | null> {
    const [stats] = await this.db.select().from(noteStats).where(eq(noteStats.noteId, noteId));
    return stats ?? null;
  }
}
