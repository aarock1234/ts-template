# Repository guidance

- Read relevant existing files before editing.
- Preserve the runtime and dependency baselines in `package.json` and use `pnpm`.
- Preserve setup feature markers in marked files. <!-- [setup] -->
- Do not hand-reformat generated files (`lib/ai/prompts.generated.ts`). <!-- [ai] -->
- Do not hand-reformat generated migrations under `lib/db/migrations/`. <!-- [database] -->
- Expand every nonempty object literal and object type onto multiple lines, one property per line (enforced by `@stylistic/list-style`).
- Keep prompts in `prompts/` Markdown files and run `pnpm generate` after editing them. Use `prompt-architect` when authoring or revising prompts. <!-- [ai] -->
- Validate untrusted JSON at its receiving boundary with Zod.
- Never add, write, run, propose, or plan tests unless explicitly requested. Type checking, linting, and formatting checks are separate; `pnpm check` runs all three and no tests.
- Keep log messages lowercase except proper nouns and use Pino object-first logging (`{ err }`).
- **Documentation**: Keep engineering docs flat in `README.md`, `AGENTS.md`, and (when needed) flat `docs/<domain>.md` with one owner per topic. Update existing canonical docs in place (or add concise comments beside the code); never add nested `docs/` subdirectories, `plans/` archives, dated roadmaps, or sub-directory `README.md` files. Track cross-project work, backlog, and pending approvals in `~/Documents/agent-work/ROADMAP.md` and keep at most one living `ledger.md` per active `~/Documents/agent-work/<task>/` folder.
