import {
  NOTE_CREATED,
  NOTE_STATS,
  type NoteCreatedEnvelope,
  noteCreatedEnvelopeSchema,
  type NoteStatsRequest,
  noteStatsRequestSchema,
} from '@app/contracts';
import {
  Controller,
  Logger,
  StandardSchemaValidationPipe,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { EventPattern, MessagePattern, Payload } from '@nestjs/microservices';
import { InvalidMessageException } from '../messaging/invalid-message.exception.js';
import { RmqAckInterceptor } from '../messaging/rmq-ack.interceptor.js';
import { StatsService } from './stats.service.js';

@Controller()
@UsePipes(
  new StandardSchemaValidationPipe({
    exceptionFactory: (issues) => new InvalidMessageException(issues),
  }),
)
export class StatsController {
  private readonly logger = new Logger(StatsController.name);

  constructor(private readonly stats: StatsService) {}

  /** Событие. RmqAckInterceptor обязателен: он подтверждает, повторяет и убирает неудачные. */
  @EventPattern(NOTE_CREATED)
  @UseInterceptors(RmqAckInterceptor)
  async onNoteCreated(
    @Payload({ schema: noteCreatedEnvelopeSchema }) { id, payload }: NoteCreatedEnvelope,
  ) {
    const created = await this.stats.countWords(payload);
    this.logger.log(
      created ? `Посчитаны слова: заметка ${payload.noteId}` : `Повтор события ${id} пропущен`,
    );
  }

  /** Запрос с ответом. */
  @MessagePattern(NOTE_STATS)
  findStats(@Payload({ schema: noteStatsRequestSchema }) { noteId }: NoteStatsRequest) {
    return this.stats.find(noteId);
  }
}
