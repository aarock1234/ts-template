# Promises and concurrency

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Async/Await](#ts-async-await)
- [Parallel Operations](#ts-parallel-operations)
- [Concurrent Processing with Limit](#ts-concurrency-limits)
- [Cancellation and Deadlines](#ts-cancellation-and-deadlines)
- [Resource Ownership and Shutdown](#ts-resource-ownership-and-shutdown)
- [Retry Safety and Budgets](#ts-retry-safety-and-budgets)

<a id="ts-async"></a>

## Async Patterns


<a id="ts-async-await"></a>

### Async/Await

Prefer async/await for ordinary sequencing. A terminal `.catch` that owns an entrypoint's failure is appropriate; promise creation and combinators still have their normal roles.

```typescript
// BAD: Promise chains
function getUser(id: string) {
	return db.user
		.findUnique({ where: { id } })
		.then(user => {
			if (!user) throw new NotFoundError('user');
			return user;
		})
		.catch(error => {
			logger.error('failed', { error });
			throw error;
		});
}

// GOOD: async/await
async function getUser(id: string): Promise<User> {
	const user = await db.user.findUnique({ where: { id } });

	if (!user) {
		throw new NotFoundError('user');
	}

	return user;
}
```

Every started promise needs an owner that awaits it, returns it, or deliberately handles its rejection. `void promise` alone does not handle failure. Await returned promises when a surrounding catch or cleanup scope must observe their completion; returning an unawaited promise from `try` can run `finally` too early. The positive example propagates failure to the owning boundary instead of logging the same error at every layer.


Sources: [reference 1](https://typescript-eslint.io/rules/no-floating-promises/#ignorevoid), [reference 2](https://typescript-eslint.io/rules/return-await/).

<a id="ts-parallel-operations"></a>

### Parallel Operations

```typescript
// Parallel fetch
async function fetchUserData(userId: string) {
	const [user, posts, followers] = await Promise.all([
		getUser(userId),
		getUserPosts(userId),
		getUserFollowers(userId),
	]);

	return {
		user,
		posts,
		followers,
	};
}

// Per-operation error handling
async function fetchUserDataSafe(userId: string) {
	const results = await Promise.allSettled([
		getUser(userId),
		getUserPosts(userId),
		getUserFollowers(userId),
	]);

	const [userResult, postsResult, followersResult] = results;

	return {
		user: userResult.status === 'fulfilled' ? userResult.value : null,
		posts: postsResult.status === 'fulfilled' ? postsResult.value : [],
		followers: followersResult.status === 'fulfilled' ? followersResult.value : [],
	};
}
```

`Promise.all` rejects on a failure but does not cancel sibling work. `Promise.allSettled` waits for all outcomes; preserve the rejected reasons when callers need to distinguish missing data from failed retrieval. The safe-fetch example intentionally substitutes null/empty values and is appropriate only when that fallback is the declared contract. Use a discriminated result when the distinction matters.


Sources: [reference 1](https://github.com/sindresorhus/p-limit/blob/v7.3.0/readme.md), [reference 2](https://nodejs.org/api/globals.html#class-abortsignal).

<a id="ts-concurrency-limits"></a>

### Concurrent Processing with Limit

**Simple chunked approach**; fixed-size batches, waits for each batch to complete.

```typescript
async function processInChunks<T, R>(
	items: readonly T[],
	fn: (item: T) => Promise<R>,
	chunkSize: number
): Promise<R[]> {
	if (!Number.isInteger(chunkSize) || chunkSize < 1) {
		throw new Error('chunk size must be a positive integer');
	}

	const results: R[] = [];
	for (let i = 0; i < items.length; i += chunkSize) {
		const chunk = items.slice(i, i + chunkSize);
		const chunkResults = await Promise.all(chunk.map(fn));
		results.push(...chunkResults);
	}
	return results;
}

// Usage
const processed = await processInChunks(items, processItem, 10);
```

**True concurrency limiting**: use `p-limit` for sliding window concurrency.

```typescript
import pLimit from 'p-limit';

const limit = pLimit(10); // max 10 concurrent
const results = await Promise.all(items.map(item => limit(() => processItem(item))));
```

A limiter constrains active calls, not the size of an eagerly created pending queue or the lifetime of work after rejection. Pass cancellation into the mapper's actual I/O. For unbounded inputs, consume items incrementally. Check the installed p-limit version before relying on teardown options from newer documentation.


Sources: [reference 1](https://github.com/sindresorhus/p-limit/blob/v7.3.0/readme.md).

<a id="ts-cancellation-and-deadlines"></a>

## Cancellation and Deadlines

Give each asynchronous operation an owner. Pass the caller's `AbortSignal` through every cancellable child and retry delay; check it before starting more work. Combine a caller signal with a local deadline only when the operation owns that deadline. Keep the caller's cancellation reason distinguishable from a timeout.

```typescript
type OperationOptions = {
	signal?: AbortSignal;
	timeoutMs?: number;
};

const deadline = AbortSignal.timeout(options.timeoutMs ?? 10_000);
const signal = options.signal
	? AbortSignal.any([options.signal, deadline])
	: deadline;

signal.throwIfAborted();
```

Validate numeric options at public boundaries. These APIs are available on the template's Node 24 floor; inspect compatibility for other hosts. Creating a signal does not cancel anything by itself: the actual I/O must receive it. Manually registered abort listeners need cleanup, including successful operations that never abort.

`Promise.all` rejecting does not stop its siblings. A concurrency limiter bounds active work, but it may still hold a large pending queue. State whether failure returns immediately or cancels and waits for owned work to settle. Do not close shared resources while child operations still use them. For large or unbounded inputs, consume work incrementally rather than allocating a promise for every item.

The template's `mapConcurrent` checks cancellation before starting a mapper; the mapper must also pass the signal into its own I/O. Its settled variant likewise cannot force already-running callbacks to stop. Preserve per-item failures when partial success matters, and distinguish “no data” from “could not obtain data”.

Sources: [Node abort signals](https://nodejs.org/api/globals.html#class-abortsignal), [cancellable backoff](https://nodejs.org/api/timers.html#timerspromisessettimeoutdelay-value-options), [p-limit 7.3](https://github.com/sindresorhus/p-limit/blob/v7.3.0/readme.md).

Related: [HTTP client](http.md#ts-http-client), [resource ownership](async.md#ts-resource-ownership-and-shutdown), [retry budgets](async.md#ts-retry-safety-and-budgets).


<a id="ts-resource-ownership-and-shutdown"></a>

## Resource Ownership and Shutdown

The scope that acquires a resource owns its release unless it explicitly transfers ownership. A borrowed dependency stays owned by its caller. Apply this to database pools, files, streams, HTTP response bodies, timers, subscriptions, listeners, and background tasks.

Use `try`/`finally` to release owned resources and await asynchronous cleanup. Await work before leaving the cleanup scope. If both work and cleanup fail, preserve the useful original failure and report cleanup failure deliberately instead of accidentally hiding the first error.

The template exposes `closeDb` for a CLI that owns the database lifetime. A CLI that acquires that pool can use:

```typescript
let hasCompleted = false;

try {
	await run(controller.signal);
	hasCompleted = true;
} finally {
	try {
		await closeDb();
	} catch (cleanupError) {
		if (hasCompleted) {
			throw cleanupError;
		}

		logger.error(
			{ err: cleanupError },
			'database cleanup failed after operation failure'
		);
	}
}
```

This CLI boundary owns the pool and the cleanup report. If the work succeeded, cleanup failure becomes the failure propagated to the outer entrypoint. If the work already failed, the boundary records the separate cleanup failure and lets the original work failure continue to that entrypoint for its single report.

Do not close an application-wide pool from each request, or add database cleanup to a script that never acquired it. A long-running server owns its pool at application scope; a request owns its own child operations and response.

Normal shutdown stops admitting work, signals cancellation, waits within a stated bound, releases owned resources, and lets the entrypoint choose the exit status. After cleanup, prefer setting `process.exitCode` and allowing pending I/O to finish. Immediate `process.exit()` is for a deliberate hard-stop policy, not ordinary error reporting. Explicit disposables are an optional alternative when the runtime, compiler, and resource API support them; `try`/`finally` remains clear and portable.

Sources: [Node process exit](https://nodejs.org/api/process.html#processexitcode), [await before cleanup](https://typescript-eslint.io/rules/return-await/), [HTTP body resources](https://github.com/nodejs/undici#garbage-collection).

Related: [Dependency wiring](architecture.md#ts-dependency-wiring), [cancellation](async.md#ts-cancellation-and-deadlines), [HTTP client](http.md#ts-http-client).


<a id="ts-retry-safety-and-budgets"></a>

## Retry Safety and Budgets

Retry only a failure classified as transient and an operation whose effects can safely repeat. Repeating a read, reusing an idempotency key, and repeating an unprotected write have different consequences. A timeout may mean the remote operation completed but its response was lost.

Bound attempts and total elapsed time. Use backoff with jitter, preserve cancellation through both the delay and the operation, and respect service-directed retry timing where the API provides it. A validation error or caller cancellation is not automatically transient.

Keep retry ownership at one layer. Inspect SDK defaults before adding an outer retry helper so nested retries do not multiply attempts, cost, or latency. The template's generic retry helper defaults to accepting all errors; the caller must supply a policy appropriate to the operation. Its signal can cancel the delay, while the operation still needs to receive or capture that signal.

Keep computation, persistence, and fallback failure domains distinct. A failed save must not make the program claim the computation failed or silently choose a different semantic result. Durable work needs an identity, restart behavior, and an idempotency strategy; an async function alone does not provide durability.

Source: [Node cancellable timer promises](https://nodejs.org/api/timers.html#timerspromisessettimeoutdelay-value-options). The repeatability and budget decisions are application design guidance, not guarantees made by the timer API.

Related: [Error propagation](errors.md#ts-error-propagation), [durable work](design.md#ts-durable-work), [cancellation](async.md#ts-cancellation-and-deadlines).

