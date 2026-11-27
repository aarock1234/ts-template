import pino from 'pino';
import type { Logger } from 'pino';

import { env, NodeEnv } from '@/lib/config/env';
import { REQUEST_ID_HEADER } from '@/lib/http/request-id';
import { assertServerOnly } from '@/lib/server-only';

assertServerOnly('lib/log');

export const logger = pino({
	level: env.LOG_LEVEL,
	...(env.NODE_ENV === NodeEnv.DEVELOPMENT && {
		transport: {
			target: 'pino-pretty',
			options: {
				translateTime: 'SYS:standard',
			},
		},
	}),
});

// returns a logger whose every line carries the ID the proxy assigned to this request.
export function requestLogger(request: Request): Logger {
	return logger.child({
		requestId: request.headers.get(REQUEST_ID_HEADER),
	});
}
