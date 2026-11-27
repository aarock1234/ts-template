import { generateText, NoObjectGeneratedError, NoOutputGeneratedError, Output } from 'ai';
import type { LanguageModel, LanguageModelCallOptions, Prompt, RequestOptions } from 'ai';
import type { ProviderOptions } from '@ai-sdk/provider-utils';
import type { z } from 'zod';

import { retry } from '@/lib/retry';

type StructuredOptions = LanguageModelCallOptions &
	Omit<RequestOptions, 'timeout'> &
	Prompt & {
		model: LanguageModel;
		providerOptions?: ProviderOptions;
		// extra attempts when the model's answer does not match the schema.
		retries?: number;
	};

// generates structured output from an LLM using a Zod schema.
// the AI SDK validates the answer and retries transient request failures itself (maxRetries),
// so this helper only asks again when the model's answer is missing or invalid.
export async function structured<T>(schema: z.ZodType<T>, options: StructuredOptions): Promise<T> {
	const { retries = 2, ...generateOptions } = options;

	const output = Output.object({
		schema,
		name: schema.meta()?.title,
		description: schema.meta()?.description,
	});

	const generateStructuredOutput = async (): Promise<T> => {
		const result = await generateText({
			...generateOptions,
			output,
		});

		return result.output;
	};

	return retry(generateStructuredOutput, {
		maxAttempts: retries + 1,
		signal: generateOptions.abortSignal,
		shouldRetry: isInvalidOutput,
	});
}

function isInvalidOutput(error: unknown): boolean {
	return NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error);
}
