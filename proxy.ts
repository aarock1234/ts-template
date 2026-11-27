import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { REQUEST_ID_HEADER, resolveRequestId } from '@/lib/http/request-id';

// gives every API request an ID that its handler can log and its caller can quote.
export function proxy(request: NextRequest): NextResponse {
	const requestId = resolveRequestId(request.headers.get(REQUEST_ID_HEADER));

	const headers = new Headers(request.headers);
	headers.set(REQUEST_ID_HEADER, requestId);

	const response = NextResponse.next({
		request: {
			headers,
		},
	});
	response.headers.set(REQUEST_ID_HEADER, requestId);

	return response;
}

export const config = {
	matcher: '/api/:path*',
};
