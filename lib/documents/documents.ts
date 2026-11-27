import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/lib/db/client';
import { documents } from '@/lib/db/schema';
import type { Document } from '@/lib/db/schema';
import { NotFoundError } from '@/lib/errors';
import { assertServerOnly } from '@/lib/server-only';

assertServerOnly('lib/documents/documents');

const MAX_LISTED_DOCUMENTS = 50;

export const documentIdSchema = z.uuid();

export const createDocumentSchema = z.object({
	title: z.string().trim().min(1).max(200),
	content: z.string().trim().min(1).max(50_000),
});

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export async function createDocument(input: CreateDocumentInput): Promise<Document> {
	const [document] = await db.insert(documents).values(input).returning();

	if (!document) {
		throw new Error('insert returned no document');
	}

	return document;
}

// lists the most recently created documents, newest first.
export async function listDocuments(): Promise<Document[]> {
	return db.select().from(documents).orderBy(desc(documents.createdAt)).limit(MAX_LISTED_DOCUMENTS);
}

export async function getDocument(id: string): Promise<Document> {
	const [document] = await db.select().from(documents).where(eq(documents.id, id));

	if (!document) {
		throw new NotFoundError(`document ${id}`);
	}

	return document;
}
