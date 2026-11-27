import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DocumentSummary } from '@/app/documents/[id]/document-summary'; // [ai]
import type { Document } from '@/lib/db/schema';
import { documentIdSchema, getDocument } from '@/lib/documents/documents';
import { NotFoundError } from '@/lib/errors';

// a malformed or unknown ID is the same outcome for a visitor: there is no such page.
async function loadDocument(id: string): Promise<Document> {
	if (!documentIdSchema.safeParse(id).success) {
		notFound();
	}

	try {
		return await getDocument(id);
	} catch (error) {
		if (error instanceof NotFoundError) {
			notFound();
		}

		throw error;
	}
}

export default async function DocumentPage(props: PageProps<'/documents/[id]'>) {
	const params = await props.params;
	const document = await loadDocument(params.id);

	return (
		<main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-6 py-16">
			<Link className="text-sm text-gray-600 hover:underline" href="/documents">
				← all documents
			</Link>

			<article>
				<h1 className="text-2xl font-medium">{document.title}</h1>
				<p className="mt-4 whitespace-pre-wrap">{document.content}</p>
			</article>

			{/* [ai] */}
			<DocumentSummary documentId={document.id} />
			{/* [/ai] */}
		</main>
	);
}
