import { parseArgs } from 'node:util';

import type { ModelMessage } from 'ai';

import { DEFAULT_MODEL, openrouter, providerOptions } from '@/lib/ai/provider';
import { loadPrompt, schemaBlock } from '@/lib/ai/prompts';
import { structured } from '@/lib/ai/structured';
import { documentSummarySchema } from '@/lib/documents/summary';
import { logger } from '@/lib/log';

const parseOptions = {
	options: {
		input: {
			type: 'string',
			short: 'i',
		},
		model: {
			type: 'string',
			short: 'm',
			default: DEFAULT_MODEL,
		},
	},
	strict: true,
} as const;

// summarizes the text given with --input and prints the structured result.
async function run(signal: AbortSignal): Promise<void> {
	const { values } = parseArgs(parseOptions);

	if (!values.input) {
		throw new Error('--input is required');
	}

	const log = logger.child({
		script: 'example',
	});

	log.info(
		{
			model: values.model,
		},
		'starting'
	);

	const instructions = loadPrompt('summarize-document', {
		RESPONSE_SCHEMA: schemaBlock(documentSummarySchema),
	});
	const messages: ModelMessage[] = [
		{
			role: 'user',
			content: values.input,
		},
	];
	const structuredOptions = {
		model: openrouter(values.model),
		instructions,
		messages,
		providerOptions: providerOptions.reasoningOff,
		abortSignal: signal,
	};

	const result = await structured(documentSummarySchema, structuredOptions);

	log.info('done');
	console.log(JSON.stringify(result, null, 2));
}

const controller = new AbortController();

process.on('SIGINT', () => controller.abort());
process.on('SIGTERM', () => controller.abort());

try {
	await run(controller.signal);
} catch (error) {
	logger.error(
		{
			err: error,
		},
		'script failed'
	);

	process.exitCode = 1;
}
