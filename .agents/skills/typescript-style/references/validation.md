# JSON boundaries and Zod schemas

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [JSON: Always Use Types with Zod Validation](#ts-json-boundaries)
- [Schema Validation with Zod](#ts-zod)
- [Enums in Zod v4](#ts-zod-enums)
- [Schema-First Design](#ts-schema-first)
- [Parsing and Validation](#ts-parsing)
- [Boundary and Domain Contracts](#ts-boundary-and-domain-contracts)

<a id="ts-json-boundaries"></a>

### JSON: Always Use Types with Zod Validation

```typescript
import { z } from 'zod';

// BAD: Record<string, any>
function handleRequest(data: Record<string, any>) {
	const name = data.name as string; // unsafe type assertion
}

// GOOD: Zod schema as single source of truth
const requestSchema = z.object({
	name: z.string(),
	age: z.number(),
	email: z.email().optional(),
});

type Request = z.infer<typeof requestSchema>;

function handleRequest(data: unknown): Request {
	return requestSchema.parse(data); // runtime validation + type safety
}

// Safe parsing for non-throwing validation
function safeParseRequest(data: unknown) {
	const result = requestSchema.safeParse(data);

	if (result.success) {
		return result.data; // Type: Request
	} else {
		logger.error({ err: result.error }, 'validation failed');
		return null;
	}
}
```

Use `Record<string, unknown>` or a validated dictionary for genuinely dynamic plugin configuration or metadata. Dynamic keys do not justify `any`. A narrow interoperability escape hatch may be necessary when a library cannot express its contract; document that local reason and contain the unsafe value.

The logging example belongs at a boundary that owns the validation outcome. A reusable parser normally returns the parsed value or failure to its caller. Use the schema result rather than assuming the original input gained defaults, coercions, or transformations.


Sources: [reference 1](https://zod.dev/basics), [reference 2](https://zod.dev/v4/changelog), [reference 3](https://github.com/pinojs/pino/blob/main/docs/api.md#loggererror-mergingobject-message-interpolationvalues).

<a id="ts-zod"></a>

## Schema Validation with Zod

Define schema first, infer type. Zod provides runtime validation.

**Zod v4** differences from v3:

- `z.nativeEnum()` is deprecated; use `z.enum()` instead
- `.Enum` and `.Values` are removed


<a id="ts-zod-enums"></a>

### Enums in Zod v4

```typescript
import { z } from 'zod';

// GOOD: const object + z.enum + .meta()
const PriorityLevel = {
	LOW: 'low',
	MEDIUM: 'medium',
	HIGH: 'high',
} as const;

type PriorityLevel = (typeof PriorityLevel)[keyof typeof PriorityLevel];

// Zod v4 accepts the const object directly; no tuple assertion is needed

// Access values directly
PriorityLevel.LOW; // => "low"

const itemSchema = z
	.object({
		id: z.string().meta({
			description: 'unique identifier',
		}),
		name: z.string().meta({
			description: 'display name',
		}),
	})
	.meta({
		title: 'Item',
		description: 'an item to be prioritized',
	});

type Item = z.infer<typeof itemSchema>;

const priorityResponseSchema = z
	.object({
		item: itemSchema,
		priority: z.enum(PriorityLevel).meta({
			description: 'priority level',
		}),
	})
	.meta({
		title: 'PriorityResponse',
		description: 'response containing item with assigned priority',
	});

type PriorityResponse = z.infer<typeof priorityResponseSchema>;

// BAD: z.nativeEnum() - deprecated in v4
// z.nativeEnum(SomeEnum);

// ALSO VALID: inline literal array when only the schema needs these values
// z.enum(["pending", "active"]);
```

Metadata describes a schema; `.meta({ strict: true })` does not enforce unknown-key rejection or configure a provider's output mode. The example's `z.object` deliberately strips unknown keys. Use `z.strictObject` when rejection is the contract, or a deliberate extension policy when retaining extra keys. Nested object policies are independent. Configure provider behavior through that integration's documented API.


Sources: [reference 1](https://zod.dev/api), [reference 2](https://zod.dev/metadata), [reference 3](https://zod.dev/v4/changelog).

<a id="ts-schema-first"></a>

### Schema-First Design

Schema is single source of truth.

```typescript
// Input schemas (partial, for creation/updates)
const createItemSchema = itemSchema.omit({ id: true });
type CreateItemInput = z.infer<typeof createItemSchema>;

const updateItemSchema = createItemSchema.partial();
type UpdateItemInput = z.infer<typeof updateItemSchema>;

// Discriminated unions; use const object values as literals
const ResponseStatus = {
	SUCCESS: 'success',
	ERROR: 'error',
} as const;

type ResponseStatus = (typeof ResponseStatus)[keyof typeof ResponseStatus];

const apiResponseSchema = z.discriminatedUnion('status', [
	z.object({
		status: z.literal(ResponseStatus.SUCCESS),
		data: priorityResponseSchema,
	}),
	z.object({
		status: z.literal(ResponseStatus.ERROR),
		error: z.string().meta({
			description: 'error message',
		}),
	}),
]);

type ApiResponse = z.infer<typeof apiResponseSchema>;

// BAD: defining types separately then trying to validate
// type Item = { id: string; name: string; ... }; // DON'T define types first
// const itemSchema = z.object({...}); // then duplicate in schema
```

Schema-first applies where a runtime validation contract is needed. Internal compile-time-only types and types inferred from an ORM need not gain duplicate Zod schemas. Derive variants when they share the same concept; keep distinct boundary contracts separate through explicit adapters. For schemas with refinements, use an extension mechanism that preserves those refinements rather than assuming every shape-only extension does so.


Sources: [reference 1](https://zod.dev/basics), [reference 2](https://zod.dev/api).

<a id="ts-parsing"></a>

### Parsing and Validation

```typescript
// Throws ZodError on invalid data
function processItem(data: unknown): Item {
	return itemSchema.parse(data);
}

// Returns result object instead of throwing
function safeProcessItem(data: unknown): Item | null {
	const result = itemSchema.safeParse(data);

	return result.success ? result.data : null;
}

// With error handling
function parseItemWithErrors(data: unknown) {
	const result = itemSchema.safeParse(data);

	if (!result.success) {
		logger.error({ errors: z.flattenError(result.error) }, 'validation failed');
		return null;
	}

	return result.data;
}
```

Use `z.flattenError` for a flat field presentation and `z.treeifyError` when nested paths matter. Zod v4 deprecates the instance `.flatten()` method. The logging example owns a boundary outcome; reusable parsers should normally pass their structured failure to the caller. Use async parsing for asynchronous schema effects.


Sources: [reference 1](https://zod.dev/v4/changelog), [reference 2](https://zod.dev/error-formatting), [reference 3](https://github.com/pinojs/pino/blob/main/docs/api.md#loggererror-mergingobject-message-interpolationvalues).

<a id="ts-boundary-and-domain-contracts"></a>

## Boundary and Domain Contracts

Treat data from HTTP, files, environment variables, queues, plugins, and model responses as untrusted until its boundary contract is established. Structural validation is separate from authorization and business invariants. Parse once at the responsible boundary and carry the validated result inward; do not cast unknown input to a trusted domain type.

A schema's input and output may differ after defaults, coercion, or transformation. Use `z.input` when describing accepted input and `z.output` or `z.infer` for the returned parsed value. Use asynchronous parsing when the schema has async refinements or transforms. A successful parse is evidence about the returned value; it does not mutate the original input into that type.

Choose and document how unknown fields are handled: reject them, strip them, or retain them through an explicit extension contract. The choice belongs to the boundary. Do not silently reparse a trusted internal value in every layer, and do not create a runtime schema for a purely internal type with no validation need. The template's database types are inferred from Drizzle; its structured-output helper relies on validation performed by the integration.

An API DTO, database row, and domain value can intentionally have different contracts. Derive variants when they represent the same concept and change together; use explicit adapters when contracts differ. Sharing coincidental fields can couple unrelated changes. Keep one authority for each fact without requiring every boundary to use the same representation.

For framework code, make server/client ownership clear. The template's runtime server guard supports both Next.js and CLI modules; it is not the same as a framework's build-time restriction on client imports. Keep credentials and server dependencies behind the boundary appropriate to the actual application.

Sources: [Zod input/output and parsing](https://zod.dev/basics), [object boundary policies](https://zod.dev/api#objects). Representation and ownership choices are contextual design guidance.

Related: [Schema-first design](validation.md#ts-schema-first), [type guards](types.md#ts-type-guards), [one definition per concept](design.md#ts-one-definition).

