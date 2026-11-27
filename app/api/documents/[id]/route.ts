import { documentIdSchema, getDocument } from '@/lib/documents/documents';
import { errorResponse } from '@/lib/http/error-response';
import { parseInput } from '@/lib/http/request';
import { requestLogger } from '@/lib/log';

export async function GET(request: Request, context: RouteContext<'/api/documents/[id]'>): Promise<Response> {
	try {
		const params = await context.params;
		const id = parseInput(documentIdSchema, params.id);
		const document = await getDocument(id);

		return Response.json({
			document,
		});
	} catch (error) {
		return errorResponse(error, requestLogger(request));
	}
}
