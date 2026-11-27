import { createTextStreamResponse, toTextStream } from 'ai';

import { documentIdSchema, getDocument } from '@/lib/documents/documents';
import { streamDocumentSummary } from '@/lib/documents/summarize';
import { errorResponse } from '@/lib/http/error-response';
import { parseInput } from '@/lib/http/request';
import { requestLogger } from '@/lib/log';

// a summary streams for as long as the model writes; allow more than the default.
export const maxDuration = 60;

export async function POST(request: Request, context: RouteContext<'/api/documents/[id]/summary'>): Promise<Response> {
	const log = requestLogger(request);

	try {
		const params = await context.params;
		const id = parseInput(documentIdSchema, params.id);
		const document = await getDocument(id);

		const result = streamDocumentSummary(document, {
			signal: request.signal,
			onError: error => {
				log.error(
					{
						err: error,
						documentId: id,
					},
					'summary stream failed'
				);
			},
		});
		const stream = toTextStream({
			stream: result.stream,
		});

		return createTextStreamResponse({
			stream,
		});
	} catch (error) {
		return errorResponse(error, log);
	}
}
