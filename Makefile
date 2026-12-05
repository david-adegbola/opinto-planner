.PHONY: up down logs migrate seed test test-e2e lint typecheck build shell-api shell-web

COMPOSE := docker compose

up:
	$(COMPOSE) up -d --build

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

migrate:
	$(COMPOSE) exec api pnpm --filter @uef-planner/db migrate

seed:
	$(COMPOSE) exec api pnpm --filter @uef-planner/db seed

test:
	$(COMPOSE) exec api pnpm -r test

test-e2e:
	$(COMPOSE) exec api pnpm --filter @uef-planner/db seed
	$(COMPOSE) --profile e2e run --rm playwright sh -c "cd /app/apps/web && ./node_modules/.bin/playwright test"

lint:
	$(COMPOSE) exec api pnpm -r lint

typecheck:
	$(COMPOSE) exec api pnpm -r typecheck

build:
	$(COMPOSE) exec api pnpm -r build

shell-api:
	$(COMPOSE) exec api sh

shell-web:
	$(COMPOSE) exec web sh
