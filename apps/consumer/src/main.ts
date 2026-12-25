import { rabbitmqUrl } from '@app/contracts';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { envSchema } from './config/env.js';
import { ConsumerModule } from './consumer.module.js';
import { eventsServer, requestsServer } from './messaging/transport.js';

const app = await NestFactory.create(ConsumerModule);
// По сигналу остановки доделать начатые события и закрыть соединения
app.enableShutdownHooks();

const url = rabbitmqUrl(envSchema.parse(process.env));
app.connectMicroservice(eventsServer(url));
app.connectMicroservice(requestsServer(url));

// listen() не вызываем: HTTP не нужен. init() создаёт очередь неудачных до первого события
await app.init();
await app.startAllMicroservices();
new Logger('Consumer').log('Consumer запущен');
