import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { type Env, envSchema } from './config/env.js';
import { databaseOptions } from './database/database.options.js';
import * as schema from './database/schema.js';
import { FailedQueue } from './messaging/failed-queue.js';
import { StatsModule } from './stats/stats.module.js';

/** Сервис consumer: события и запросы из RabbitMQ. HTTP у него нет, база своя. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        schema,
        connection: databaseOptions({
          DB_HOST: config.get('DB_HOST', { infer: true }),
          DB_PORT: config.get('DB_PORT', { infer: true }),
          DB_DATABASE: config.get('DB_DATABASE', { infer: true }),
          DB_USERNAME: config.get('DB_USERNAME', { infer: true }),
          DB_PASSWORD: config.get('DB_PASSWORD', { infer: true }),
        }),
      }),
    }),
    StatsModule,
  ],
  providers: [FailedQueue],
})
export class ConsumerModule {}
