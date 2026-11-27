import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

import { defineConfig } from 'drizzle-kit';

// drizzle-kit loads this file as CommonJS, where import.meta.dirname is undefined,
// so the path is resolved from the working directory that pnpm runs scripts in.
const ENV_PATH = '.env';

if (existsSync(ENV_PATH)) {
	loadEnvFile(ENV_PATH);
}

// drizzle-kit runs outside the Next.js app and only needs DATABASE_URL.
// avoid importing the full env module so migrations don't require unrelated vars
// (e.g. OPENROUTER_API_KEY) to be present.
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
	throw new Error('DATABASE_URL is not set - drizzle-kit requires it');
}

export default defineConfig({
	schema: './lib/db/schema.ts',
	out: './lib/db/migrations',
	dialect: 'postgresql',
	dbCredentials: {
		url: databaseUrl,
	},
});
