import {
  NOTE_STATS,
  type NoteStats,
  noteStatsSchema,
  REQUEST_TIMEOUT_MS,
} from '@app/contracts';
import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';

export const REQUESTS_CLIENT = 'REQUESTS_CLIENT';

/** Спрашивает сервис consumer и ждёт ответа. */
@Injectable()
export class StatsClient {
  private readonly logger = new Logger(StatsClient.name);

  constructor(@Inject(REQUESTS_CLIENT) private readonly client: ClientProxy) {}

  async find(noteId: string): Promise<NoteStats | null> {
    let reply: unknown;
    try {
      // Без таймаута запрос висел бы, пока consumer не запустят
      reply = await firstValueFrom(
        this.client.send(NOTE_STATS, { noteId }).pipe(timeout(REQUEST_TIMEOUT_MS)),
      );
    } catch (error) {
      this.logger.warn(`consumer не ответил: ${String(error)}`);
      throw new ServiceUnavailableException('Сервис consumer не отвечает');
    }
    return noteStatsSchema.nullable().parse(reply);
  }
}
