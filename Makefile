COMPOSE = docker compose -f docker-compose.yml

.PHONY: all up build down reset logs test

all: up

# Build and start in the background.
up:
	$(COMPOSE) up -d --build

build:
	$(COMPOSE) build

# Stop containers. Data volumes (database and uploads) are kept.
down:
	$(COMPOSE) down

# DESTRUCTIVE: deletes the database and all uploaded images.
reset:
	@echo "This deletes ALL users, posts and images. Type 'yes' to continue:" && read ans && [ "$$ans" = "yes" ]
	$(COMPOSE) down -v

logs:
	$(COMPOSE) logs -f server

# Backend API tests (needs a PostgreSQL reachable with the .env credentials; uses database social_test).
test:
	cd server && npm test
