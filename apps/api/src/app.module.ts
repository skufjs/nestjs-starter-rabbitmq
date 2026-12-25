import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CoreModule } from './core/core.module.js';
import { HealthModule } from './health/health.module.js';
import { MessagingModule } from './messaging/messaging.module.js';
import { NotesModule } from './notes/notes.module.js';

/** Сервис api: HTTP-запросы. Задачи кладёт в очередь, события отправляет через outbox. */
@Module({
  imports: [CoreModule, MessagingModule, HealthModule, NotesModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
