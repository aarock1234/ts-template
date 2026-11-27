import Link from 'next/link';

import { CreateDocumentForm } from '@/app/documents/create-document-form';
import { listDocuments } from '@/lib/documents/documents';

// documents change with every save, so the list is rendered per request.
export const dynamic = 'force-dynamic';

export default async function DocumentsPage() {
	const documents = await listDocuments();

	return (
		<main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-10 px-6 py-16">
			<header>
				<h1 className="text-2xl font-medium">documents</h1>
				<p className="mt-1 text-sm text-gray-600">save a document, then stream a structured summary of it.</p>
			</header>

			<CreateDocumentForm />

			<section aria-labelledby="saved-documents">
				<h2 id="saved-documents" className="text-lg font-medium">
					saved
				</h2>

				{documents.length === 0 && <p className="mt-2 text-sm text-gray-600">nothing saved yet.</p>}

				<ul className="mt-2 divide-y">
					{documents.map(document => (
						<li key={document.id}>
							<Link className="block py-3 hover:underline" href={`/documents/${document.id}`}>
								{document.title}
							</Link>
						</li>
					))}
				</ul>
			</section>
		</main>
	);
}
