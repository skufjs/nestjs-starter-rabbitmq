# ==========================================
# NestJS + RabbitMQ + PostgreSQL (Boilerplate)
# ==========================================
.PHONY: \
	help check-files check-files-prod \
	up up-prod down down-prod restart build build-prod rebuild rebuild-prod \
	logs logs-prod logs-app logs-app-prod logs-worker logs-worker-prod logs-consumer logs-consumer-prod logs-rabbitmq logs-rabbitmq-prod logs-migrate-prod logs-postgres logs-postgres-prod logs-redis logs-redis-prod logs-pgadmin \
	status status-prod \
	shell shell-prod shell-worker shell-worker-prod shell-consumer shell-consumer-prod shell-postgres shell-postgres-prod shell-redis shell-redis-prod \
	queues queues-prod \
	setup npm-install npm-require npm nest \
	migrate migrate-status migration-generate migration-create migration-drop fresh \
	test test-e2e test-coverage lint \
	info validate \
	clean clean-all dev-reset clean-prod clean-all-prod prod-reset

# Цвета для вывода
YELLOW=\033[0;33m
GREEN=\033[0;32m
RED=\033[0;31m
NC=\033[0m

# Переменные Compose
COMPOSE = docker compose -f docker-compose.yml
COMPOSE_PROD = docker compose --env-file .env.production -f docker-compose.prod.yml -f docker-compose.prod.local.yml

# CLI Drizzle внутри контейнера приложения
DRIZZLE = $(COMPOSE) exec $(APP_SERVICE) npx drizzle-kit

# Сервис, для которого создаём миграцию: api или consumer
APP ?= api

# Прочитать значение из env-файла: $(call env,ФАЙЛ,ПЕРЕМЕННАЯ,ПО УМОЛЧАНИЮ)
env = $(or $(shell grep '^$(2)=' $(1) 2>/dev/null | cut -d '=' -f 2- | tr -d '[:space:]'),$(3))

APP_PORT := $(call env,.env,APP_PORT,3000)
PGADMIN_PORT := $(call env,.env,PGADMIN_PORT,8080)
DB_FORWARD_PORT := $(call env,.env,DB_FORWARD_PORT,5432)
REDIS_FORWARD_PORT := $(call env,.env,REDIS_FORWARD_PORT,6379)
RABBITMQ_FORWARD_PORT := $(call env,.env,RABBITMQ_FORWARD_PORT,5672)
RABBITMQ_UI_PORT := $(call env,.env,RABBITMQ_UI_PORT,15672)
DEBUG_PORT := $(call env,.env,DEBUG_PORT,9229)
APP_PORT_PROD := $(call env,.env.production,APP_PORT,3000)

# Сервисы (имена сервисов из compose-файлов)
APP_SERVICE=nestjs-app-rabbitmq
WORKER_SERVICE=nestjs-worker-rabbitmq
CONSUMER_SERVICE=nestjs-consumer-rabbitmq
BROKER_SERVICE=nestjs-broker-rabbitmq
MIGRATE_SERVICE=nestjs-migrate-rabbitmq
POSTGRES_SERVICE=nestjs-postgres-rabbitmq
REDIS_SERVICE=nestjs-redis-rabbitmq
PGADMIN_SERVICE=nestjs-pgadmin-rabbitmq

help: ## Показать справку
	@printf "$(YELLOW)NestJS + RabbitMQ Docker Boilerplate$(NC)\n"
	@echo "======================================"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "$(GREEN)%-22s$(NC) %s\n", $$1, $$2}'

check-files: ## Проверить наличие всех необходимых файлов
	@test -f docker-compose.yml || (printf "$(RED)✗ docker-compose.yml не найден$(NC)\n" && exit 1)
	@test -f docker/node.Dockerfile || (printf "$(RED)✗ docker/node.Dockerfile не найден$(NC)\n" && exit 1)
	@test -f .env || (printf "$(RED)✗ .env не найден. Создайте его: cp .env.example .env$(NC)\n" && exit 1)
	@test -f package-lock.json || (printf "$(RED)✗ package-lock.json не найден. Скопируйте boilerplate в проект NestJS$(NC)\n" && exit 1)
	@test -f apps/api/src/worker.ts || (printf "$(RED)✗ apps/api/src/worker.ts не найден. Выполните шаг 4 из SETUP.md$(NC)\n" && exit 1)
	@test -f apps/consumer/drizzle.config.ts || (printf "$(RED)✗ apps/consumer/drizzle.config.ts не найден. Выполните шаг 4 из SETUP.md$(NC)\n" && exit 1)
	@printf "$(GREEN)✓ Все файлы на месте$(NC)\n"

check-files-prod: ## Проверить наличие файлов для production
	@test -f docker-compose.prod.yml || (printf "$(RED)✗ docker-compose.prod.yml не найден$(NC)\n" && exit 1)
	@test -f docker-compose.prod.local.yml || (printf "$(RED)✗ docker-compose.prod.local.yml не найден$(NC)\n" && exit 1)
	@test -f docker/node.Dockerfile || (printf "$(RED)✗ docker/node.Dockerfile не найден$(NC)\n" && exit 1)
	@test -f .env.production || (printf "$(RED)✗ .env.production не найден. Создайте его: cp .env.production.example .env.production$(NC)\n" && exit 1)
	@printf "$(GREEN)✓ Все файлы на месте$(NC)\n"

up: check-files ## Запустить контейнеры (Dev)
	$(COMPOSE) up -d
	@printf "$(GREEN)✓ Проект запущен на http://localhost:$(APP_PORT)$(NC)\n"

up-prod: check-files-prod ## Собрать и запустить контейнеры (Prod)
	$(COMPOSE_PROD) up -d --build
	@printf "$(GREEN)✓ Проект (Prod) запущен на http://localhost:$(APP_PORT_PROD)$(NC)\n"

down: ## Остановить контейнеры
	$(COMPOSE) down

down-prod: ## Остановить контейнеры (Prod)
	$(COMPOSE_PROD) down

restart: ## Перезапустить контейнеры
	$(COMPOSE) restart

build: ## Собрать образы (Dev)
	$(COMPOSE) build

build-prod: ## Собрать образы (Prod)
	$(COMPOSE_PROD) build

rebuild: ## Пересобрать образы без кэша (Dev)
	$(COMPOSE) build --no-cache

rebuild-prod: ## Пересобрать prod образы без кэша
	$(COMPOSE_PROD) build --no-cache

logs: ## Показать логи всех сервисов
	$(COMPOSE) logs -f

logs-prod: ## Показать логи всех сервисов (Prod)
	$(COMPOSE_PROD) logs -f

logs-app: ## Просмотр логов приложения
	$(COMPOSE) logs -f $(APP_SERVICE)

logs-app-prod: ## Просмотр логов приложения (Prod)
	$(COMPOSE_PROD) logs -f $(APP_SERVICE)

logs-worker: ## Просмотр логов Worker
	$(COMPOSE) logs -f $(WORKER_SERVICE)

logs-worker-prod: ## Просмотр логов Worker (Prod)
	$(COMPOSE_PROD) logs -f $(WORKER_SERVICE)

logs-consumer: ## Просмотр логов Consumer
	$(COMPOSE) logs -f $(CONSUMER_SERVICE)

logs-consumer-prod: ## Просмотр логов Consumer (Prod)
	$(COMPOSE_PROD) logs -f $(CONSUMER_SERVICE)

logs-rabbitmq: ## Просмотр логов RabbitMQ
	$(COMPOSE) logs -f $(BROKER_SERVICE)

logs-rabbitmq-prod: ## Просмотр логов RabbitMQ (Prod)
	$(COMPOSE_PROD) logs -f $(BROKER_SERVICE)

logs-migrate-prod: ## Просмотр логов миграций (Prod)
	$(COMPOSE_PROD) logs -f $(MIGRATE_SERVICE)

logs-postgres: ## Просмотр логов PostgreSQL
	$(COMPOSE) logs -f $(POSTGRES_SERVICE)

logs-postgres-prod: ## Просмотр логов PostgreSQL (Prod)
	$(COMPOSE_PROD) logs -f $(POSTGRES_SERVICE)

logs-redis: ## Просмотр логов Redis
	$(COMPOSE) logs -f $(REDIS_SERVICE)

logs-redis-prod: ## Просмотр логов Redis (Prod)
	$(COMPOSE_PROD) logs -f $(REDIS_SERVICE)

logs-pgadmin: ## Просмотр логов pgAdmin
	$(COMPOSE) logs -f $(PGADMIN_SERVICE)

status: ## Статус контейнеров
	$(COMPOSE) ps

status-prod: ## Статус контейнеров (Prod)
	$(COMPOSE_PROD) ps -a

shell: ## Войти в контейнер приложения
	$(COMPOSE) exec $(APP_SERVICE) bash

shell-prod: ## Войти в контейнер приложения (Prod)
	$(COMPOSE_PROD) exec $(APP_SERVICE) bash

shell-worker: ## Войти в контейнер Worker
	$(COMPOSE) exec $(WORKER_SERVICE) bash

shell-worker-prod: ## Войти в контейнер Worker (Prod)
	$(COMPOSE_PROD) exec $(WORKER_SERVICE) bash

shell-consumer: ## Войти в контейнер Consumer
	$(COMPOSE) exec $(CONSUMER_SERVICE) bash

shell-consumer-prod: ## Войти в контейнер Consumer (Prod)
	$(COMPOSE_PROD) exec $(CONSUMER_SERVICE) bash

shell-postgres: ## Подключиться к PostgreSQL CLI
	$(COMPOSE) exec $(POSTGRES_SERVICE) sh -c 'PGPASSWORD="$$POSTGRES_PASSWORD" psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

shell-postgres-prod: ## Подключиться к PostgreSQL CLI (Prod)
	$(COMPOSE_PROD) exec $(POSTGRES_SERVICE) sh -c 'PGPASSWORD="$$POSTGRES_PASSWORD" psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

shell-redis: ## Подключиться к Redis CLI
	$(COMPOSE) exec $(REDIS_SERVICE) redis-cli

shell-redis-prod: ## Подключиться к Redis CLI (Prod)
	$(COMPOSE_PROD) exec $(REDIS_SERVICE) redis-cli

# --- RabbitMQ ---

queues: ## Показать очереди RabbitMQ и число сообщений в них
	$(COMPOSE) exec $(BROKER_SERVICE) rabbitmqctl -q list_queues name messages consumers

queues-prod: ## Показать очереди RabbitMQ (Prod)
	$(COMPOSE_PROD) exec $(BROKER_SERVICE) rabbitmqctl -q list_queues name messages consumers

# --- Установка ---

setup: check-files ## Полная инициализация проекта с нуля
	$(COMPOSE) build
	$(COMPOSE) up -d --wait
	@$(MAKE) migrate
	@printf "$(GREEN)✓ Проект готов: http://localhost:$(APP_PORT)$(NC)\n"

# --- Команды NPM и Nest CLI ---

npm-install: ## Установить NPM зависимости
	$(COMPOSE) exec $(APP_SERVICE) npm install
	$(COMPOSE) restart $(APP_SERVICE) $(WORKER_SERVICE) $(CONSUMER_SERVICE)

npm-require: ## Установить пакет (make npm-require PACKAGE=argon2)
	$(COMPOSE) exec $(APP_SERVICE) npm install $(PACKAGE)

npm: ## Запустить команду npm (make npm CMD="outdated")
	$(COMPOSE) exec $(APP_SERVICE) npm $(CMD)

nest: ## Запустить Nest CLI (make nest CMD="g resource users --project api")
	$(COMPOSE) exec $(APP_SERVICE) npx nest $(CMD)

# --- Миграции ---

migrate: ## Запустить миграции обоих сервисов
	$(COMPOSE) exec $(APP_SERVICE) node scripts/migrate.mjs

migrate-status: ## Показать, какие миграции выполнены
	@$(COMPOSE) exec $(APP_SERVICE) node scripts/migrate.mjs status

migration-generate: ## Создать миграцию по изменениям в schema.ts (make migration-generate APP=api NAME=add_users)
	@test -n "$(NAME)" || (printf "$(RED)✗ Укажите имя: make migration-generate APP=api NAME=add_users$(NC)\n" && exit 1)
	$(DRIZZLE) generate --config apps/$(APP)/drizzle.config.ts --name $(NAME)

migration-create: ## Создать пустую миграцию (make migration-create APP=api NAME=fill_roles)
	@test -n "$(NAME)" || (printf "$(RED)✗ Укажите имя: make migration-create APP=api NAME=fill_roles$(NC)\n" && exit 1)
	$(DRIZZLE) generate --config apps/$(APP)/drizzle.config.ts --custom --name $(NAME)

migration-drop: ## Удалить ещё не выполненную миграцию (спросит какую; make migration-drop APP=api)
	$(DRIZZLE) drop --config apps/$(APP)/drizzle.config.ts

fresh: ## Удалить все таблицы обоих сервисов и выполнить миграции заново
	$(COMPOSE) exec $(APP_SERVICE) node scripts/migrate.mjs fresh

# --- Тесты ---

test: ## Запустить unit-тесты (Vitest)
	$(COMPOSE) exec $(APP_SERVICE) npm test

test-e2e: ## Запустить e2e-тесты
	$(COMPOSE) exec $(APP_SERVICE) npm run test:e2e

test-coverage: ## Запустить тесты с покрытием кода
	$(COMPOSE) exec $(APP_SERVICE) npm run test:cov

lint: ## Проверить код линтером
	$(COMPOSE) exec $(APP_SERVICE) npm run lint

# --- Утилиты ---

info: ## Показать информацию о проекте
	@printf "$(YELLOW)NestJS + RabbitMQ Development Environment$(NC)\n"
	@echo "======================================"
	@printf "$(GREEN)Сервисы:$(NC)\n"
	@echo "  • Node.js 24 + NestJS 12"
	@echo "  • Worker (очередь и расписание)"
	@echo "  • Consumer (события из RabbitMQ)"
	@echo "  • RabbitMQ 4.4"
	@echo "  • PostgreSQL 18.7 (две базы)"
	@echo "  • Redis 8.12"
	@echo "  • pgAdmin 4 (dev only)"
	@echo ""
	@printf "$(GREEN)Структура:$(NC)\n"
	@echo "  • docker/node.Dockerfile - образы для разработки и production"
	@echo "  • apps/api/              - HTTP API и его worker"
	@echo "  • apps/consumer/         - обработчик событий"
	@echo "  • libs/contracts/        - общие описания сообщений"
	@echo "  • apps/*/drizzle/        - миграции"
	@echo "  • .env                   - единый файл настроек (NestJS + Docker)"
	@echo ""
	@printf "$(GREEN)Порты:$(NC)\n"
	@echo "  • $(APP_PORT) - приложение"
	@echo "  • $(DEBUG_PORT) - отладчик Node (dev only)"
	@echo "  • $(DB_FORWARD_PORT) - PostgreSQL (dev forwarded)"
	@echo "  • $(REDIS_FORWARD_PORT) - Redis (dev forwarded)"
	@echo "  • $(RABBITMQ_FORWARD_PORT) - RabbitMQ (dev forwarded)"
	@echo "  • $(RABBITMQ_UI_PORT) - интерфейс RabbitMQ (dev only)"
	@echo "  • $(PGADMIN_PORT) - pgAdmin (dev only)"

validate: ## Проверить доступность сервисов по HTTP
	@printf "$(YELLOW)Проверка работы сервисов...$(NC)\n"
	@printf "Приложение, база и Redis (http://localhost:$(APP_PORT)/health/ready): "
	@curl -sf -o /dev/null -w "%{http_code}" http://localhost:$(APP_PORT)/health/ready \
		&& printf " $(GREEN)✓$(NC)\n" \
		|| printf " $(RED)✗$(NC)\n"
	@printf "pgAdmin (http://localhost:$(PGADMIN_PORT)): "
	@curl -sf -o /dev/null -w "%{http_code}" http://localhost:$(PGADMIN_PORT)/misc/ping \
		&& printf " $(GREEN)✓$(NC)\n" \
		|| printf " $(RED)✗$(NC)\n"
	@printf "RabbitMQ (http://localhost:$(RABBITMQ_UI_PORT)): "
	@curl -sf -o /dev/null -w "%{http_code}" http://localhost:$(RABBITMQ_UI_PORT) \
		&& printf " $(GREEN)✓$(NC)\n" \
		|| printf " $(RED)✗$(NC)\n"
	@echo ""
	@printf "$(YELLOW)Статус контейнеров:$(NC)\n"
	@$(COMPOSE) ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}"

clean: ## Удалить контейнеры и тома
	$(COMPOSE) down -v
	@printf "$(RED)! Контейнеры и данные БД удалены$(NC)\n"

clean-all: ## Полная очистка (контейнеры, образы, тома)
	$(COMPOSE) down -v --rmi all
	@printf "$(GREEN)✓ Выполнена полная очистка$(NC)\n"

dev-reset: clean-all setup ## Сброс среды разработки
	@printf "$(GREEN)✓ Среда разработки сброшена и перезапущена!$(NC)\n"

clean-prod: ## Удалить prod контейнеры и тома
	$(COMPOSE_PROD) down -v
	@printf "$(RED)! Prod контейнеры и данные БД удалены$(NC)\n"

clean-all-prod: ## Полная очистка prod (контейнеры, образы, тома)
	$(COMPOSE_PROD) down -v --rmi all
	@printf "$(GREEN)✓ Выполнена полная очистка prod$(NC)\n"

prod-reset: clean-all-prod rebuild-prod up-prod ## Сброс prod среды
	@printf "$(GREEN)✓ Prod среда сброшена и перезапущена!$(NC)\n"

.DEFAULT_GOAL := help
