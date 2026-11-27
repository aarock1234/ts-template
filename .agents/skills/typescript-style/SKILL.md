---
name: typescript-style
description: Apply TypeScript and TSX style when writing, editing, refactoring, or reviewing .ts/.tsx files. Covers readable code, imports and exports, type safety, Zod boundaries, errors, async ownership, design, and project structure. Read the topic references that match the change.
---

# TypeScript style

Write explicit, readable, idiomatic code with small focused functions and purposeful spacing. Preserve domain meaning in types and data. Add an abstraction only when it makes the present code easier to understand or protects a real boundary.

## How to navigate

1. Read the repository's instructions and relevant existing files. Inspect its TypeScript version, runtime, package scripts, and library versions before choosing APIs.
2. Read [principles and applicability](references/foundations.md) and [module conventions](references/modules.md) for every code change.
3. Use the task table below to open the relevant topic directly. Read its local contents list, then the matching sections and their linked dependencies. Follow links beside the affected rule, returning to the table when the concern changes. A change spanning several concerns needs several rows; unrelated topics can stay unloaded.
4. Before finishing, revisit the applicable sections against the actual diff. Check that moving logic did not lose error handling, ownership, or a domain constraint. Report any deliberate exception and its reason.

Use the configured TypeScript reference project as the primary concrete example when available; the conventional local location is `~/Documents/Coding/ts-template`. Read the matching files before implementing: `lib/errors.ts`, `lib/log.ts`, `lib/config/env.ts`, `lib/concurrency.ts`, `lib/retry.ts`, `lib/ai/prompts.ts`, and `app/` are starting points, not a requirement to copy their whole architecture. Its current layout uses `lib/` and `prompts/` at the root. If the template is unavailable, use the repository's existing structure and these references.

## Find the guidance for this change

| When changing…                                                                                   | Read…                                                                                                    |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Imports, exports, file names, comments                                                           | [Modules](references/modules.md)                                                                         |
| Functions, guards, ternaries, variables, object layout                                           | [Functions and formatting](references/functions.md)                                                      |
| Unions, narrowing, `satisfies`, absence, indexed reads, dictionaries, immutable views, constants | [Types and data modeling](references/types.md)                                                           |
| Branded IDs, mapped/conditional/template literal types, reusable type operators                  | [Advanced type tools](references/type-tools.md)                                                          |
| API input, JSON, config, model output, Zod v4 schemas                                            | [Validation](references/validation.md), then [errors](references/errors.md)                              |
| Failures, expected outcomes, error classes                                                       | [Errors and outcomes](references/errors.md), then [logging](references/logging.md)                       |
| Classes, dependency configuration, inheritance                                                   | [Classes](references/classes.md)                                                                         |
| Promises, parallel work, limits, cancellation, retries                                           | [Async](references/async.md), then [HTTP ownership](references/http.md) for network work                 |
| Fetch wrappers, timeouts, response parsing, request lifetime                                     | [HTTP](references/http.md), [validation](references/validation.md), and [async](references/async.md)     |
| File boundaries, layers, dependency wiring                                                       | [Architecture](references/architecture.md), then [design](references/design.md)                          |
| Repeated shapes, domain states, persisted facts, jobs, prompts                                   | [Design](references/design.md)                                                                           |
| React components, props, derived state, list keys, events, effects                               | [React and TSX contracts](references/react.md), then [async ownership](references/async.md) for promises |
| Logs, error reporting, sensitive fields                                                          | [Logging](references/logging.md)                                                                         |
| Dependencies, type checking, linting, formatting                                                 | [Workflow](references/workflow.md)                                                                       |

## Scope and working constraints

- Use `pnpm`; use `pnpm dlx` for one-off tools. Do not switch to npm or npx.
- Optimize for a human reading the whole operation. Expand every nonempty object literal and object type, including one-property options, nested records, schema shapes, and return values. See [object layout](references/functions.md#ts-object-literals) for examples and exceptions.
- Formatter compliance is not a readability review. Preserve a continuous, explicit workflow with purposeful spacing; separate I/O, boundary validation, domain rules, and presentation for actual ownership reasons, not a quota of files or layers.
- Readability and the user's explicit instructions govern the application of these conventions. Framework-required exports, public contracts, generated files, and installed versions can need documented exceptions.
- Use the repository's compiler and runtime targets. TypeScript 5.0 is the historical baseline; a newer example is not permission to raise a project's minimum version.
- Keep prompts in dedicated Markdown files, using the repository's prompt loader and validated placeholders. Use the `prompt-architect` skill when authoring or improving prompts.
- Never add, write, run, propose, or plan tests unless the user explicitly requests them. Type checking, linting, and formatting checks are separate; inspect scripts first so an aggregate command does not run tests indirectly.

## Maintaining the guidance

The topic references contain the guidance, examples, and exceptions. Link directly to the relevant section when explaining a finding; distinguish a correctness issue from a contextual style preference. Add missing guidance to its owning topic rather than copying a new rulebook into project instructions.

Existing section anchors preserve working links. When moving a section, update its incoming links or keep a compatible anchor.

[STYLE.md](STYLE.md) remains a compatibility index for older links. Detailed guidance lives only in the topic references.
