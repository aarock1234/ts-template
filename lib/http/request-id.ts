// the header that carries a request's ID from the proxy to route handlers and back to the client.
export const REQUEST_ID_HEADER = 'x-request-id';

const ACCEPTED_REQUEST_ID = /^[\w-]{1,64}$/;

// keeps an ID supplied by an upstream proxy when it is safe to log, and mints one otherwise.
export function resolveRequestId(suppliedId: string | null): string {
	if (suppliedId !== null && ACCEPTED_REQUEST_ID.test(suppliedId)) {
		return suppliedId;
	}

	return crypto.randomUUID();
}
