# Development commands and checks

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Tools](#ts-tools)
- [Type Checking](#ts-typechecking)
- [Dependency Management](#ts-dependencies)
- [Code Quality](#ts-formatting)
- [Linting](#ts-linting)
- [Repository Baseline and Migrations](#ts-repository-baseline-and-migrations)

<a id="ts-quick-reference"></a>

## Quick Reference


<a id="ts-tools"></a>

### Tools

```bash
pnpm typecheck               # type check without building
pnpm lint                    # lint with @typescript-eslint
pnpm format:check            # check formatting
```


<a id="ts-workflow"></a>

## Development Workflow


<a id="ts-typechecking"></a>

### Type Checking

Add to `package.json`:

```json
{
	"scripts": {
		"typecheck": "tsc --noEmit"
	}
}
```

```bash
pnpm typecheck               # type check only
```

**When to use:** During development, pre-commit hooks, CI/CD. Prefer over full build for quick validation.

The script above is the standalone baseline, not a replacement for framework setup. The template uses `next typegen && tsc --noEmit` so generated route types exist. Inspect and use the target repository's actual script before changing it.


<a id="ts-dependencies"></a>

### Dependency Management

```bash
pnpm add package-name@latest           # add dependency
pnpm add -D package-name@latest        # dev dependency
pnpm update --recursive --latest       # update all (never run unless explicitly asked)
```


<a id="ts-formatting"></a>

### Code Quality

Add to `package.json`:

```json
{
	"scripts": {
		"format:check": "prettier --check .",
		"format": "prettier --write ."
	}
}
```

```bash
pnpm format:check              # check format
pnpm format                    # fix format
pnpm typecheck                 # full check
```


<a id="ts-linting"></a>

### Linting

Use `@typescript-eslint` to enforce style rules from this guide.

```json
{
	"scripts": {
		"lint": "eslint .",
		"lint:fix": "eslint . --fix"
	}
}
```

**Key rules that enforce this guide:**

- `@typescript-eslint/no-explicit-any` — prevents `any` usage
- `@typescript-eslint/consistent-type-imports` — enforces `import type`
- `@typescript-eslint/no-unused-vars` — catches dead code
- `@typescript-eslint/prefer-nullish-coalescing` — enforces `??` over `||`
- `@typescript-eslint/no-floating-promises` — catches unhandled async errors

These commands assume the configuration selects the TypeScript files, as the template's flat config does. Typed rules need the repository's type-information setup. The template also enables no-misused-promises, switch-exhaustiveness-check, no-non-null-assertion, and require-await. Reuse existing compiler/linter diagnostics before adding a hook rule. A green no-floating-promises check alone does not prove a `void` promise has a rejection owner; that form is ignored by default.


Sources: [reference 1](https://typescript-eslint.io/rules/no-floating-promises/#ignorevoid), [reference 2](https://typescript-eslint.io/rules/return-await/).

<a id="ts-repository-baseline-and-migrations"></a>

## Repository Baseline and Migrations

Before changing TypeScript, read the relevant files in `~/Documents/Coding/ts-template` when available, along with the target repository's local instructions, package manifest, compiler settings, and nearby implementation. The template is a concrete example of readable organization; the target project's runtime and framework still determine compatible APIs and file conventions.

The current template uses root-level `app/`, `lib/`, `prompts/`, and `scripts/` directories. It uses `node:` imports before packages, Pino's object-first logging, Markdown prompts with validated placeholders, explicit async options, and focused helpers. Preserve these useful conventions while recognizing template limitations documented in the relevant rules; existing code is evidence, not infallible authority.

Use the repository's actual named type-checking, linting, and formatting scripts. The template's type check generates Next.js types before invoking TypeScript. Inspect composite commands before using them; a familiar name does not establish what the command runs. Dependency updates and broad toolchain migrations are separate work, not an incidental effect of a style edit.

When updating an established pattern, preserve its public contract or describe the intentional migration. Check runtime availability as well as TypeScript's type declarations. Keep a focused change readable across all affected call sites rather than introducing compatibility layers with no remaining caller. Do not migrate unrelated code just to make a small task look uniform.

After editing, read the resulting files as a maintainer: verify names, spacing, failure boundaries, examples, and applicable exceptions. Compiler and formatter success do not replace that review.

Related: [Project structure](architecture.md#ts-project-structure), [type checking](workflow.md#ts-typechecking), [logging contract](logging.md#ts-logging).

