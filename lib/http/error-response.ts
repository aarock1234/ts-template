import type { Logger } from 'pino';

import { AppError, ValidationError } from '@/lib/errors';

const INTERNAL_STATUS = 500;

type ErrorBody = {
	error: {
		code: string;
		message: string;
		field?: string;
	};
};

// turns a failure into the response a route handler returns, and reports it once.
// an expected error keeps its own status, code, and message. anything else is logged
// in full and answered with a generic body, so internal details never reach the client.
export function errorResponse(error: unknown, log: Logger): Response {
	if (error instanceof AppError && error.statusCode < INTERNAL_STATUS) {
		return Response.json(expectedErrorBody(error), {
			status: error.statusCode,
		});
	}

	log.error(
		{
			err: error,
		},
		'request failed'
	);

	const body: ErrorBody = {
		error: {
			code: 'INTERNAL_ERROR',
			message: 'internal error',
		},
	};

	return Response.json(body, {
		status: INTERNAL_STATUS,
	});
}

function expectedErrorBody(error: AppError): ErrorBody {
	return {
		error: {
			code: error.code,
			message: error.message,
			...(error instanceof ValidationError && {
				field: error.field,
			}),
		},
	};
}
