# Инструкция по работе с NestJS Boilerplate

Boilerplate для быстрого старта проекта на **NestJS 12 + RabbitMQ 4.4 + Drizzle + PostgreSQL 18.7 + Redis 8.12**: два сервиса, которые обмениваются сообщениями.

---

## Содержание

1. [Для каких приложений подходит](#для-каких-приложений-подходит)
2. [Структура проекта](#структура-проекта)
3. [Быстрый старт (Development)](#быстрый-старт-development)
4. [Работа с окружениями](#работа-с-окружениями)
5. [Сообщения RabbitMQ](#сообщения-rabbitmq)
6. [Миграции](#миграции)
7. [Очередь и расписание](#очередь-и-расписание)
8. [Команды Makefile](#команды-makefile)
9. [Тестирование](#тестирование)
10. [Production-деплой](#production-деплой)
11. [Архитектура Docker](#архитектура-docker)
12. [Конфигурация сервисов](#конфигурация-сервисов)
13. [Замены: Fastify, без worker](#замены-fastify-без-worker)
14. [Troubleshooting](#troubleshooting)

---

## Для каких приложений подходит

- **Несколько сервисов,** которые должны знать о событиях друг друга: заказ создан — склад собирает, почта пишет письмо.
- **Работа, которую нельзя потерять,** даже если один из сервисов или сам RabbitMQ временно выключен.
- **Сервисы, которые выпускают и масштабируют отдельно.**

Если приложение одно, RabbitMQ не нужен: берите `nestjs-starter-typeorm`, `-prisma` или `-drizzle`. Фоновые задачи там выполняет очередь BullMQ.

---

## Структура проекта

Это монорепозиторий Nest: два сервиса с общими зависимостями и одним `package.json`.

```text
├── apps/
│   ├── api/                      # Сервис api: HTTP
│   │   ├── src/
│   │   │   ├── main.ts, app.module.ts      # Приложение
│   │   │   ├── worker.ts, worker.module.ts # Worker: очередь BullMQ и расписание
│   │   │   ├── core/, config/, health/     # Общее, переменные, проверка состояния
│   │   │   ├── database/                   # Подключение и таблицы
│   │   │   ├── messaging/                  # Отправка событий через outbox
│   │   │   └── notes/                      # Пример: событие и запрос с ответом
│   │   ├── drizzle/              # Миграции сервиса api
│   │   └── drizzle.config.ts
│   └── consumer/                 # Сервис consumer: события и запросы, HTTP нет
│       ├── src/
│       │   ├── main.ts, consumer.module.ts
│       │   ├── config/, database/
│       │   ├── messaging/                  # Подтверждение, повторы, очередь неудачных
│       │   └── stats/                      # Пример: считает слова в заметке
│       ├── drizzle/              # Миграции сервиса consumer
│       └── drizzle.config.ts
├── libs/contracts/src/           # Общее: описания сообщений и очередей
├── scripts/migrate.mjs           # Выполняет миграции обоих сервисов
├── docker/node.Dockerfile        # Multi-stage: development, build, production
├── docker-compose.yml            # Разработка
├── docker-compose.prod.yml       # Production (сервер, Dokploy)
├── docker-compose.prod.local.yml # Добавка к prod: открытый порт на своей машине
├── .env.example                  # Готовый .env для разработки
├── .env.docker                   # Docker-переменные, если .env в проекте уже есть
├── .env.production.example       # Пример production-переменных
├── nest-cli.json, tsconfig.json  # Список приложений и настройки TypeScript
├── Makefile                      # Все команды
└── README.md / SETUP.md          # Документация
```

---

## Быстрый старт (Development)

### Предварительные требования

- **Docker** и **Docker Compose** >= 2.24
- **Node.js 24** и **npm** — только чтобы создать проект (шаги 1 и 3)
- **Make** и **Git**

### Шаг 1. Создание проекта NestJS

```bash
npx @nestjs/cli@latest new api --directory my-project --package-manager npm --no-observe --skip-skills
cd my-project
npx nest generate app consumer
npx nest generate library contracts --prefix @app
rm -r apps/consumer/src apps/consumer/test libs/contracts/src
```

- `--no-observe` — без встроенной телеметрии `@nestjs/observe`: она отправляет данные в платный внешний сервис.
- `--skip-skills` — без набора скиллов для ИИ-агентов. Если они нужны, уберите флаг.
- `generate app` превращает проект в монорепозиторий: код переезжает в `apps/api`, рядом появляется `apps/consumer`.
- Последняя команда удаляет примеры, которые создал Nest: их заменят файлы заготовки.

### Шаг 2. Копирование файлов boilerplate

Выполните в папке проекта:

```bash
rsync -a --exclude .git --exclude .idea --exclude .DS_Store --exclude README.md --exclude SETUP.md \
  ~/WorkSpace/boilerplates/nestjs/nestjs-starter-rabbitmq/ ./
```

Команда добавит новые файлы и заменит созданные Nest: `nest-cli.json`, `tsconfig.json`, `.gitignore`, `main.ts` и `app.module.ts` в `apps/api/src/`. Копируйте сразу после шага 1, пока своего кода в проекте нет.

### Шаг 3. Установка пакетов и команд

```bash
npm install @nestjs/config @nestjs/drizzle drizzle-orm pg @nestjs/bullmq bullmq ioredis @nestjs/schedule @nestjs/terminus zod
npm install @nestjs/microservices amqplib amqp-connection-manager @nestjs/outbox
npm install --save-dev drizzle-kit @types/pg
```

| Пакет | Зачем |
|---|---|
| `@nestjs/config`, `zod` | настройки из `.env`, их проверка при запуске и проверка сообщений |
| `@nestjs/microservices`, `amqplib`, `amqp-connection-manager` | работа с RabbitMQ |
| `@nestjs/outbox` | надёжная отправка событий через базу |
| `@nestjs/drizzle`, `drizzle-orm`, `pg` | работа с PostgreSQL |
| `drizzle-kit`, `@types/pg` | создание миграций и типы, только для разработки |
| `@nestjs/bullmq`, `bullmq`, `ioredis` | очередь задач в Redis |
| `@nestjs/schedule` | задачи по расписанию |
| `@nestjs/terminus` | проверка состояния приложения |

**Версия Drizzle — 0.45, стабильная,** та же, что в `nestjs-starter-drizzle`. Руководство NestJS по RabbitMQ написано для первой версии, которая на 25.12.2026 вышла только как `rc`. Для вас отличаются только связи между таблицами: читайте раздел [Relations v1](https://orm.drizzle.team/docs/relations).

Добавьте команды в `package.json`:

```bash
npm pkg set \
  "scripts.build:all=nest build --all" \
  "scripts.start:docker=nest start api --watch --no-shell --debug 0.0.0.0:9229" \
  "scripts.worker:docker=nest start worker --watch --no-shell" \
  "scripts.consumer:docker=nest start consumer --watch --no-shell"
```

`--no-shell` обязателен: без него Nest CLI ищет старый процесс командой `ps`, которой в slim-образе нет. Старое приложение осталось бы работать, и правки кода не применялись бы.

### Шаг 4. Файлы проекта

Они уже скопированы на шаге 2, создавать ничего не нужно. Что для чего:

| Файл | Зачем | Меняете ли вы его |
|---|---|---|
| `libs/contracts/src/*.event.ts`, `*.request.ts` | описания сообщений: имя и поля | да: по файлу на каждое сообщение |
| `libs/contracts/src/queues.ts` | имена и настройки очередей | редко |
| `libs/contracts/src/rabbitmq-url.ts` | адрес RabbitMQ из переменных `.env` | нет |
| `apps/api/src/app.module.ts` | главный модуль api | да: подключаете сюда свои модули |
| `apps/api/src/worker.module.ts` | главный модуль worker | да: обработчики очереди и расписание |
| `apps/api/src/messaging/messaging.module.ts` | отправка событий через outbox | редко |
| `apps/api/src/notes/` | пример: создаёт заметку, отправляет событие, спрашивает consumer | да: замените своим |
| `apps/consumer/src/consumer.module.ts` | главный модуль consumer | да |
| `apps/consumer/src/messaging/` | подтверждение, повторы, очередь неудачных | редко |
| `apps/consumer/src/stats/` | пример: принимает событие и отвечает на запрос | да: замените своим |
| `apps/*/src/config/env.ts` | переменные `.env` с проверкой при запуске, у каждого сервиса свои | да: когда добавляете переменную |
| `apps/*/src/database/schema.ts` | таблицы сервиса | да |
| `apps/*/drizzle/` | миграции сервиса, создаёт `drizzle-kit` | нет |
| `scripts/migrate.mjs` | создаёт базы, выполняет миграции и показывает их состояние | нет |
| `apps/api/src/health/` | `/health/live` — процесс жив, `/health/ready` — база и Redis отвечают. Аналог `/up` в Laravel | редко |
| `nest-cli.json` | список приложений: api, worker, consumer | когда добавляете сервис |

`/health/ready` не проверяет RabbitMQ намеренно: без него api продолжает принимать запросы, а события ждут в базе.

### Шаг 5. Настройка .env

```bash
cp .env.example .env
```

Значения для разработки уже готовы. Если порт занят другим проектом, поменяйте его в разделе «Порты Docker».

### Шаг 6. Запуск

```bash
make setup
```

Эта команда:
1. соберёт образ и установит в него зависимости;
2. запустит контейнеры и дождётся их готовности;
3. создаст базу для каждого сервиса и выполнит миграции.

**Готово!** Проект доступен:
- **Приложение:** http://localhost:3000
- **Проверка состояния:** http://localhost:3000/health/ready
- **Интерфейс RabbitMQ:** http://localhost:15672 — логин `rabbitmq`, пароль `password`
- **pgAdmin:** http://localhost:8080

Проверьте обмен сообщениями:

```bash
curl -X POST http://localhost:3000/notes -H 'Content-Type: application/json' -d '{"text":"привет из очереди"}'
# возьмите id из ответа
curl http://localhost:3000/notes/ID/stats
```

Первый запрос отправит событие, и consumer посчитает слова. Второй спросит у consumer результат: `{"noteId":"...","words":3}`.

В pgAdmin при добавлении сервера укажите host `nestjs-postgres-rabbitmq`, порт `5432`, а логин и пароль — из `.env`.

---

## Работа с окружениями

### Development

```bash
make up          # Запустить
make down        # Остановить
make logs        # Логи всех сервисов
```

- Код монтируется с хоста. После сохранения файла api, worker и consumer пересобираются и перезапускаются сами. Правка в `libs/contracts` тоже подхватывается.
- `node_modules` живут в томе Docker, а не в папке проекта. Новый пакет ставьте через `make npm-require PACKAGE=...`. После `git pull` с новыми зависимостями выполните `make npm-install`.
- Чтобы редактор видел типы, выполните на хосте `npm install`.
- Порты PostgreSQL, Redis, RabbitMQ, pgAdmin и отладчика открыты только для вашей машины.
- После правки `.env` выполните `make up`: контейнеры пересоздадутся с новыми значениями.

**Отладчик.** Сервис api запущен с отладчиком на порту 9229. В PhpStorm или WebStorm: Run → Edit Configurations → Attach to Node.js/Chrome, порт 9229.

### Production на своей машине

```bash
cp .env.production.example .env.production
make up-prod
```

- Код собран внутрь образа, лишних пакетов в нём нет, процесс работает не от root.
- Миграции выполняет отдельный контейнер `nestjs-migrate-rabbitmq` и завершается. Приложение, worker и consumer ждут его. Он запускает `scripts/migrate.mjs`: `drizzle-kit` в образ не попадает.
- Наружу открыт только порт api. Интерфейс RabbitMQ в production закрыт.
- Данные лежат в отдельных томах, с базой разработки они не смешиваются.
- Имена сервисов и порт общие с разработкой, поэтому сначала выполните `make down`.

---

## Сообщения RabbitMQ

Сервисы не вызывают друг друга напрямую и не читают чужую базу. Они обмениваются сообщениями двух видов:

| | Событие | Запрос с ответом |
|---|---|---|
| Смысл | «заметка создана» | «сколько в ней слов?» |
| Отправитель ждёт | нет | да, не дольше 3 секунд |
| Второй сервис выключен | сообщение дождётся его | ответ 503 |
| Пример в коде | `NotesService.create()` | `StatsClient.find()` |

По возможности берите события: они не связывают сервисы.

**Описание сообщения** лежит в `libs/contracts`, и его используют обе стороны. Поменяли поле — TypeScript покажет, где код больше не подходит.

### Почему событие не потеряется

- **Outbox.** Заметка и событие о ней записываются в базу в одной транзакции. Отдельный процесс внутри api забирает событие из базы и отправляет в RabbitMQ. Если RabbitMQ выключен, попытки повторяются 30–60 минут.
- **Подтверждение после выполнения.** RabbitMQ удаляет событие, только когда consumer его обработал. Упал посреди работы — событие придёт снова.
- **Повторы.** При ошибке consumer пробует до пяти раз с паузами 1, 2, 4 и 8 секунд.
- **Очередь неудачных.** После пятой ошибки событие уходит в `consumer.events.failed` вместе с текстом ошибки. Сообщение, которое не подходит под контракт, попадает туда сразу.
- **Защита от повтора.** Событие может прийти дважды. Таблица `note_stats` хранит одну строку на заметку, и второй раз ничего не происходит. Своим обработчикам делайте такую же защиту.

### Как посмотреть очереди

`make queues` покажет имена и число сообщений. Подробнее — в интерфейсе http://localhost:15672, раздел Queues. Неудачное сообщение: очередь `consumer.events.failed` → Get messages, причина в заголовке `x-error`.

### Как добавить своё событие

1. Опишите его в `libs/contracts/src/` по образцу `note-created.event.ts` и добавьте в `index.ts`.
2. В api отправьте внутри транзакции: `await this.outbox.add(tx, { topic: ИМЯ, key: id, payload })`.
3. В consumer добавьте метод с `@EventPattern(ИМЯ)` и `@UseInterceptors(RmqAckInterceptor)`. Без перехватчика событие останется неподтверждённым и вернётся после перезапуска.

### Как убрать пример

Удалите `apps/api/src/notes`, `apps/consumer/src/stats`, `note-*.ts` в `libs/contracts/src`, их строки в `index.ts` и подключения в `app.module.ts` и `consumer.module.ts`. Таблицы уберите из обоих `schema.ts` и создайте миграции для api и consumer.

| Laravel | Здесь |
|---|---|
| Event и Listener в очереди | `outbox.add()` и `@EventPattern()`, но между разными приложениями |
| `failed_jobs` | очередь `consumer.events.failed` |
| `Http::timeout(3)->get(...)` к другому сервису | `client.send()` и `@MessagePattern()` |

---

## Миграции

Таблицы меняют только миграции. Команду `drizzle-kit push`, которая подгоняет базу под схему без миграций, не используйте: на рабочей базе она может удалить данные.

У каждого сервиса своя база, своя схема и свои миграции. Сервис указывайте в `APP`: `api` (по умолчанию) или `consumer`.

1. Опишите или измените таблицу в `apps/<сервис>/src/database/schema.ts`:
   ```ts
   import { integer, pgTable, text } from 'drizzle-orm/pg-core';

   export const users = pgTable('users', {
     id: integer().primaryKey().generatedAlwaysAsIdentity(),
     email: text().notNull().unique(),
   });
   ```
2. Создайте миграцию:
   ```bash
   make migration-generate APP=api NAME=add_users
   ```
   Drizzle сравнивает схему не с базой, а с прошлой миграцией.
3. Прочитайте SQL-файл в `apps/<сервис>/drizzle/`. Если вы переименовали колонку, `drizzle-kit` спросит, переименование это или новая колонка. От ответа зависит, сохранятся ли данные.
4. Выполните: `make migrate`. Команда применит миграции обоих сервисов.

Запросы:

```ts
constructor(@InjectDrizzle() private readonly db: Database) {}

this.db.select().from(users);
```

| Laravel | Здесь |
|---|---|
| `php artisan make:migration` | `make migration-create APP=... NAME=...` |
| — | `make migration-generate APP=... NAME=...` |
| `php artisan migrate` | `make migrate` |
| `php artisan migrate:status` | `make migrate-status` |
| `php artisan migrate:rollback` | нет, см. ниже |
| `php artisan migrate:fresh` | `make fresh` |

**Отката нет.** Drizzle не создаёт для миграций обратный шаг, поэтому команды `make rollback` здесь нет. Что делать вместо неё:
- **Миграция ещё только у вас.** Выполните `make migration-drop APP=...` и выберите её в списке (курсор уже стоит на последней), исправьте схему, выполните `make fresh` и создайте миграцию заново. Данные в базе разработки пропадут.
- **Миграция уже на сервере или у коллег.** Верните схему к прежнему виду и создайте новую миграцию: она отменит изменения.

**Не удаляйте SQL-файл руками:** запись о нём останется в журнале, и `make migrate` остановится с ошибкой. Для этого есть `make migration-drop APP=...`.

Таблицы outbox лежат в базе api, в отдельной схеме `nest_outbox`. Их создаёт тот же `make migrate`, описывать их не нужно.

---

## Очередь и расписание

**Зачем BullMQ, если есть RabbitMQ.** RabbitMQ передаёт сообщения между сервисами. BullMQ и расписание — внутренние дела одного сервиса api: отправить письмо, собрать отчёт, почистить старое ночью. Если фоновых задач внутри api нет, удалите worker и Redis. Если второго сервиса нет, хватит одного BullMQ, и вам подойдёт вариант без RabbitMQ.

**Приложение и worker — один код, два процесса.** Приложение отвечает на запросы и кладёт задачи в очередь. Worker выполняет их и следит за расписанием. Тяжёлая задача не тормозит запросы.

Планировщик отдельно не нужен. В Laravel `queue:work` и `schedule:work` — два процесса, потому что PHP обычно живёт один запрос. Node работает постоянно, и одного worker хватает на оба дела.

**Положить задачу в очередь** (модуль приложения):

```ts
// в imports модуля: BullModule.registerQueue({ name: 'default' })
constructor(@InjectQueue('default') private readonly queue: Queue) {}

await this.queue.add('welcome-email', { userId: user.id });
```

**Выполнить её** (провайдер в `WorkerModule`, там же нужен `BullModule.registerQueue({ name: 'default' })`):

```ts
@Processor('default')
export class DefaultProcessor extends WorkerHost {
  async process(job: Job) {
    // работа
  }
}
```

**Расписание** (тоже провайдер в `WorkerModule`):

```ts
@Cron(CronExpression.EVERY_DAY_AT_3AM)
async cleanUp() {}
```

Правила:
- **`@Processor` и `@Cron` подключайте только в `WorkerModule`.** В `AppModule` обработчик начнёт выполнять задачи внутри приложения.
- **Несколько копий worker.** Очередь раздаст им задачи по одной, а `@Cron` сработает в каждой копии. Тогда добавьте `@OnOneInstance()` из `@nestjs/locks`.
- **Задача может выполниться дважды,** например после сбоя. Пишите обработчик так, чтобы повтор не вредил.
- **При ошибке** задача повторяется до трёх раз. Настройка — `defaultJobOptions` в `core.module.ts`.
- **Время расписания — UTC.** Свой пояс: `@Cron('0 9 * * *', { timeZone: 'America/Moncton' })`.

---

## Команды Makefile

`make` или `make help` покажет весь список.

### Управление контейнерами

| Команда | Описание |
|---|---|
| `make setup` | Полная инициализация проекта с нуля |
| `make up` | Запустить контейнеры (Dev) |
| `make up-prod` | Собрать и запустить контейнеры (Prod) |
| `make down` | Остановить контейнеры |
| `make down-prod` | Остановить контейнеры (Prod) |
| `make restart` | Перезапустить контейнеры |
| `make build` | Собрать образы (Dev) |
| `make build-prod` | Собрать образы (Prod) |
| `make rebuild` | Пересобрать образы без кэша (Dev) |
| `make rebuild-prod` | Пересобрать prod образы без кэша |
| `make status` | Статус контейнеров |
| `make status-prod` | Статус контейнеров (Prod) |
| `make clean` | Удалить контейнеры и тома |
| `make clean-all` | Полная очистка (контейнеры, образы, тома) |
| `make dev-reset` | Сброс среды разработки |
| `make clean-prod` | Удалить prod контейнеры и тома |
| `make clean-all-prod` | Полная очистка prod (контейнеры, образы, тома) |
| `make prod-reset` | Сброс prod среды |

### Логи

| Команда | Описание |
|---|---|
| `make logs` | Показать логи всех сервисов |
| `make logs-prod` | Показать логи всех сервисов (Prod) |
| `make logs-app` | Просмотр логов приложения |
| `make logs-app-prod` | Просмотр логов приложения (Prod) |
| `make logs-worker` | Просмотр логов Worker |
| `make logs-worker-prod` | Просмотр логов Worker (Prod) |
| `make logs-migrate-prod` | Просмотр логов миграций (Prod) |
| `make logs-consumer` | Просмотр логов Consumer |
| `make logs-consumer-prod` | Просмотр логов Consumer (Prod) |
| `make logs-rabbitmq` | Просмотр логов RabbitMQ |
| `make logs-rabbitmq-prod` | Просмотр логов RabbitMQ (Prod) |
| `make logs-postgres` | Просмотр логов PostgreSQL |
| `make logs-postgres-prod` | Просмотр логов PostgreSQL (Prod) |
| `make logs-redis` | Просмотр логов Redis |
| `make logs-redis-prod` | Просмотр логов Redis (Prod) |
| `make logs-pgadmin` | Просмотр логов pgAdmin |

### Shell-доступ

| Команда | Описание |
|---|---|
| `make shell` | Войти в контейнер приложения |
| `make shell-prod` | Войти в контейнер приложения (Prod) |
| `make shell-worker` | Войти в контейнер Worker |
| `make shell-worker-prod` | Войти в контейнер Worker (Prod) |
| `make shell-consumer` | Войти в контейнер Consumer |
| `make shell-consumer-prod` | Войти в контейнер Consumer (Prod) |
| `make shell-postgres` | Подключиться к PostgreSQL CLI |
| `make shell-postgres-prod` | Подключиться к PostgreSQL CLI (Prod) |
| `make shell-redis` | Подключиться к Redis CLI |
| `make shell-redis-prod` | Подключиться к Redis CLI (Prod) |

### NestJS, пакеты, очереди и миграции

| Команда | Описание |
|---|---|
| `make queues` | Показать очереди RabbitMQ и число сообщений в них |
| `make queues-prod` | Показать очереди RabbitMQ (Prod) |
| `make npm-install` | Установить NPM зависимости |
| `make npm-require` | Установить пакет (make npm-require PACKAGE=argon2) |
| `make npm` | Запустить команду npm (make npm CMD="outdated") |
| `make nest` | Запустить Nest CLI (make nest CMD="g resource users --project api") |
| `make migrate` | Запустить миграции обоих сервисов |
| `make migrate-status` | Показать, какие миграции выполнены |
| `make migration-generate` | Создать миграцию по изменениям в schema.ts (make migration-generate APP=api NAME=add_users) |
| `make migration-create` | Создать пустую миграцию (make migration-create APP=api NAME=fill_roles) |
| `make migration-drop` | Удалить ещё не выполненную миграцию (спросит какую; make migration-drop APP=api) |
| `make fresh` | Удалить все таблицы обоих сервисов и выполнить миграции заново |
| `make test` | Запустить unit-тесты (Vitest) |
| `make test-e2e` | Запустить e2e-тесты |
| `make test-coverage` | Запустить тесты с покрытием кода |
| `make lint` | Проверить код линтером |
| `make info` | Показать информацию о проекте |
| `make validate` | Проверить доступность сервисов по HTTP |

---

## Тестирование

```bash
make test          # unit-тесты, файлы *.spec.ts рядом с кодом
make test-e2e      # тесты через HTTP, папка apps/api/test/
make test-coverage
```

E2e-тесты работают с базой разработки. Если тест пишет в базу, заведите для тестов отдельную.

---

## Production-деплой

Перед деплоем проверьте:
- `DB_PASSWORD`, `REDIS_PASSWORD` и `RABBITMQ_PASSWORD` длинные и случайные. Пустые compose не примет;
- `stop_grace_period` у worker и consumer больше самой долгой работы. Сейчас это 60 секунд. Для consumer есть ещё `gracePeriod` в `transport.ts`, 25 секунд: он должен быть меньше;
- настроены резервные копии тома `postgres-data-prod`;
- кто-то смотрит на очередь `consumer.events.failed`: каждое сообщение в ней — невыполненная работа.

### Dokploy

1. Создайте сервис типа **Compose** и укажите файл `docker-compose.prod.yml`.
2. Перенесите значения из `.env.production` в **Environment**. `APP_PORT` не нужен: порты наружу не открываются.
3. В **Domains** выберите сервис `nestjs-app-rabbitmq` и порт `3000`. HTTPS и домен берёт на себя Traefik.
4. Если на сервере несколько проектов из этого boilerplate, включите **Isolated Deployments**: имена сервисов у них одинаковые.

Миграции запускаются при каждом деплое сами.

**Если миграция упала,** новая версия не запустится, а старая к этому моменту уже остановлена: сайт не работает до исправления. Каждая миграция идёт в транзакции, поэтому упавшая не оставляет половину изменений. Посмотрите `make logs-migrate-prod` или логи в Dokploy, исправьте миграцию или верните прошлую версию кода и повторите деплой. Рискованную миграцию сначала проверяйте через `make up-prod`.

---

## Архитектура Docker

```text
                 ┌─────────────┐
                 │   Client    │
                 └──────┬──────┘
                        │ :3000
                 ┌──────▼──────┐   события, запросы   ┌──────────────┐
                 │     api     │◄────────────────────►│ RabbitMQ 4.4 │
                 │ NestJS HTTP │                      └──────▲───────┘
                 └──┬───────┬──┘                             │
      кладёт задачи │       │ заметки и outbox        ┌──────▼───────┐
             ┌──────▼─────┐ │                         │   consumer   │
             │ Redis 8.12 │ │                         └──────┬───────┘
             └──────▲─────┘ │                                │
             ┌──────┴─────┐ │                                │
             │   worker   │ │                                │
             │   + cron   │ │                                │
             └──────┬─────┘ │                                │
                 ┌──▼───────▼────────────────────────────────▼──┐
                 │ PostgreSQL 18.7: база api и база consumer    │
                 └──────────────────────▲───────────────────────┘
                                 ┌──────┴──────┐
                                 │   migrate   │  один раз перед запуском (prod)
                                 └─────────────┘
```

Отдельного веб-сервера нет: Node сам отвечает по HTTP. Все процессы NestJS запускаются из одного образа.

---

## Конфигурация сервисов

- **Приложение** (`nestjs-app-rabbitmq`). Готовность проверяется по `/health/ready`.
- **Worker** (`nestjs-worker-rabbitmq`). HTTP у него нет, поэтому нет и проверки: если процесс упадёт, Docker перезапустит контейнер.
- **Consumer** (`nestjs-consumer-rabbitmq`). HTTP тоже нет. Копий может быть несколько: RabbitMQ раздаст им события по одному. `@Cron` в него не добавляйте.
- **RabbitMQ** (`nestjs-broker-rabbitmq`). Данные в томе `rabbitmq-data`, в production — `rabbitmq-data-prod`. Логин и пароль он запоминает при первом запуске.
- **Миграции** (`nestjs-migrate-rabbitmq`). Только production. Статус `Exited (0)` для него нормальный.
- **PostgreSQL.** Один контейнер, две базы. Базу consumer создаёт `scripts/migrate.mjs`. Данные в томе `postgres-data`, в production — `postgres-data-prod`.
- **Redis.** Сохраняет данные на диск. Режим `noeviction`: если память кончится, Redis откажет в записи, но не выбросит задачи.
- **pgAdmin.** Только разработка.

Остановка: `init: true` и запуск через `node` доводят сигнал Docker до приложения, а `enableShutdownHooks()` закрывает соединения. Worker и consumer не берут новую работу и заканчивают начатую.

---

## Замены: Fastify, без worker

### Fastify вместо Express

Выполните `npm install @nestjs/platform-fastify` и измените `apps/api/src/main.ts`:

```ts
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
```

Docker не меняется.

### Без worker

Для маленького проекта всё может работать в одном процессе.

1. В `apps/api/src/app.module.ts` добавьте в `imports` строку `ScheduleModule.forRoot()` из `@nestjs/schedule` и модули с обработчиками очереди.
2. Удалите `apps/api/src/worker.ts`, `apps/api/src/worker.module.ts`, `apps/api/tsconfig.worker.json` и проект `worker` в `nest-cli.json`.
3. Удалите сервис `nestjs-worker-rabbitmq` из обоих compose-файлов и команду `worker:docker` из `package.json`.
4. В `Makefile` удалите проверку `worker.ts` в `check-files` и `$(WORKER_SERVICE)` везде, где он стоит рядом с `$(APP_SERVICE)`.

Приложение запускайте в одной копии, иначе расписание сработает несколько раз.

---

## Troubleshooting

### Приложение не открывается
- `make status`, затем `make logs-app`. Ошибка TypeScript будет там.
- `Config validation error` — в `.env` нет переменной, она названа в сообщении.
- `port is already allocated` — порт занят. Поменяйте его в `.env`.

### `password authentication failed`
PostgreSQL запоминает пароль при первом запуске. Если поменяли `DB_PASSWORD` позже, верните прежний или удалите данные: `make clean`, затем `make setup`.

### `Cannot find module` после установки пакета
Пакет поставлен на хосте, а в контейнере его нет: `make npm-install`.

### Правки кода не применяются
- Проверьте, что в `tsconfig.json` есть `watchOptions` из шага 4.
- Посмотрите `make logs-app`: возможно, ошибка компиляции.

### Задачи не выполняются
- `make logs-worker`.
- Обработчик BullMQ должен быть подключён в `WorkerModule`, а имя очереди — совпадать.

### `relation "..." does not exist`
Миграции не выполнены: `make migrate`.

### События не доходят
- `make queues`: если в `consumer.events` копятся сообщения, смотрите `make logs-consumer`.
- Сообщения в `consumer.events.failed` — обработчик падал пять раз. Причина в заголовке `x-error`.
- Очередь пуста, а результата нет — событие ещё в базе: `make logs-app`, нет ли связи с RabbitMQ.

### `PRECONDITION_FAILED`
Вы поменяли настройки очереди в `queues.ts`, а в RabbitMQ она уже создана со старыми. В разработке удалите её в интерфейсе или выполните `make clean`. В production заведите очередь с новым именем.

### `ACCESS_REFUSED`
RabbitMQ запоминает логин и пароль при первом запуске. Верните прежние или удалите данные: `make clean`, затем `make setup`.
