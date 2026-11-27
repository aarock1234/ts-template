import { sql } from 'drizzle-orm';

import { db } from '@/lib/db/client';
import { logger } from '@/lib/log';

export const dynamic = 'force-dynamic';

// readiness: the database answers a query, so the app can do useful work.
export async function GET(): Promise<Response> {
	try {
		await db.execute(sql`SELECT 1`);

		return Response.json({
			status: 'ok',
		});
	} catch (error) {
		logger.error(
			{
				err: error,
			},
			'readiness check failed'
		);

		return Response.json(
			{
				status: 'error',
			},
			{
				status: 503,
			}
		);
	}
}
