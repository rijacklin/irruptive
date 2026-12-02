# Irruptive

[![Node.js requirement][node-requirement]](https://nodejs.org/en/download)
[![TypeScript][typescript]](https://www.typescriptlang.org/)

| Package  | Irruptive                                                                                                        |
| -------- | ---------------------------------------------------------------------------------------------------------------- |
| Source   | https://github.com/rijacklin/irruptive                                                                           |
| Stack    | TypeScript, React, Vite, TanStack Router, TanStack Query, tRPC, Express, PostgreSQL, Kysely, Better Auth, Vitest |
| Keywords | work orders, AI, structured output, tRPC, API, authorization                                                     |

[node-requirement]: https://img.shields.io/badge/Node.js-22%2B-5FA04E
[typescript]: https://img.shields.io/badge/TypeScript-5.9-3178C6

<br/>

---

> AI's sudden entry into the traditional work-order workflow

<img width="2017" height="788" alt="Screenshot 2026-08-17 153715" src="https://github.com/user-attachments/assets/8ad6d0a7-9cd2-41d5-8b27-0572193118f1" />
&nbsp;

Irruptive is an AI-first, work-order management application.

<details>
  <summary>Example of generated AI analysis on a work order</summary>
  &nbsp;
  <img width="1415" height="686" alt="Screenshot 2026-08-17 161129" src="https://github.com/user-attachments/assets/69b186c1-65d2-474d-905f-eefe26c08020" />
</details>

## Prerequisites

- Node.js 22 or newer
- npm 11 or newer
- Docker with Docker Compose (for PostgreSQL)

## Local development setup

Install the dependencies and create local environment file:

```bash
npm install
cp .env.example .env
```

Start PostgreSQL, wait for it to become healthy, and apply the existing database migrations:

```bash
npm run db:setup
```

Generate a strong Better Auth secret (at least 32 charcters) and place it in `.env`. Better Auth's [docs](https://better-auth.com/docs/installation#set-environment-variables) recommend using `openssl rand -base64 32` to manually generate this key.

Afterwards, generate the local admin account:

```bash
npm run auth:bootstrap-admin
```

Start each application in a separate terminal:

```bash
npm run dev:web
npm run dev:api
npm run dev:worker
```

The frontend is available at `http://localhost:5173`. The API listens at `http://localhost:3000`; verify it with:

Liveness probe for the api exists at your api's configured address. For example, using `http://localhost:3000` for the api:

```bash
curl http://localhost:3000/health
```

### API

The application API is a [tRPC](https://trpc.io) router mounted at `/api/trpc`
(`apps/api/src/trpc`). Every procedure requires a Better Auth session cookie;
authentication itself lives at `/api/auth`. The React app imports only the
router's types (`@irruptive/api/trpc`), so procedure inputs and outputs are
checked end to end without a hand-written contract package. Responses use the
[superjson](https://github.com/flightcontrolhq/superjson) transformer, so dates
arrive in the browser as `Date` objects.

Expected failures carry a stable `appCode` (for example `WORK_ORDER_NOT_FOUND`
or `AI_PROVIDER_TIMEOUT`) typed as a union on the client. Work-order responses
include the caller's `permissions`, so the UI shows only the controls the server
allows. Work-order lists use cursor pagination.

### Web app

The React app (`apps/web`) uses [TanStack Router](https://tanstack.com/router)
with file-based routes in `apps/web/src/routes`. The router's Vite plugin
regenerates `apps/web/src/routeTree.gen.ts` whenever `npm run dev:web` or
`npm run build` runs; commit that file and never edit it by hand. Typechecking
and tests read the committed copy.

- Routes under `_authenticated` require a session. Signed-out users go to
  `/login?redirect=…` and return to that page after signing in.
- Route params and search params are validated with Zod, so the details page
  receives a branded `WorkOrderId`.
- Route loaders start tRPC queries before the page renders, and links preload a
  route's data on hover or focus. TanStack Query still owns caching and
  invalidation.
- In development, the router devtools appear in the corner of the page.

### Database access

Repositories use [Kysely](https://kysely.dev) over the existing `pg` pool. Row
types in `packages/database/src/generated/database.ts` are generated from the
migrated schema. After adding a migration, apply it and regenerate:

```bash
npm run db:migrate
npm run db:codegen
```

`npm run codegen:verify -w @irruptive/database` fails if the generated types are
out of date.

### Logging

The API writes structured JSON logs with [pino](https://getpino.io). Every tRPC
call is logged with its request ID, procedure path, user ID, duration, and
outcome; work-order content is never logged. Set `LOG_LEVEL` in `.env`. Logs are
pretty-printed unless `NODE_ENV=production`. Responses include an
`x-request-id` header to correlate client reports with server logs.

### Optional AI analysis

AI configuration is entirely optional. Currently, OpenAI is the only provider supported. To enable, place the following in your local environment file:

```dotenv
AI_PROVIDER=openai
AI_MODEL=your-structured-output-capable-model
AI_API_KEY=your-api-key
AI_TIMEOUT_MS=15000
```

Successful analyses are stored as separate history records with provider, model, and prompt version metadata.

```bash
npm run db:setup
```

## Verification

Run the main checks without changing source files:

```bash
npm run verify
```

This checks formatting, lint, and types, runs the non-database Node and frontend
tests, and builds the workspaces. Build outputs are generated in ignored
directories. Use `npm run format` explicitly to apply formatting fixes.
`npm test` runs only the non-database tests; it does not require PostgreSQL.

For database or API changes, also run the PostgreSQL integration checks:

```bash
docker compose up -d --wait postgres
npm run verify:integration
```

Set `TEST_DATABASE_URL` in `.env` to a dedicated test database, separate from
`DATABASE_URL`. Integration tests modify test data. `verify:integration` applies
test database migrations and runs the `integration` Vitest project: API
`*.integration.test.ts` suites and database migration/repository tests. It does
not repeat formatting, lint, typechecking, non-database tests, or builds.
Run both verification commands when changing test selection or verification
scripts, and for a complete local check.

For a focused API integration run, use `npm run test:api:integration`; this
migrates the test database and runs all API integration suites. Normal automated
tests use fake or mocked AI providers and never call a paid AI API.
