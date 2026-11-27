# Imports, exports, naming, and comments

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Import Order](#ts-import-order)
- [Exports](#ts-exports)
- [Naming Conventions](#ts-naming)
- [Comments](#ts-comments)

<a id="ts-import-order"></a>

### Import Order

Use groups separated by a blank line: Node builtins (`node:`), external packages, internal modules, then relative imports. Omit empty groups. Keep side-effect imports explicit and commented; put them last when their ordering has no semantic requirement.

```typescript
import { readFile } from 'node:fs/promises';

import { z } from 'zod';
import { PrismaClient } from '@prisma/client';

import { config } from '@/config';
import { logger } from '@/lib/logger';

import { UserService } from './user.service';
import type { User } from './user.service';

import './side-effects'; // side-effect imports last with comment
```

**`import type` vs regular imports:** Use `import type` for types/interfaces (erased at compile time). Regular imports for runtime values. This makes runtime dependencies explicit and avoids introducing a runtime edge for a type-only dependency. It does not repair an existing runtime dependency cycle.

Do not automatically reorder a polyfill, registration import, or other initializer whose execution order matters. The dependency graph and runtime behavior take precedence over cosmetic grouping.

Match import specifiers to the actual runtime or bundler. TypeScript `paths` changes checker resolution; it does not rewrite emitted imports or install a runtime resolver. Preserve the target project's alias and extension conventions, and do not copy the template's bundler resolution into emitted Node code without a matching runtime contract. For workspace or external packages, import their declared public entrypoints rather than aliasing their implementation directories into the consumer.

Sources: [TypeScript paths and emitted imports](https://www.typescriptlang.org/docs/handbook/modules/reference.html#paths), [Node package entrypoints](https://nodejs.org/api/packages.html#package-entry-points).


<a id="ts-exports"></a>

### Exports

**Inline exports.** Export at the declaration site, not at the bottom of the file. This is this guide's convention — the export travels with the code, so intent is visible immediately and refactors don't require updating a separate list.

```typescript
// GOOD: inline export
export const MAX_RETRIES = 3;

export type UserConfig = {
	timeout: number;
	retries: number;
};

export function getUser(id: string): Promise<User | null> {
	return db.user.findUnique({ where: { id } });
}

export class UserService {
	constructor(private readonly db: Database) {}
}
```

```typescript
// BAD: bottom-of-file export list
const MAX_RETRIES = 3;

type UserConfig = {
	timeout: number;
	retries: number;
};

function getUser(id: string): Promise<User | null> {
	return db.user.findUnique({ where: { id } });
}

class UserService {
	constructor(private readonly db: Database) {}
}

export { MAX_RETRIES, UserConfig, getUser, UserService }; // DON'T DO THIS
```

**Named exports over default exports.** Named exports are grep-friendly, refactor-safe, and give consistent names across the codebase. Default exports create ambiguity — the consumer can name the import anything, making it harder to trace usage.

```typescript
// GOOD: named export
export function createLogger(name: string): Logger {
	// ...
}

// BAD: default export
export default function createLogger(name: string): Logger {
	// ...
}
```

The one exception: framework conventions that require default exports (e.g. Next.js pages, Remix routes). Follow the framework's convention in those cases.

**`export type` for type-only exports.** Mirrors `import type` — erased at compile time, keeps the runtime bundle clean.

```typescript
export type UserId = Brand<string, 'UserId'>;
export type ApiResponse = { data: unknown; status: number };
```

An intentional public package entrypoint may re-export selected declarations from implementation modules. Keep that facade explicit, including type-only re-exports, and preserve an established public contract. Implementation files still export at the declaration site.


<a id="ts-naming"></a>

### Naming Conventions

| Category          | Convention      | Examples                              |
| ----------------- | --------------- | ------------------------------------- |
| Classes           | PascalCase      | `UserService`, `HttpClient`           |
| Interfaces/Types  | PascalCase      | `UserConfig`, `ApiResponse`           |
| Functions/Methods | camelCase       | `getUser`, `processItems`             |
| Variables         | camelCase       | `userId`, `isActive`                  |
| Booleans          | `is/has/should/can` prefix | `isActive`, `hasPermission`, `shouldRetry` |
| Constants         | camelCase       | `defaultTimeout`, `maxRetries`        |
| Module constants  | SCREAMING_SNAKE | `MAX_RETRIES`, `DEFAULT_TIMEOUT`      |
| Const obj (name)  | PascalCase      | `Status`, `PriorityLevel`             |
| Const obj (keys)  | SCREAMING_SNAKE | `Status.PENDING`, `Status.ACTIVE`     |
| Zod schemas       | camelCase       | `userSchema`, `createUserSchema`      |
| Files             | kebab-case      | `user-service.ts`, `http-client.ts`   |
| Type parameters   | Single char     | `T`, `K`, `V` or descriptive `TInput` |

**Boolean names** should read as yes/no questions. This applies to variables, properties, parameters, and functions that return booleans.

```typescript
// GOOD: reads as a question
const isValid = schema.safeParse(data).success;
const hasChildren = node.children.length > 0;
function shouldRetry(attempt: number, error: Error): boolean { /* ... */ }

// BAD: ambiguous — is this a noun, a verb, an adjective?
const valid = schema.safeParse(data).success;
const children = node.children.length > 0;
function retry(attempt: number, error: Error): boolean { /* ... */ }
```


<a id="ts-comments"></a>

## Comments

Use Go-style doc comments: a plain comment directly above the declaration explaining what it does and why. No section comments, banners, or visual separators.

```typescript
// BAD: section banners / visual separators
// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

const userSchema = z.object({
	// ...
});

// BAD: other banner styles
// ========================
// Helper functions
// ========================

// ********** Constants **********

/* ---- Middleware ---- */
```

```typescript
// GOOD: doc comment above the declaration when clarification is needed
// Validates user input before persistence; strips unknown keys.
const userSchema = z.object({
	// ...
});

// Retries with exponential backoff; gives up after the configured max attempts.
async function fetchWithRetry(url: string, options: FetchOptions): Promise<Response> {
	// ...
}
```

**Rules:**

- Comment directly above the thing you're documenting (function, type, const, class).
- Explain _what_ or _why_, not _what section we're in_.
- If code is self-explanatory, don't comment at all.
- Never use decorative separators (`---`, `===`, `***`, `////`, etc.) to create visual sections.
- Use file/module boundaries (separate files) to organize code into sections, not comments.

