# HTTP clients and resource ownership

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [HTTP Client Pattern](#ts-http-client)

<a id="ts-http-client"></a>

## HTTP Client Pattern

An HTTP wrapper owns its deadline and response body. Accept a response schema so the caller receives validated data; a caller-supplied generic type does not prove the server's JSON shape. The original cast from `response.json()` to `Promise<T>` provided no validation, and returning that promise without awaiting it cleared the timeout before body consumption finished.

This JSON-only example retains custom HTTP/timeout errors, configurable headers, and GET/POST helpers. It accepts caller cancellation and preserves its reason. The template's Node 24 runtime supports `AbortSignal.any`; verify that API before using the example in an older host. Separate no-content, binary, or streaming endpoints into explicit response contracts instead of pretending every successful response has JSON.

```typescript
import { z } from 'zod';

type HttpClientOptions = {
	baseUrl: string;
	defaultTimeoutMs?: number;
	headers?: HeadersInit;
};

type RequestOptions = {
	method: string;
	path: string;
	body?: unknown;
	timeoutMs?: number;
	signal?: AbortSignal;
};

type GetOptions = Pick<RequestOptions, 'timeoutMs' | 'signal'>;
type PostOptions = Omit<RequestOptions, 'method'>;

class HttpError extends Error {
	constructor(
		public readonly status: number,
		message: string
	) {
		super(`http ${status}: ${message}`);
		this.name = 'HttpError';
	}
}

class TimeoutError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'TimeoutError';
	}
}

class HttpClient {
	private readonly baseUrl: URL;
	private readonly defaultTimeoutMs: number;
	private readonly defaultHeaders: Headers;

	constructor(options: HttpClientOptions) {
		this.baseUrl = new URL(options.baseUrl);
		this.defaultTimeoutMs = options.defaultTimeoutMs ?? 10_000;
		this.defaultHeaders = new Headers(options.headers);
	}

	async request<Schema extends z.ZodType>(
		schema: Schema,
		options: RequestOptions
	): Promise<z.output<Schema>> {
		const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;

		if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647) {
			throw new Error('timeout must be an integer from 1 to 2147483647 milliseconds');
		}

		const deadline = new AbortController();
		const timeoutId = setTimeout(() => {
			deadline.abort(new TimeoutError('http request timed out'));
		}, timeoutMs);
		const signal = options.signal
			? AbortSignal.any([options.signal, deadline.signal])
			: deadline.signal;

		try {
			signal.throwIfAborted();
			const url = new URL(options.path, this.baseUrl);

			if (url.origin !== this.baseUrl.origin) {
				throw new Error('http request URL must use the configured origin');
			}

			const headers = new Headers(this.defaultHeaders);

			if (options.body !== undefined && !headers.has('Content-Type')) {
				headers.set('Content-Type', 'application/json');
			}

			const response = await fetch(url, {
				method: options.method,
				headers,
				body: options.body === undefined ? undefined : JSON.stringify(options.body),
				signal,
				redirect: 'error',
			});

			if (!response.ok) {
				await response.body?.cancel();
				throw new HttpError(response.status, 'request failed');
			}

			const data: unknown = await response.json();
			const parsed = await schema.parseAsync(data);

			signal.throwIfAborted();

			return parsed;
		} catch (error) {
			if (signal.aborted) {
				throw signal.reason;
			}

			throw error;
		} finally {
			clearTimeout(timeoutId);
		}
	}

	get<Schema extends z.ZodType>(
		schema: Schema,
		path: string,
		options: GetOptions = {}
	): Promise<z.output<Schema>> {
		return this.request(schema, {
			...options,
			method: 'GET',
			path,
		});
	}

	post<Schema extends z.ZodType>(
		schema: Schema,
		options: PostOptions
	): Promise<z.output<Schema>> {
		return this.request(schema, {
			...options,
			method: 'POST',
		});
	}
}

const userSchema = z.object({
	id: z.string(),
	name: z.string(),
});

const client = new HttpClient({
	baseUrl: 'https://api.example.com',
	defaultTimeoutMs: 5000,
	headers: {
		Authorization: 'Bearer token',
	},
});

const controller = new AbortController();
const user = await client.get(userSchema, '/users/123', {
	signal: controller.signal,
});
```

The wrapper treats observed cancellation as the controlling outcome. A deadline cannot preempt arbitrary synchronous parsing or a refinement that ignores cancellation; keep those bounded and pass cancellation into any I/O they perform. No raw error response is exposed automatically. If the application needs a server error payload, consume a bounded body, validate its error schema, and translate it at the boundary. A root-relative path resets the path part of `baseUrl`; choose URL semantics deliberately.

The same-origin check also rejects protocol-relative or absolute URLs aimed at another origin before attaching default credentials. This example rejects redirects explicitly. A client that follows redirects needs a deliberate destination and credential policy; do not silently broaden where configured authorization headers may be sent. Timeout messages omit the raw path because query strings may contain sensitive data.

The defined-body check preserves valid falsy JSON values (`false`, `0`, and `''`). Request data still needs its own schema when it originates outside the trusted application boundary. Do not add automatic retries here without deciding whether a repeated request is safe.

Sources: [Zod parsing](https://zod.dev/basics), [async scope ownership](https://typescript-eslint.io/rules/return-await/), [Node cancellation](https://nodejs.org/api/globals.html#class-abortsignal), [Undici response-body lifetime](https://github.com/nodejs/undici#garbage-collection).

Related: [Boundary contracts](validation.md#ts-boundary-and-domain-contracts), [cancellation](async.md#ts-cancellation-and-deadlines), [resource ownership](async.md#ts-resource-ownership-and-shutdown).

