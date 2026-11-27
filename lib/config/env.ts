import { z } from 'zod';

import { assertServerOnly } from '@/lib/server-only';

assertServerOnly('lib/config/env');

export const NodeEnv = {
	DEVELOPMENT: 'development',
	PRODUCTION: 'production',
	TEST: 'test',
} as const;

export type NodeEnv = (typeof NodeEnv)[keyof typeof NodeEnv];

export const LogLevel = {
	DEBUG: 'debug',
	INFO: 'info',
	WARN: 'warn',
	ERROR: 'error',
} as const;

export type LogLevel = (typeof LogLevel)[keyof typeof LogLevel];

// [runtime-secrets]
// set SKIP_ENV_VALIDATION=true to build without runtime secrets (CI, `next build` in Docker).
const shouldSkipValidation = process.env.SKIP_ENV_VALIDATION === 'true';

// marks a value that only exists at runtime. it is validated normally, and left empty
// when validation is skipped, so modules that read it at import time can still load.
function runtimeSecret(schema: z.ZodType<string>): z.ZodType<string> {
	return shouldSkipValidation ? schema.catch('') : schema;
}

// [/runtime-secrets]
const envSchema = z.object({
	NODE_ENV: z.enum(NodeEnv).default(NodeEnv.DEVELOPMENT),
	LOG_LEVEL: z.enum(LogLevel).default(LogLevel.INFO),
	DATABASE_URL: runtimeSecret(z.url()), // [database]
	OPENROUTER_API_KEY: runtimeSecret(z.string().min(1)), // [ai]
});

export type Env = z.infer<typeof envSchema>;

// parses and validates environment variables at module load.
// reports every invalid variable at once so first-run failures are obvious.
function parseEnv(): Env {
	const result = envSchema.safeParse(process.env);

	if (result.success) {
		return result.data;
	}

	const issues = result.error.issues.map(issue => {
		const path = issue.path.join('.');

		return ` - ${path}: ${issue.message}`;
	});

	const message = ['invalid environment variables - check your .env file:', ...issues].join('\n');

	throw new Error(message);
}

export const env = parseEnv();
