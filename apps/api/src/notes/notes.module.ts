import { rabbitmqUrl, REQUESTS_QUEUE, requestsQueueOptions } from '@app/contracts';
import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { envSchema } from '../config/env.js';
import { NotesController } from './notes.controller.js';
import { NotesService } from './notes.service.js';
import { REQUESTS_CLIENT, StatsClient } from './stats.client.js';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: REQUESTS_CLIENT,
        useFactory: () => ({
          transport: Transport.RMQ,
          options: {
            urls: [rabbitmqUrl(envSchema.parse(process.env))],
            queue: REQUESTS_QUEUE,
            queueOptions: requestsQueueOptions,
          },
        }),
      },
    ]),
  ],
  controllers: [NotesController],
  providers: [NotesService, StatsClient],
})
export class NotesModule {}
