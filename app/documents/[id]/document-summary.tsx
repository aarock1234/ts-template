'use client';

import { useObject } from '@ai-sdk/react';
import type { ReactElement } from 'react';

import { documentSummarySchema } from '@/lib/documents/summary';

type DocumentSummaryProps = {
	documentId: string;
};

// streams a structured summary and renders each field as soon as the model writes it.
export function DocumentSummary({ documentId }: DocumentSummaryProps): ReactElement {
	const { object, error, isLoading, submit, stop } = useObject({
		api: `/api/documents/${documentId}/summary`,
		schema: documentSummarySchema,
	});

	// the route identifies the document from its path, so the request carries no input.
	function summarize(): void {
		submit(null);
	}

	return (
		<section aria-labelledby="summary" className="flex flex-col gap-3 border-t pt-8">
			<h2 id="summary" className="text-lg font-medium">
				summary
			</h2>

			<div className="flex gap-2">
				<button
					type="button"
					className="rounded border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
					disabled={isLoading}
					onClick={summarize}
				>
					{isLoading ? 'summarizing…' : 'summarize'}
				</button>

				{isLoading && (
					<button type="button" className="rounded border px-4 py-2 text-sm hover:bg-gray-50" onClick={stop}>
						stop
					</button>
				)}
			</div>

			{error && (
				<p role="alert" className="text-sm text-red-700">
					summarizing failed. please try again.
				</p>
			)}

			{object?.title && <h3 className="font-medium">{object.title}</h3>}
			{object?.summary && <p>{object.summary}</p>}

			<ul className="list-disc pl-5">
				{object?.keyPoints?.map((keyPoint, index) => (
					<li key={index}>{keyPoint}</li>
				))}
			</ul>
		</section>
	);
}
