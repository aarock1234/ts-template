import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { z } from 'zod';
import { toJSONSchema } from 'zod/v4/core';

import { DIRECTIVE_PATTERN, PROMPT_EXTENSION, PROMPTS_DIR } from '@/lib/ai/prompt-template';
import type { PromptVariables } from '@/lib/ai/prompts.generated';
import { env, NodeEnv } from '@/lib/config/env';
import { assertServerOnly } from '@/lib/server-only';

assertServerOnly('lib/ai/prompts');

export type PromptName = keyof PromptVariables;

// the variables a prompt requires: exactly the directives its Markdown file uses.
export type PromptVars<TName extends PromptName> = Record<PromptVariables[TName], string>;

// cache raw prompt bodies outside development so request handlers don't hit the disk
// on every call. in dev, skipping the cache keeps edits to prompts/*.md live.
const shouldCache = env.NODE_ENV !== NodeEnv.DEVELOPMENT;
const rawPromptCache = new Map<string, string>();

function readPrompt(name: string): string {
	if (shouldCache) {
		const cached = rawPromptCache.get(name);

		if (cached !== undefined) {
			return cached;
		}
	}

	const filePath = join(PROMPTS_DIR, `${name}${PROMPT_EXTENSION}`);
	const content = readFileSync(filePath, 'utf-8');

	if (shouldCache) {
		rawPromptCache.set(name, content);
	}

	return content;
}

// loads a prompt template from prompts/{name}.md and resolves {{DIRECTIVE}} placeholders.
// names and variables are checked at compile time against the generated prompt types, and
// again here, because a prompt file can change without the types being regenerated.
export function loadPrompt<TName extends PromptName>(name: TName, vars: PromptVars<TName>): string {
	const values: Record<string, string | undefined> = vars;
	const template = readPrompt(name);
	const usedVars = new Set<string>();

	const content = template.replace(DIRECTIVE_PATTERN, (_match, key: string) => {
		const value = values[key];

		if (value === undefined) {
			throw new Error(`unresolved directive {{${key}}} in prompt "${name}"`);
		}

		usedVars.add(key);

		return value;
	});

	const unusedVars = Object.keys(values).filter(key => !usedVars.has(key));

	if (unusedVars.length > 0) {
		throw new Error(`unused vars passed to prompt "${name}": ${unusedVars.join(', ')}`);
	}

	return content;
}

// converts a Zod schema to a JSON Schema fenced code block for prompt injection.
export function schemaBlock(schema: z.ZodType): string {
	const jsonSchema = toJSONSchema(schema);
	const formatted = JSON.stringify(jsonSchema, null, 2);

	return `\`\`\`json\n${formatted}\n\`\`\``;
}
