import {
  EVENTS_QUEUE,
  eventsQueueOptions,
  REQUESTS_QUEUE,
  requestsQueueOptions,
} from '@app/contracts';
import { type RmqOptions, Transport } from '@nestjs/microservices';

/** События: подтверждаем сами, после выполнения. Сбой и перезапуск их не теряют. */
export const eventsServer = (url: string): RmqOptions => ({
  transport: Transport.RMQ,
  options: {
    urls: [url],
    queue: EVENTS_QUEUE,
    queueOptions: eventsQueueOptions,
    noAck: false,
    // Не больше стольких событий одновременно на один процесс
    prefetchCount: 10,
    // При остановке доделать начатое. Меньше, чем stop_grace_period в compose
    gracefulShutdown: true,
    gracePeriod: 25_000,
  },
});

/** Запросы с ответом. */
export const requestsServer = (url: string): RmqOptions => ({
  transport: Transport.RMQ,
  options: {
    urls: [url],
    queue: REQUESTS_QUEUE,
    queueOptions: requestsQueueOptions,
    gracefulShutdown: true,
    gracePeriod: 5_000,
  },
});
