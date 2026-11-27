import { z } from 'zod';

// the contract for a generated summary. it has no server dependencies, so the page that
// renders a streaming summary and the route that produces it share this one definition.
export const documentSummarySchema = z
	.object({
		title: z.string().meta({
			description: 'a brief title for the document',
		}),
		summary: z.string().meta({
			description: 'a 2-3 sentence summary',
		}),
		keyPoints: z.array(z.string()).meta({
			description: 'the main points as a list',
		}),
	})
	.meta({
		title: 'DocumentSummary',
		description: 'a structured summary of a document',
	});

export type DocumentSummary = z.infer<typeof documentSummarySchema>;
