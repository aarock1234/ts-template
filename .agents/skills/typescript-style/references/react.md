# React and TSX contracts

[Back to the TypeScript entrypoint](../SKILL.md). Read this topic only for React code. Match the installed React version and framework; TSX syntax alone does not imply React or a client component.

- [Component Contracts](#ts-component-contracts)
- [Derived State and List Identity](#ts-derived-ui-state)
- [Async Event Ownership](#ts-ui-async-ownership)
- [Effect Lifetime](#ts-effect-lifetime)

<a id="ts-component-contracts"></a>

## Component Contracts

Keep props beside the component that owns their meaning. Use named function components and explicit return contracts on exports, subject to the installed framework's component types. `React.FC` is optional; it is not a substitute for a precise props contract. Derive native element props from React's types rather than copying browser attributes by hand.

```tsx
import type { ComponentPropsWithoutRef, ReactElement } from 'react';

type SubmitButtonProps = Omit<ComponentPropsWithoutRef<'button'>, 'type'>;

export function SubmitButton(props: SubmitButtonProps): ReactElement {
	return <button {...props} type="submit" />;
}
```

The fixed `type` is deliberate: the wrapper promises form submission and prevents callers from overriding it. This component does not forward a ref; choose the installed React version's ref contract if callers need one. Preserve native accessibility attributes and handler types. Use a discriminated union when props encode mutually exclusive modes; several unrelated booleans do not explain valid combinations.

Treat props and state as immutable snapshots. Update the owning state instead of mutating a prop or a nested object received from a parent. In frameworks with server/client boundaries, keep secrets and server-only capabilities on the server; add a client directive only where interactivity requires that boundary. Framework-required default exports remain valid exceptions to [module conventions](modules.md#ts-exports).

Sources: [React props contracts](https://react.dev/learn/passing-props-to-a-component), [React TypeScript guidance](https://react.dev/learn/typescript), [Next.js server and client components](https://nextjs.org/docs/app/getting-started/server-and-client-components).


<a id="ts-derived-ui-state"></a>

## Derived State and List Identity

Store the user's input or independent domain state. Calculate a filtered list, label, or total from current props/state during rendering instead of maintaining another state variable with an effect. Keep rendering pure; memoize for measured computation or rendering benefits. React may discard memoized values: identity required for correctness needs an explicit state/ref lifetime or the owning effect, not a cache assumption.

```tsx
import { useId, useState } from 'react';
import type { ReactElement } from 'react';

type Product = {
	id: string;
	name: string;
};

type ProductListProps = {
	products: readonly Product[];
};

export function ProductList({ products }: ProductListProps): ReactElement {
	const [query, setQuery] = useState('');
	const searchId = useId();
	const normalizedQuery = query.trim().toLocaleLowerCase();
	const visibleProducts = products.filter(product =>
		product.name.toLocaleLowerCase().includes(normalizedQuery)
	);

	return (
		<section>
			<label htmlFor={searchId}>Find a product</label>
			<input
				id={searchId}
				type="search"
				value={query}
				onChange={event => setQuery(event.currentTarget.value)}
			/>

			<ul>
				{visibleProducts.map(product => (
					<li key={product.id}>{product.name}</li>
				))}
			</ul>
		</section>
	);
}
```

Use stable domain identity for list keys. An index is unsuitable when items can move, be removed, or be inserted; a random key recreates identity on each render. `useId` connects accessibility attributes across renders and server hydration; it is not a source of list keys or persisted domain IDs. Call ordinary Hooks such as `useState` and `useEffect` at the top level before conditional returns; React's `use` API has separate documented call rules. The simple substring search here is a display policy, not a general internationalized search implementation.

Sources: [React derived state](https://react.dev/learn/you-might-not-need-an-effect), [list identity](https://react.dev/learn/rendering-lists), [accessible IDs](https://react.dev/reference/react/useId), [memoization guarantees](https://react.dev/reference/react/useMemo), [use call rules](https://react.dev/reference/react/use).


<a id="ts-ui-async-ownership"></a>

## Async Event Ownership

A callback typed to return `void` may accept an async function even when its caller ignores the promise. For an ordinary event callback, own rejection explicitly and represent the pending/failure states. A rendering Error Boundary does not catch an ordinary event handler's rejected promise.

```tsx
import { useState } from 'react';
import type { ReactElement } from 'react';

type SaveState =
	| { kind: 'idle' }
	| { kind: 'saving' }
	| {
			kind: 'failed';
			message: string;
	  };

type SaveButtonProps = {
	onSave(): Promise<void>;
};

export function SaveButton({ onSave }: SaveButtonProps): ReactElement {
	const [state, setState] = useState<SaveState>({ kind: 'idle' });

	async function save(): Promise<void> {
		setState({ kind: 'saving' });

		await onSave();

		setState({ kind: 'idle' });
	}

	function handleClick(): void {
		if (state.kind === 'saving') {
			return;
		}

		void save().catch(() => {
			setState({
				kind: 'failed',
				message: 'Saving failed. Please try again.',
			});
		});
	}

	return (
		<>
			<button type="button" disabled={state.kind === 'saving'} onClick={handleClick}>
				{state.kind === 'saving' ? 'Saving…' : 'Save'}
			</button>

			{state.kind === 'failed' && <p role="alert">{state.message}</p>}
		</>
	);
}
```

The terminal catch is the event boundary's failure owner; `void` alone would not handle rejection. Use a safe message and the application's reporting policy for diagnostic detail. The pending UI is feedback, not a guarantee against duplicate writes; persistence needs its own idempotency/concurrency contract. Cancellation and stale results need ownership when a component starts work whose lifetime can outlast it; see [cancellation](async.md#ts-cancellation-and-deadlines).

Framework-managed Actions may explicitly accept async callbacks and own their failures. Follow that API instead of mechanically wrapping every async prop. Review typed `no-misused-promises` findings in the actual callback contract.

Sources: [TypeScript void-returning callbacks](https://www.typescriptlang.org/docs/handbook/2/functions.html#return-type-void), [promise callback lint semantics](https://typescript-eslint.io/rules/no-misused-promises/), [React Error Boundary limits](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary), [React Actions](https://react.dev/reference/react/useActionState).


<a id="ts-effect-lifetime"></a>

## Effect Lifetime

Use an effect to synchronize with an external system, with visible setup and cleanup. Include every reactive dependency; do not suppress the dependency rule to freeze stale values. Setup must tolerate cleanup and repetition, including development Strict Mode's extra setup/cleanup cycle.

```tsx
import { useEffect } from 'react';

type ConnectionSource = {
	subscribe(onChange: (connected: boolean) => void): () => void;
};

export function useConnectionListener(
	source: ConnectionSource,
	onChange: (connected: boolean) => void
): void {
	useEffect(() => {
		return source.subscribe(onChange);
	}, [source, onChange]);
}
```

This event-source contract supplies an unsubscribe function and delivers changes to the current callback. A changed source or callback replaces the subscription; the source must honor unsubscribe. For a store that also exposes a synchronous snapshot, prefer the established `useSyncExternalStore` contract rather than creating a second subscription/state abstraction. Event delivery alone does not establish the current value before an event arrives.

An effect callback returns cleanup, not a promise. Put async work inside it, own rejection, and abort supported operations or deliberately ignore stale completions on cleanup. Ignoring a result does not cancel the work. Prefer the framework's data loading/cache facilities when they already own request lifetime. Effects run on the client, so do not use them to implement server-only initialization.

Sources: [React effects and cleanup](https://react.dev/reference/react/useEffect), [external store snapshots](https://react.dev/reference/react/useSyncExternalStore).

