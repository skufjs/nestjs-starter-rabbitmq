import { FAILED_QUEUE, rabbitmqUrl } from '@app/contracts';
import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { connect } from 'amqplib';
import { envSchema } from '../config/env.js';

/**
 * Создаёт очередь неудачных до первого события. Сам Nest её не объявляет,
 * а сообщение в несуществующую очередь RabbitMQ молча выбросит.
 */
@Injectable()
export class FailedQueue implements OnApplicationBootstrap {
  async onApplicationBootstrap() {
    const connection = await connect(rabbitmqUrl(envSchema.parse(process.env)));
    try {
      const channel = await connection.createChannel();
      await channel.assertQueue(FAILED_QUEUE, {
        durable: true,
        arguments: { 'x-queue-type': 'quorum' },
      });
    } finally {
      await connection.close();
    }
  }
}
