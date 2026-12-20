# social Media app – Docker + PostgreSQL

## Quick start (local)

1. Copy the environment template and fill in real values:

       cp .env.example .env
       # set DB_PASSWORD, and JWT_SECRET (openssl rand -base64 48)

2. Start everything:

       docker compose up -d --build

- App:       http://localhost:3000
- API:       http://localhost:8800  (health: `/api/health`)
- Database:  PostgreSQL 16, service `db`, not exposed to the host

The API refuses to start if `JWT_SECRET` is missing, shorter than 32 characters, or still the placeholder from `.env.example`. This is intentional.

## Data and persistence

| What       | Where                         | Survives `docker compose down`? |
|------------|-------------------------------|---------------------------------|
| Database   | volume `db_data`              | yes                             |
| Images     | volume `uploads`              | yes                             |

- Schema changes are applied automatically when the API starts (`server/migrations/`). Existing data is kept.
- `docker compose down` keeps data. `make reset` (or `docker compose down -v`) **deletes all users, posts and images**.

## Changing configuration

- `DB_USER`, `DB_PASSWORD`, `DB_NAME` are read when the database is first created. Changing them later requires a fresh database volume, which means losing data. Change the password inside Postgres instead (`ALTER USER`) if the data must stay.
- `REACT_APP_API_URL` is baked into the frontend at build time. After changing it, rebuild: `docker compose build client && docker compose up -d`.

## Useful commands

    docker compose logs -f server
    docker compose exec db psql -U postgres -d social
    docker compose exec db psql -U postgres -d social -c "SELECT id, username FROM users;"
    make test          # backend API tests (needs a reachable Postgres, uses database social_test)

## Production deployment

1. Set real values in `.env`:
   - `JWT_SECRET`: 48+ random bytes.
   - `DB_PASSWORD`: strong and unique.
   - `CLIENT_URL=https://app.example.com`
   - `REACT_APP_API_URL=https://api.example.com`
   - `COOKIE_SECURE=true` (sessions are HttpOnly and Secure).
2. Put TLS in front of both services (for example Caddy, Traefik, or a cloud load balancer). Each service listens on plain HTTP inside the host.
3. If a proxy sits in front of the API, set `TRUST_PROXY=true` so rate limits use the real client IP.
4. Rebuild the client with the public API URL: `docker compose build client`.
5. Back up the `db_data` and `uploads` volumes regularly.

Frontend and API must share a site (for example `app.example.com` and `api.example.com`). The session cookie is `SameSite=Lax`, so cross-site embedding is not supported.

## Running without Docker (development)

1. Start PostgreSQL and create database `social`.
2. API:
       cd server && npm install
       DB_PASSWORD=... JWT_SECRET=... npm run dev
   Without `JWT_SECRET` in development, a temporary secret is generated and sessions reset on restart.
3. Client:
       cd client && npm install && npm start
   Uploads go to `client/public/upload` unless `UPLOAD_DIR` is set.
