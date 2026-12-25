interface RabbitmqEnv {
  RABBITMQ_HOST: string;
  RABBITMQ_PORT: number;
  RABBITMQ_USERNAME: string;
  RABBITMQ_PASSWORD: string;
}

/** Адрес RabbitMQ из переменных окружения: один и тот же для обоих сервисов. */
export function rabbitmqUrl(env: RabbitmqEnv) {
  const user = encodeURIComponent(env.RABBITMQ_USERNAME);
  const password = encodeURIComponent(env.RABBITMQ_PASSWORD);
  return `amqp://${user}:${password}@${env.RABBITMQ_HOST}:${env.RABBITMQ_PORT}`;
}
