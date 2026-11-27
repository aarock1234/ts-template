# Structured logging

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Logging](#ts-logging)

<a id="ts-logging"></a>

## Logging

Structured logging, lowercase messages.

```typescript
type Logger = {
	debug(meta: Record<string, unknown>, message: string): void;
	info(meta: Record<string, unknown>, message: string): void;
	warn(meta: Record<string, unknown>, message: string): void;
	error(meta: Record<string, unknown>, message: string): void;
};

// Usage
const logger = createLogger('user-service');

logger.info({ userId: '123' }, 'user created');
logger.error(
	{
		err: error,
		userId: '123',
	},
	'failed to create user'
);
```

This small interface illustrates the object-first structured subset of the template's Pino contract; import Pino's own type when using the concrete logger. An application-owned message-first adapter is valid only if its contract is explicit; do not pass its arguments directly to Pino. Use `err` for Pino's standard error serialization. Log only fields needed to understand the event, redact secrets, and keep untrusted records under controlled field names instead of spreading them into root log fields.


Sources: [reference 1](https://github.com/pinojs/pino/blob/main/docs/api.md#loggererror-mergingobject-message-interpolationvalues).
