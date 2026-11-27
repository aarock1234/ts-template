# Errors and outcomes

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Basic Pattern](#ts-error-propagation)
- [Custom Error Classes](#ts-error-classes)
- [Result Pattern (Alternative)](#ts-result-pattern)

<a id="ts-errors"></a>

## Error Handling

Start with [propagation and boundary ownership](errors.md#ts-error-propagation). Add [error categories](errors.md#ts-error-classes) or [domain results](errors.md#ts-result-pattern) when their callers need those distinctions.


<a id="ts-error-propagation"></a>

### Basic Pattern

Throw custom errors with context. Let errors propagate — log at the boundary (handler/controller), not at every layer.

```typescript
async function getUser(id: string): Promise<User> {
	const user = await db.user.findUnique({ where: { id } });

	if (!user) {
		throw new NotFoundError(`user ${id}`);
	}

	return user;
}
```

```typescript
// Error handling at the boundary (handler/controller)
async function handleGetUser(req: Request, res: Response) {
	try {
		const user = await getUser(req.params.id);
		res.json(user);
	} catch (error: unknown) {
		if (error instanceof NotFoundError) {
			res.status(404).json({ error: error.message });
			return;
		}

		logger.error({ err: error }, 'get user failed');
		res.status(500).json({ error: 'internal error' });
	}
}
```

Error messages: lowercase, no punctuation, add context.

Log once at the boundary that owns the outcome. Lower layers may add meaningful context with an error cause, recover, or return a domain result; avoid logging and rethrowing the same event. Only expose an internal error message when its contents are intentionally safe for the client. Use a plain `Error` when no caller needs a distinct domain category.


Sources: [reference 1](https://github.com/pinojs/pino/blob/main/docs/api.md#loggererror-mergingobject-message-interpolationvalues), [reference 2](https://nodejs.org/api/errors.html#errorcause).

<a id="ts-error-classes"></a>

### Custom Error Classes

For expected error conditions. Check with `instanceof`.

```typescript
class AppError extends Error {
	constructor(
		message: string,
		public readonly code: string,
		public readonly statusCode: number = 500,
		options?: ErrorOptions
	) {
		super(message, options);
		this.name = this.constructor.name;
	}
}

class NotFoundError extends AppError {
	constructor(resource: string) {
		super(`${resource} not found`, 'NOT_FOUND', 404);
	}
}

class ValidationError extends AppError {
	constructor(
		message: string,
		public readonly field?: string
	) {
		super(message, 'VALIDATION_ERROR', 400);
	}
}

// Usage
if (error instanceof NotFoundError) {
	// handle not found
}
```

When translating an error, preserve it through `cause` rather than retaining only its message. `instanceof` is appropriate for local domain classes; use documented codes when a library or serialized boundary uses those as its stable contract. The prototype-repair statement in the original example was for downlevel built-in subclassing and is unnecessary for the template's ES2022 target. Reintroduce it only for an actual older target that requires it. A public error API with growing options can use a named options object to keep call sites readable.


Sources: [reference 1](https://nodejs.org/api/errors.html#errorcause).

<a id="ts-result-pattern"></a>

### Result Pattern (Alternative)

For functions where errors are expected and frequent.

```typescript
type Result<T, E = Error> = { success: true; data: T } | { success: false; error: E };

const configSchema = z.object({
	port: z.number(),
	host: z.string(),
});

type Config = z.infer<typeof configSchema>;

function parseConfig(raw: string): Result<Config> {
	try {
		const data = JSON.parse(raw);
		return {
			success: true,
			data: configSchema.parse(data),
		};
	} catch (err) {
		const error = err instanceof Error ? err : new Error(String(err));
		return {
			success: false,
			error,
		};
	}
}

// Usage
const result = parseConfig(input);

if (result.success) {
	console.log(result.data);
} else {
	console.error(result.error);
}
```

