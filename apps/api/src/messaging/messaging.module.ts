import { EVENTS_QUEUE, eventsQueueOptions, rabbitmqUrl } from '@app/contracts';
import { Module } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ClientProxyTransport, OutboxModule, OutboxStorage } from '@nestjs/outbox';
import { fromDrizzle, PostgresOutboxStore } from '@nestjs/outbox/postgres';
import { envSchema } from '../config/env.js';
import type { Database } from '../database/database.js';

const EVENTS_CLIENT = 'EVENTS_CLIENT';

/**
 * Отправка событий через outbox. Событие сначала записывается в базу, в той же
 * транзакции, что и данные, а потом уходит в RabbitMQ. Поэтому событие не
 * потеряется, даже если RabbitMQ в этот момент выключен.
 */
@Module({
  imports: [
    OutboxModule.forRootAsync({
      imports: [
        ClientsModule.registerAsync([
          {
            name: EVENTS_CLIENT,
            useFactory: () => ({
              transport: Transport.RMQ,
              options: {
                urls: [rabbitmqUrl(envSchema.parse(process.env))],
                queue: EVENTS_QUEUE,
                queueOptions: eventsQueueOptions,
                // Хранить сообщения на диске: переживут перезапуск RabbitMQ
                persistent: true,
              },
            }),
          },
        ]),
      ],
      transports: { rabbitmq: ClientProxyTransport(EVENTS_CLIENT) },
      useFactory: () => ({
        relay: { pollInterval: '1s', publishTimeout: '10s' },
        // Повторять 30–60 минут: RabbitMQ успеет вернуться после сбоя
        retry: { attempts: 70, backoff: { delay: '1s', maxDelay: '1m' } },
      }),
    }),
  ],
  providers: [
    {
      // Свои таблицы outbox держит в отдельной схеме nest_outbox
      provide: PostgresOutboxStore,
      inject: [getDrizzleToken(), OutboxStorage],
      useFactory: (db: Database, storage: OutboxStorage) =>
        new PostgresOutboxStore({ executor: fromDrizzle(db) }, storage),
    },
  ],
})
export class MessagingModule {}
