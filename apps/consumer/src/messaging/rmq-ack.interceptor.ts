import { setTimeout } from 'node:timers/promises';
import { EVENTS_QUEUE, FAILED_QUEUE } from '@app/contracts';
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { RmqContext } from '@nestjs/microservices';
import type { ConfirmChannel, Message } from 'amqplib';
import { from, lastValueFrom, type Observable } from 'rxjs';
import { InvalidMessageException } from './invalid-message.exception.js';

/** Сколько раз пробуем обработать событие. */
const MAX_ATTEMPTS = 5;
/** Пауза перед повтором: 1, 2, 4, 8 секунд. */
const backoff = (attempt: number) => 1_000 * 2 ** (attempt - 1);

/**
 * Подтверждает событие только после успешного выполнения. Упавшее повторяет
 * до MAX_ATTEMPTS раз, затем убирает в очередь неудачных вместе с текстом ошибки.
 */
@Injectable()
export class RmqAckInterceptor implements NestInterceptor {
  private readonly logger = new Logger(RmqAckInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<void> {
    const rmq = context.switchToRpc().getContext<RmqContext>();
    const channel = rmq.getChannelRef() as ConfirmChannel;
    const message = rmq.getMessage() as Message;
    const pattern = rmq.getPattern();
    // Номер попытки храним в заголовке: возврат в очередь RabbitMQ попыткой не считает
    const attempt = Number(message.properties.headers?.['x-attempt'] ?? 1);

    /** Кладёт копию в очередь, ждёт подтверждения RabbitMQ и только потом снимает оригинал. */
    const moveTo = async (queue: string, headers: Record<string, unknown>) => {
      channel.sendToQueue(queue, message.content, {
        ...message.properties,
        headers: { ...message.properties.headers, ...headers },
      });
      await channel.waitForConfirms();
      channel.ack(message);
    };

    const settle = async () => {
      try {
        // Внутри выполняются и проверка сообщения, и сам обработчик
        await lastValueFrom(next.handle(), { defaultValue: undefined });
      } catch (error) {
        if (!(error instanceof InvalidMessageException) && attempt < MAX_ATTEMPTS) {
          const delay = backoff(attempt);
          this.logger.warn(
            `${pattern}: попытка ${attempt} не удалась, повтор через ${delay} мс: ${String(error)}`,
          );
          await setTimeout(delay);
          return moveTo(EVENTS_QUEUE, { 'x-attempt': attempt + 1 });
        }
        const reason =
          error instanceof InvalidMessageException
            ? JSON.stringify(error.getError())
            : String(error);
        this.logger.error(`${pattern}: в очередь неудачных после попытки ${attempt}: ${reason}`);
        return moveTo(FAILED_QUEUE, { 'x-attempt': attempt, 'x-error': reason.slice(0, 1_000) });
      }
      channel.ack(message);
    };

    return from(
      settle().catch((error: unknown) => {
        // Соединение закрылось: RabbitMQ сам отдаст событие снова
        this.logger.warn(`${pattern}: не удалось подтвердить: ${String(error)}`);
      }),
    );
  }
}
