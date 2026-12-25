import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  StandardSchemaValidationPipe,
  UsePipes,
} from '@nestjs/common';
import { z } from 'zod';
import { NotesService } from './notes.service.js';
import { StatsClient } from './stats.client.js';

const createNoteSchema = z.object({ text: z.string().trim().min(1).max(10_000) });

/** Пример обмена сообщениями. Замените своими модулями. */
@Controller('notes')
@UsePipes(new StandardSchemaValidationPipe())
export class NotesController {
  constructor(
    private readonly notes: NotesService,
    private readonly stats: StatsClient,
  ) {}

  /** Событие: consumer посчитает слова потом, ответа не ждём. */
  @Post()
  create(@Body({ schema: createNoteSchema }) body: z.infer<typeof createNoteSchema>) {
    return this.notes.create(body.text);
  }

  /** Запрос с ответом: спрашиваем consumer и ждём. */
  @Get(':id/stats')
  async findStats(@Param('id', { schema: z.uuid() }) id: string) {
    const stats = await this.stats.find(id);
    if (!stats) throw new NotFoundException('Слова ещё не посчитаны');
    return stats;
  }
}
