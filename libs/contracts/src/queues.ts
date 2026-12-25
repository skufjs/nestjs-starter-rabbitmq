import type { RmqOptions } from '@nestjs/microservices';

type QueueOptions = NonNullable<RmqOptions['options']>['queueOptions'];

/**
 * Очереди объявляют обе стороны, и настройки должны совпадать: иначе RabbitMQ
 * откажет с ошибкой PRECONDITION_FAILED. Поэтому они лежат здесь, в одном месте.
 */

/** События. Обработчик подтверждает каждое после выполнения. */
export const EVENTS_QUEUE = 'consumer.events';

/** События, которые обработать не удалось. Разбирать руками. */
export const FAILED_QUEUE = 'consumer.events.failed';

export const eventsQueueOptions: QueueOptions = {
  durable: true,
  arguments: {
    'x-queue-type': 'quorum',
    // Если событие 5 раз подряд роняет сам процесс, RabbitMQ уберёт его в FAILED_QUEUE
    'x-delivery-limit': 5,
  },
  deadLetterExchange: '',
  deadLetterRoutingKey: FAILED_QUEUE,
};

/** Сколько api ждёт ответа на запрос. */
export const REQUEST_TIMEOUT_MS = 3_000;

/** Запросы. Отдельная очередь, чтобы не ждать за накопившимися событиями. */
export const REQUESTS_QUEUE = 'consumer.requests';

export const requestsQueueOptions: QueueOptions = {
  durable: true,
  // Ответ после таймаута никому не нужен: RabbitMQ удалит такой запрос
  messageTtl: REQUEST_TIMEOUT_MS,
};
