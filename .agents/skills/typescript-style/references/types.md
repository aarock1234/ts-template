# Type safety and data modeling

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Never Use `any` Unless Absolutely Necessary](#ts-typed-values)
- [Order of Preference Examples](#ts-type-preferences)
- [Avoid Non-null Assertion (`!`)](#ts-non-null-assertions)
- [Interface vs Type](#ts-interface-or-type)
- [The `satisfies` Operator](#ts-satisfies)
- [Type Guards and Predicates](#ts-type-guards)
- [Exhaustive Switch](#ts-exhaustive-switch)
- [Readonly and Immutability](#ts-readonly)
- [Null vs Undefined Convention](#ts-absence)
- [Constants and Enums](#ts-constants)
- [Indexed Access and Dictionaries](#ts-indexed-access)

<a id="ts-type-safety"></a>

## Type Safety


<a id="ts-typed-values"></a>

### Never Use `any` Unless Absolutely Necessary

Order of preference: Fully typed -> Generics -> Semi-typed -> `unknown` -> `any` (last resort)

```typescript
// BAD: any everywhere
function findItem(items: any[], id: string): any {
	return items.find(item => item.id === id);
}

// GOOD: named type + generic constraint
type Identifiable = {
	id: string;
};

function findItem<T extends Identifiable>(items: T[], id: string): T | undefined {
	return items.find(item => item.id === id);
}

// GOOD: multiple constraints
type Timestamped = {
	createdAt: Date;
};

function sortByCreation<T extends Identifiable & Timestamped>(items: T[]): T[] {
	return [...items].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

// GOOD: generics for container types
type CacheEntry<T> = {
	data: T;
	expiresAt: number;
};

type Cache<T> = Map<string, CacheEntry<T>>;

function createCache<T>(): Cache<T> {
	return new Map();
}

function cacheGet<T>(cache: Cache<T>, key: string): T | undefined {
	const entry = cache.get(key);

	if (!entry) {
		return undefined;
	}

	if (Date.now() > entry.expiresAt) {
		cache.delete(key);
		return undefined;
	}

	return entry.data;
}

function cacheSet<T>(cache: Cache<T>, key: string, data: T, ttlMs: number): void {
	cache.set(key, {
		data,
		expiresAt: Date.now() + ttlMs,
	});
}

// Usage - type flows through automatically
const userCache = createCache<User>();
cacheSet(userCache, 'user-123', user, 60_000);
const cached = cacheGet(userCache, 'user-123'); // type: User | undefined
```

This preference order is not permission to invent a concrete type for unvalidated input. At an untrusted boundary, `unknown` is the accurate type until validation establishes a narrower contract. The cache constructor has no TTL because expiry is supplied at `cacheSet`; an option should affect behavior or be removed.


<a id="ts-type-preferences"></a>

### Order of Preference Examples

```typescript
// 1. BEST: Fully typed
type ProcessorConfig = {
	timeout: number;
	retries: number;
	endpoint: string;
};

// 2. ACCEPTABLE: Semi-typed with known key types
type ProcessorRegistry = Record<string, ProcessorConfig>;
type HandlerMap = Record<string, (ctx: Context, item: Item) => Promise<void>>;

// 3. ACCEPTABLE: Semi-typed with union values
type StatusMap = Record<string, 'pending' | 'processing' | 'completed'>;

// 4. ACCEPTABLE: unknown for truly dynamic data
function parseJson(json: string): unknown {
	return JSON.parse(json);
}

// 5. Unknown dynamic values stay unknown until their contract is established
type DynamicHandlers = Record<string, unknown>; // narrow or validate before calling a value

// 6. AVOID: Fully untyped
// type BadRecord = Record<any, any>; // DON'T DO THIS
```


<a id="ts-non-null-assertions"></a>

### Avoid Non-null Assertion (`!`)

The `!` operator tells the compiler "trust me, this isn't null" — it silences the type checker without adding any runtime safety. Prefer proper narrowing, optional chaining, or an explicit throw.

```typescript
// BAD: non-null assertion hides potential null bugs
const name = user!.name;
const first = items.find((i) => i.isActive)!;
document.getElementById('root')!.innerHTML = '';

// GOOD: narrow with a check
if (!user) {
	throw new NotFoundError('user');
}

const name = user.name;

// GOOD: optional chaining when null is acceptable
const name = user?.name ?? 'anonymous';

// GOOD: assert with a meaningful error
const root = document.getElementById('root');

if (!root) {
	throw new Error('missing root element');
}

root.innerHTML = '';
```

The only acceptable use is in test code where a preceding assertion guarantees the value exists and the test should fail loudly if it doesn't.


<a id="ts-interface-or-type"></a>

### Interface vs Type

Prefer `type` for most cases. Use `interface` for declaration merging, a clear object-extension hierarchy, or an established class contract. Both interfaces and suitable object type aliases can describe class contracts; this is a convention with contextual exceptions.

```typescript
// PREFERRED: type for data shapes
type User = {
	id: string;
	name: string;
	email: string;
};

// PREFERRED: type for unions
type Status = 'pending' | 'active' | 'completed';

// PREFERRED: type for function signatures
type Handler = (req: Request, res: Response) => Promise<void>;

// USE interface: for class implementation contracts
interface Repository<T> {
	findById(id: string): Promise<T | null>;
	save(item: T): Promise<void>;
}

class UserRepository implements Repository<User> {
	// ...
}
```

**Performance note:** For a complex object-extension hierarchy, `interface extends` can give clearer diagnostics and better checker behavior than large intersections. Keep simple types readable and investigate actual checker bottlenecks before rewriting an established model for performance.

In a module, use `declare global` for a global augmentation:

```typescript
export {};

declare global {
	interface Window {
		applicationVersion?: string;
	}
}
```

The empty export only marks the file as a module; it is not a bottom-of-file list of application exports. Make the declared property optional unless its runtime installation is guaranteed wherever the type applies. Declaration merging changes the checker contract, not the runtime object.

Source: [TypeScript global augmentation](https://www.typescriptlang.org/docs/handbook/declaration-merging.html#global-augmentation).


Sources: [reference 1](https://github.com/microsoft/TypeScript/wiki/Performance#preferring-interfaces-over-intersections).

<a id="ts-satisfies"></a>

### The `satisfies` Operator

Use `satisfies` to check compatibility while retaining the expression's inferred structure. It does not freeze every property to a literal type; contextual typing and normal widening still matter. Available in TypeScript 4.9+.

```typescript
// BAD: type annotation widens literals
const config: Record<string, string> = {
	apiUrl: 'https://api.example.com',
	env: 'production',
};
config.apiUrl; // type: string (literals lost)
config.typo; // no error! Record allows any string key

// GOOD: satisfies checks values while retaining the actual keys
const config = {
	apiUrl: 'https://api.example.com',
	env: 'production',
} satisfies Record<string, string>;

config.apiUrl; // type: string (a mutable property normally widens)
config.typo; // error: property 'typo' does not exist

// GOOD: satisfies with specific type
type Theme = {
	colors: Record<string, string>;
	spacing: Record<string, number>;
};

const theme = {
	colors: {
		primary: '#007bff',
		secondary: '#6c757d',
	},
	spacing: {
		small: 8,
		medium: 16,
		large: 24,
	},
} satisfies Theme;

theme.colors.primary; // type: string
theme.spacing.small; // type: number

// GOOD: satisfies for route config (common use case)
const routes = {
	home: '/',
	users: '/users',
	user: '/users/:id',
} satisfies Record<string, string>;

type RouteKey = keyof typeof routes; // "home" | "users" | "user"
```

When exact literal values and readonly properties are intended, combine the two operators:

```typescript
const fixedConfig = {
	apiUrl: 'https://api.example.com',
	env: 'production',
} as const satisfies Record<string, string>;

fixedConfig.env; // type: 'production'
```


Sources: [reference 1](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator), [reference 2](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#literal-inference).

<a id="ts-type-guards"></a>

### Type Guards and Predicates

Use type predicates (`is`) to narrow types in conditional checks.

```typescript
// Type predicate function
function isString(value: unknown): value is string {
	return typeof value === 'string';
}

// Presence only: field values remain unknown
function hasUserKeys(value: unknown): value is Record<'id' | 'email', unknown> {
	return typeof value === 'object' && value !== null && 'id' in value && 'email' in value;
}

// Complete guard for this deliberately small shape
type UserIdentity = {
	id: string;
	email: string;
};

function isUserIdentity(value: unknown): value is UserIdentity {
	if (typeof value !== 'object' || value === null) {
		return false;
	}

	return (
		'id' in value &&
		typeof value.id === 'string' &&
		'email' in value &&
		typeof value.email === 'string'
	);
}

// Usage
function processValue(value: unknown) {
	if (isString(value)) {
		console.log(value.toUpperCase()); // value is string here
	}
}

// Type guard for discriminated unions
type ApiResult = { status: 'success'; data: User } | { status: 'error'; message: string };

function isSuccess(result: ApiResult): result is { status: 'success'; data: User } {
	return result.status === 'success';
}

// Array filtering with type guards
const mixed: (string | number)[] = [1, 'two', 3, 'four'];
const strings = mixed.filter((x): x is string => typeof x === 'string');

// Assertion functions (throws if not valid)
function assertIsUserIdentity(value: unknown): asserts value is UserIdentity {
	if (!isUserIdentity(value)) {
		throw new Error('expected user');
	}
}

function processUser(data: unknown) {
	assertIsUserIdentity(data);
	console.log(data.email); // data is UserIdentity from here on
}
```

A predicate is a promise the compiler trusts, not proof that its implementation checked every field. The original presence-only guard could not establish an entire `User`. The complete guard above checks a two-string shape; it does not validate email syntax. For external records, parse with the boundary schema and keep the returned value. A predicate cannot turn an unparsed input into a schema output when parsing transforms or coerces it.


Sources: [reference 1](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#using-type-predicates), [reference 2](https://zod.dev/basics).

<a id="ts-exhaustive-switch"></a>

### Exhaustive Switch

When switching over a discriminated union or const-object type, use the `never` trick to make the compiler catch unhandled cases. If a new variant is added later, every switch that forgot to handle it becomes a compile error.

```typescript
const Status = {
	PENDING: 'pending',
	ACTIVE: 'active',
	COMPLETED: 'completed',
} as const;

type Status = (typeof Status)[keyof typeof Status];

function getStatusLabel(status: Status): string {
	switch (status) {
		case Status.PENDING:
			return 'waiting';
		case Status.ACTIVE:
			return 'running';
		case Status.COMPLETED:
			return 'done';
		default: {
			const _exhaustive: never = status;
			throw new Error(`unhandled status: ${_exhaustive}`);
		}
	}
}
```

If someone adds `CANCELLED` to `Status`, the `default` branch will fail to compile because `'cancelled'` is not assignable to `never`. This turns a potential runtime bug into a compile-time error.


<a id="ts-readonly"></a>

### Readonly and Immutability

Prefer immutable data. Use `readonly` for arrays and properties that shouldn't change.

```typescript
// Readonly properties
type User = {
	readonly id: string;
	readonly createdAt: Date;
	name: string; // mutable
};

// Readonly arrays
function processItems(items: readonly string[]) {
	items.push('new'); // error: push doesn't exist on readonly array
	items[0] = 'modified'; // error: index signature is readonly

	// Must create new array for modifications
	return [...items, 'new'];
}

// ReadonlyArray<T> equivalent
function processNumbers(nums: ReadonlyArray<number>) {
	return nums.map(n => n * 2); // ok, map returns new array
}

// Illustrative recursive readonly type for simple data
type DeepReadonly<T> = T extends (infer U)[]
	? readonly DeepReadonly<U>[]
	: T extends object
		? { readonly [K in keyof T]: DeepReadonly<T[K]> }
		: T;

// const assertion for readonly literal types
const config = {
	api: {
		url: 'https://api.example.com',
		timeout: 5000,
	},
	features: ['auth', 'logging'],
} as const;

// All properties are readonly and literal types preserved
config.api.url; // type: "https://api.example.com"
config.features; // type: readonly ["auth", "logging"]
```

`readonly` and `as const` do not freeze objects at runtime. A readonly property can still reference mutable contents, and another mutable alias can change shared data. The `DeepReadonly` helper illustrates simple plain data; it is not a complete policy for functions, maps, sets, dates, or class instances. Establish mutation ownership explicitly instead of treating a type annotation as runtime isolation.


Sources: [reference 1](https://www.typescriptlang.org/docs/handbook/2/objects.html#readonly-properties).

<a id="ts-absence"></a>

### Null vs Undefined Convention

`undefined` is for structural absence — the language produces it when a property doesn't exist, `Map.get()` misses, or `Array.find()` fails. `null` is for intentional "no value" — the developer explicitly chose it.

- Let `undefined` arise naturally from optional properties and language APIs
- Use `null` when you need to express "this has no value" at the value level

```typescript
// undefined: structural absence (optional properties, language APIs)
type User = {
	id: string;
	name: string;
	nickname?: string; // the property may be omitted
};

function findUser(id: string): User | undefined {
	// Map.get, Array.find, optional props — language produces undefined
}

// null: intentional "no value" chosen by the developer
type Form = {
	selectedUser: User | null; // null = explicitly no selection
};

const [data, setData] = useState<User | null>(null); // not yet loaded
const [error, setError] = useState<string | null>(null); // no error

// Optional chaining works with both
const name = user?.nickname ?? 'Anonymous';

// Nullish coalescing (??) vs OR (||)
const count = input ?? 0; // only null/undefined trigger fallback
const count2 = input || 0; // 0, "", false also trigger fallback (usually wrong)
```

`nickname: string | undefined` requires a property that may hold `undefined`; `nickname?: string` permits omission. With `exactOptionalPropertyTypes`, explicit `undefined` is rejected unless it is included in the optional property's type. The template does not currently enable that flag. Preserve the surrounding API's distinction between omission, clearing a value, and leaving it unchanged. The null/undefined convention here is a deliberate modeling choice, not a universal serialization rule.

Prefer `??` over `||` for defaults so valid `0`, `false`, and empty strings survive. Use `||` only when replacing every falsy value is the deliberate contract.


Sources: [reference 1](https://www.typescriptlang.org/tsconfig/exactOptionalPropertyTypes.html).

<a id="ts-constants"></a>

## Constants and Enums

Use const objects with `as const`. Avoid TypeScript enums.

```typescript
// PREFERRED: const object with as const (SCREAMING_SNAKE_CASE keys)
export const Status = {
	PENDING: 'pending',
	ACTIVE: 'active',
	COMPLETED: 'completed',
} as const;

export type Status = (typeof Status)[keyof typeof Status];

// Usage
function processStatus(status: Status) {
	if (status === Status.PENDING) {
		// handle pending
	}
}

// AVOID: TypeScript enum
// enum Status { Pending, Active, Completed } // DON'T DO THIS

// ACCEPTABLE: string literal unions for simple cases
type Priority = 'low' | 'medium' | 'high';

// PREFERRED: const object when you need runtime access to values
// (iteration, validation, reverse lookup)
```


<a id="ts-indexed-access"></a>

### Indexed Access and Dictionaries

An indexed read can miss even when the collection's values have a precise type. Capture the result and narrow it before use. Preserve the repository's `noUncheckedIndexedAccess` setting; do not disable it or assert a value exists merely to shorten a lookup.

```typescript
type Handler = (payload: unknown) => Promise<void>;

async function dispatch(
	handlers: Readonly<Record<string, Handler>>,
	name: string,
	payload: unknown
): Promise<void> {
	const handler = Object.hasOwn(handlers, name)
		? handlers[name]
		: undefined;

	if (handler === undefined) {
		throw new Error(`handler ${name} is not registered`);
	}

	await handler(payload);
}

function getUserNames(users: readonly User[]): string[] {
	const names: string[] = [];

	for (const user of users) {
		names.push(user.name);
	}

	return names;
}
```

Use a finite key union when every key is required, such as `Record<Role, Permission>`. Use a lookup shape or `Map` when keys are discovered at runtime. For an object registry, require an own property when inherited names are not registered entries; `Map` avoids that prototype distinction. Iterate over values when the position has no domain meaning; when an index matters, handle the missing value deliberately. A length check is not a reason to add a non-null assertion.

Related: [Non-null assertions](types.md#ts-non-null-assertions), [absence](types.md#ts-absence), [records over parallel arrays](design.md#ts-related-data).

Sources: [TypeScript checked indexed access](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-1.html#checked-indexed-accesses-nouncheckedindexedaccess), [ECMAScript own-property lookup](https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.hasown).

