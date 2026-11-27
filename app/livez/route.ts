export const dynamic = 'force-dynamic';

// liveness: the process is serving requests. it must not depend on anything external,
// so an outage elsewhere never marks a working container unhealthy.
export function GET(): Response {
	return Response.json({
		status: 'ok',
	});
}
