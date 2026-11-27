import { createDocument, createDocumentSchema, listDocuments } from '@/lib/documents/documents';
import { errorResponse } from '@/lib/http/error-response';
import { parseJsonBody } from '@/lib/http/request';
import { requestLogger } from '@/lib/log';

export async function GET(request: Request): Promise<Response> {
	try {
		const documents = await listDocuments();

		return Response.json({
			documents,
		});
	} catch (error) {
		return errorResponse(error, requestLogger(request));
	}
}

export async function POST(request: Request): Promise<Response> {
	try {
		const input = await parseJsonBody(request, createDocumentSchema);
		const document = await createDocument(input);

		return Response.json(
			{
				document,
			},
			{
				status: 201,
			}
		);
	} catch (error) {
		return errorResponse(error, requestLogger(request));
	}
}
