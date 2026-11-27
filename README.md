# ts-template

An opinionated, AI-first TypeScript project template. Batteries included: structured LLM output via [AI SDK](https://ai-sdk.dev), markdown prompt templating, PostgreSQL via [Drizzle](https://orm.drizzle.team), structured logging, and CLI scripting.

## Quick Start

```bash
pnpm install
cp .env.example .env
# edit .env with your OPENROUTER_API_KEY and DATABASE_URL
pnpm dev
```

## Project Structure

```
ts-template/
├── app/                  Next.js App Router (pages, layouts, route handlers)
├── lib/
│   ├── ai/               AI SDK utilities (provider, prompts, structured output)
│   ├── config/           Zod-validated environment config
│   ├── db/               Drizzle ORM (connection, schema, migrations)
│   ├── concurrency.ts    Bounded parallel execution (p-limit)
│   ├── errors.ts         Application error types
│   ├── log.ts            Pino structured logger
│   ├── retry.ts          Exponential backoff with jitter
│   └── server-only.ts    Runtime guard for server-only modules
├── prompts/              Markdown prompt templates
├── scripts/              CLI scripts (run with tsx)
├── Dockerfile            Multi-stage: deps, builder, production
└── compose.yaml          App and PostgreSQL
```

## Development

Read [AGENTS.md](AGENTS.md) for repository instructions. Tests require an explicit request.

| Command          | Description                         |
| ---------------- | ----------------------------------- |
| `pnpm dev`       | Start Next.js dev server            |
| `pnpm build`     | Production build                    |
| `pnpm lint`      | Lint with ESLint                    |
| `pnpm lint:fix`  | Lint and apply fixes                |
| `pnpm format`    | Format with Prettier                |
| `pnpm typecheck` | Type check without building         |
| `pnpm check`     | Typecheck, lint, and format check   |
| `pnpm test`      | Run Vitest                          |
| `pnpm clean`     | Remove build output and type caches |

### Database

| Command            | Description                     |
| ------------------ | ------------------------------- |
| `pnpm db:generate` | Generate migration from schema  |
| `pnpm db:migrate`  | Apply pending migrations        |
| `pnpm db:push`     | Push schema directly (dev only) |
| `pnpm db:studio`   | Open Drizzle Studio GUI         |

Start the bundled PostgreSQL on localhost:5432:

```bash
docker compose up -d postgres
```

To use an external database, set `DATABASE_URL` in `.env`.

### Scripts

Run CLI scripts with the `script` helper (loads `.env` if present via `--env-file-if-exists`):

```bash
pnpm script scripts/example.ts --input "your text here"
```

Or invoke `tsx` directly if you need different env loading:

```bash
pnpm tsx --env-file=.env scripts/example.ts --input "your text here"
```

### Docker

```bash
docker compose up --build   # build and start the app with PostgreSQL
docker compose down         # stop all services
```

Inside Compose the app always connects to the bundled PostgreSQL; other variables come from `.env` when it exists.

### HTTP Endpoints

| Route         | Description                               |
| ------------- | ----------------------------------------- |
| `GET /livez`  | Liveness: the process is serving requests |
| `GET /readyz` | Readiness: the database answers a query   |

## Configuration

Configured via environment variables. Copy `.env.example` to `.env` to get started.

| Variable              | Required | Default       | Description                                                                               |
| --------------------- | -------- | ------------- | ----------------------------------------------------------------------------------------- |
| `DATABASE_URL`        | Yes      | —             | PostgreSQL connection URL                                                                 |
| `OPENROUTER_API_KEY`  | Yes      | —             | OpenRouter API key                                                                        |
| `LOG_LEVEL`           | No       | `info`        | debug, info, warn, error                                                                  |
| `NODE_ENV`            | No       | `development` | development, production, test                                                             |
| `SKIP_ENV_VALIDATION` | No       | —             | Set to `true` to leave the required variables unvalidated (CI and builds without secrets) |
