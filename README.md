# ts-template

An opinionated, AI-first TypeScript project template on [Next.js](https://nextjs.org). Batteries included:

- structured and streaming LLM output via [AI SDK](https://ai-sdk.dev), with typed markdown prompts <!-- [ai] -->
- PostgreSQL via [Drizzle](https://orm.drizzle.team) <!-- [database] -->
- a multi-stage Docker build and a Compose stack <!-- [docker] -->
- validated environment config, structured logging with request IDs, and typed error responses
- retry and bounded-concurrency helpers, and CLI scripting

<!-- [setup] -->

## Quick Start

Create a project from the template, then choose the features you need. Setup removes the rest, strips its markers, refreshes the lockfile, and deletes itself:

```bash
pnpm install
pnpm template:setup                               # interactive
pnpm template:setup --yes                         # keep everything
pnpm template:setup --yes --no-ai --no-docker     # drop AI and Docker
```

Flags: `--name` (defaults to the directory name), `--ai`, `--database`, and `--docker` (each defaults to keeping the feature; prefix with `no-` to drop it), and `--yes` to skip the form.

<!-- [/setup] -->

## Setup

```bash
pnpm install
cp .env.example .env
pnpm dev
```

Edit `.env` with your own values first; [Configuration](#configuration) lists them.

## Project Structure

- `app/`: Next.js App Router (pages, layouts, route handlers)
- `app/documents/`: example pages that save a document and stream its summary <!-- [database] -->
- `lib/ai/`: AI SDK utilities (provider, typed prompts, structured output) <!-- [ai] -->
- `lib/config/`: Zod-validated environment config
- `lib/db/`: Drizzle ORM (connection, schema, migrations) <!-- [database] -->
- `lib/documents/`: the documents example (queries, summary contract, streaming summary) <!-- [runtime-secrets] -->
- `lib/http/`: request validation, error responses, request IDs
- `lib/concurrency.ts`: bounded parallel execution (p-limit)
- `lib/errors.ts`: application error types
- `lib/log.ts`: Pino structured logger, with a per-request child logger
- `lib/retry.ts`: exponential backoff with jitter
- `lib/server-only.ts`: runtime guard for server-only modules
- `prompts/`: Markdown prompt templates <!-- [ai] -->
- `proxy.ts`: assigns every API request an ID
- `scripts/`: CLI scripts (run with tsx)
- `Dockerfile`: multi-stage build: deps, builder, production <!-- [docker] -->
- `compose.yaml`: the app and PostgreSQL <!-- [docker] -->

## Development

Read [AGENTS.md](AGENTS.md) for repository instructions. Detailed language guidance lives in the local [typescript-style skill](.agents/skills/typescript-style/SKILL.md). Tests require an explicit request.

| Command          | Description                         |
| ---------------- | ----------------------------------- |
| `pnpm dev`       | Start Next.js dev server            |
| `pnpm build`     | Production build                    |
| `pnpm lint`      | Lint with ESLint                    |
| `pnpm lint:fix`  | Lint and apply fixes                |
| `pnpm format`    | Format with Prettier                |
| `pnpm generate`  | Run every `generate:*` script       |
| `pnpm typecheck` | Generate types, then type check     |
| `pnpm check`     | Typecheck, lint, and format check   |
| `pnpm test`      | Run Vitest                          |
| `pnpm clean`     | Remove build output and type caches |

<!-- [ai] -->

### Prompts

Prompts live in `prompts/*.md` and use `{{DIRECTIVE}}` placeholders. `pnpm generate` derives the prompt names and the variables each one requires into `lib/ai/prompts.generated.ts`, so `loadPrompt` rejects an unknown prompt or a missing variable at compile time. Commit the generated file; CI fails when it is stale.

<!-- [/ai] -->

<!-- [database] -->

### Database

| Command            | Description                     |
| ------------------ | ------------------------------- |
| `pnpm db:generate` | Generate migration from schema  |
| `pnpm db:migrate`  | Apply pending migrations        |
| `pnpm db:push`     | Push schema directly (dev only) |
| `pnpm db:studio`   | Open Drizzle Studio GUI         |

<!-- [database-docker] -->

Start the bundled PostgreSQL on localhost:5432, then apply the migrations:

```bash
docker compose up -d postgres
pnpm db:migrate
```

<!-- [/database-docker] -->

To use an external database, set `DATABASE_URL` in `.env`.

<!-- [/database] -->

### Scripts

Run a CLI script with the `script` helper, which loads `.env` when it exists:

```bash
pnpm script scripts/your-script.ts
```

<!-- [ai] -->

`scripts/example.ts` summarizes text into structured output:

```bash
pnpm script scripts/example.ts --input "your text here"
```

<!-- [/ai] -->

Invoke `tsx` directly if you need different env loading:

```bash
pnpm tsx --env-file=.env scripts/your-script.ts
```

<!-- [docker] -->

### Docker

```bash
docker compose up --build   # build and start the stack
docker compose down         # stop all services
```

<!-- [database] -->

Inside Compose the app always connects to the bundled PostgreSQL; other variables come from `.env` when it exists.

<!-- [/database] -->

<!-- [/docker] -->

### HTTP Endpoints

- `GET /livez`: liveness, the process is serving requests
- `GET /readyz`: readiness, the database answers a query <!-- [database] -->
- `GET /api/documents`: list the most recent documents <!-- [database] -->
- `POST /api/documents`: save a document from a JSON `title` and `content` <!-- [database] -->
- `GET /api/documents/:id`: fetch one document <!-- [database] -->
- `POST /api/documents/:id/summary`: stream a structured summary of a document <!-- [ai] [database] -->

A failed API request answers with `{ "error": { "code", "message" } }` and carries an `x-request-id` header that also appears on its log lines.

### Releases

Pushing a `v*.*.*` tag runs the CI checks and publishes a GitHub Release with generated notes:

```bash
git tag v1.2.3
git push origin v1.2.3
```

## Configuration

Configured via environment variables. Copy `.env.example` to `.env` to get started.

- `DATABASE_URL` (required): PostgreSQL connection URL <!-- [database] -->
- `OPENROUTER_API_KEY` (required): OpenRouter API key <!-- [ai] -->
- `LOG_LEVEL` (default `info`): debug, info, warn, error
- `NODE_ENV` (default `development`): development, production, test
- `SKIP_ENV_VALIDATION`: set to `true` to leave the required variables unvalidated, for CI and builds without secrets <!-- [runtime-secrets] -->

## License

[Elastic License 2.0](LICENSE)
