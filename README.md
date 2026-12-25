# NestJS Boilerplate (NestJS + RabbitMQ + Drizzle + PostgreSQL + Redis)

Универсальный boilerplate для проекта из нескольких сервисов на **NestJS**, которые обмениваются сообщениями через **RabbitMQ**, в Docker-окружении.

## 🚀 Основные возможности

*   **Современный стек:**
    *   **Node.js 24 LTS** и **NestJS 12** — приложение само отвечает по HTTP, отдельный веб-сервер не нужен.
    *   **RabbitMQ 4.4** — сообщения между сервисами.
    *   **PostgreSQL 18.7** и **Drizzle** — своя база у каждого сервиса, структура меняется только миграциями.
    *   **Redis 8.12** — очередь задач BullMQ.
*   **Два сервиса:** `api` отвечает по HTTP, `consumer` обрабатывает события. Описания сообщений общие.
*   **Надёжная доставка:** outbox, подтверждение после выполнения, повторы, очередь неудачных, защита от повторной обработки.
*   **Worker:** отдельный процесс для очереди и расписания, чтобы тяжёлые задачи не тормозили запросы.
*   **Разделение окружений:** **Development** (правки кода применяются сразу, pgAdmin, отладчик) и **Production** (multi-stage сборка, только рабочие зависимости, запуск не от root).
*   **Миграции отдельным шагом:** в production выполняются один раз перед запуском новой версии.
*   **Корректная остановка:** начатая задача доделывается, соединения закрываются.
*   **Инструменты разработки:** pgAdmin 4, интерфейс RabbitMQ, отладчик Node, Makefile для всех операций.

## 📂 Структура проекта

*   `docker/node.Dockerfile` — образы для разработки и production.
*   `docker-compose.yml` — разработка.
*   `docker-compose.prod.yml` — production на сервере.
*   `docker-compose.prod.local.yml` — добавка для запуска production на своей машине.
*   `Makefile` — главный пульт управления проектом.
*   `apps/api/`, `apps/consumer/` — сервисы.
*   `libs/contracts/` — общие описания сообщений.

Внутри маленький пример: одно событие и один запрос с ответом. Файлы копируются в новый проект NestJS.

## 🛠 Быстрый старт (Development)

1.  Создайте проект — шаг 1 в [SETUP.md](SETUP.md).
2.  Скопируйте в него файлы boilerplate — шаг 2 в [SETUP.md](SETUP.md).
3.  Установите пакеты и добавьте команды — шаг 3 в [SETUP.md](SETUP.md).
4.  Настройте окружение и запустите:
    ```bash
    cp .env.example .env
    make setup
    ```

## 💻 Основные команды (Makefile)

*   `make up` / `make down` — запустить и остановить проект.
*   `make up-prod` — запустить production локально.
*   `make nest CMD="g resource users --project api"` — выполнить команду Nest CLI.
*   `make npm-require PACKAGE=argon2` — установить пакет.
*   `make migration-generate APP=api NAME=add_users` — создать миграцию по изменениям в schema.ts.
*   `make migrate` — выполнить миграции.
*   `make queues` — очереди RabbitMQ и число сообщений.
*   `make logs-app`, `make logs-worker`, `make logs-consumer` — логи.
*   `make shell` — войти в контейнер приложения.
*   `make validate` — проверить, что всё отвечает.
*   `make help` — все команды.

## 🔗 Доступы (Default)

*   **Приложение:** [http://localhost:3000](http://localhost:3000)
*   **Проверка состояния:** [http://localhost:3000/health/ready](http://localhost:3000/health/ready)
*   **Интерфейс RabbitMQ:** [http://localhost:15672](http://localhost:15672) — `rabbitmq` / `password`
*   **pgAdmin:** [http://localhost:8080](http://localhost:8080) — `admin@example.com` / `admin`
*   **PostgreSQL:** `localhost:5432` — `postgres` / `password`
*   **Redis:** `localhost:6379` — пароль `password`
*   **Отладчик Node:** `localhost:9229`

---
*Подробная инструкция по установке и настройке находится в [SETUP.md](SETUP.md).*
