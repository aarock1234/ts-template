import { Output, streamText } from 'ai';

import { loadPrompt, schemaBlock } from '@/lib/ai/prompts';
import { DEFAULT_MODEL, openrouter, providerOptions } from '@/lib/ai/provider';
import type { Document } from '@/lib/db/schema';
import { documentSummarySchema } from '@/lib/documents/summary';
import { assertServerOnly } from '@/lib/server-only';

assertServerOnly('lib/documents/summarize');

type SummarySource = Pick<Document, 'title' | 'content'>;

type SummarizeOptions = {
	signal: AbortSignal;
	// called when the stream fails after the response has started.
	onError: (error: unknown) => void;
};

// starts a streaming structured summary of a document. the stream is not consumed here:
// the caller decides how to deliver it.
export function streamDocumentSummary(source: SummarySource, options: SummarizeOptions) {
	const instructions = loadPrompt('summarize-document', {
		RESPONSE_SCHEMA: schemaBlock(documentSummarySchema),
	});
	const output = Output.object({
		schema: documentSummarySchema,
	});

	return streamText({
		model: openrouter(DEFAULT_MODEL),
		instructions,
		prompt: `# ${source.title}\n\n${source.content}`,
		output,
		providerOptions: providerOptions.reasoningOff,
		abortSignal: options.signal,
		onError: event => options.onError(event.error),
	});
}
