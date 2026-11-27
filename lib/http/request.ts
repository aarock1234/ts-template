import type { z } from 'zod';

import { ValidationError } from '@/lib/errors';

// validates untrusted input at the request boundary and returns the parsed value.
// a failure names the first offending field so the caller can correct it.
export function parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
	const result = schema.safeParse(input);

	if (result.success) {
		return result.data;
	}

	const [issue] = result.error.issues;
	const field = issue?.path.join('.');
	const message = issue?.message ?? 'invalid input';

	throw new ValidationError(message, field, {
		cause: result.error,
	});
}

// reads and validates a JSON request body.
export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
	const body = await readJson(request);

	return parseInput(schema, body);
}

async function readJson(request: Request): Promise<unknown> {
	try {
		return await request.json();
	} catch (error) {
		throw new ValidationError('request body must be valid JSON', undefined, {
			cause: error,
		});
	}
}
