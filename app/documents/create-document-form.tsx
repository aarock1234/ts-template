'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent, ReactElement } from 'react';
import { z } from 'zod';

const GENERIC_FAILURE = 'saving failed. please try again.';

const failureBodySchema = z.object({
	error: z.object({
		message: z.string(),
	}),
});

type SubmitState =
	| {
			kind: 'idle';
	  }
	| {
			kind: 'saving';
	  }
	| {
			kind: 'failed';
			message: string;
	  };

// reads the message the API attached to a failed save, when it sent one.
async function failureMessage(response: Response): Promise<string> {
	const body: unknown = await response.json().catch(() => null);
	const result = failureBodySchema.safeParse(body);

	return result.success ? result.data.error.message : GENERIC_FAILURE;
}

export function CreateDocumentForm(): ReactElement {
	const router = useRouter();
	const [state, setState] = useState<SubmitState>({
		kind: 'idle',
	});

	async function save(form: HTMLFormElement): Promise<void> {
		setState({
			kind: 'saving',
		});

		const fields = new FormData(form);
		const response = await fetch('/api/documents', {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
			},
			body: JSON.stringify({
				title: fields.get('title'),
				content: fields.get('content'),
			}),
		});

		if (!response.ok) {
			setState({
				kind: 'failed',
				message: await failureMessage(response),
			});

			return;
		}

		form.reset();
		setState({
			kind: 'idle',
		});
		router.refresh();
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>): void {
		event.preventDefault();

		if (state.kind === 'saving') {
			return;
		}

		void save(event.currentTarget).catch(() => {
			setState({
				kind: 'failed',
				message: GENERIC_FAILURE,
			});
		});
	}

	return (
		<form className="flex flex-col gap-3" onSubmit={handleSubmit}>
			<label className="flex flex-col gap-1 text-sm">
				title
				<input className="rounded border px-3 py-2" name="title" required maxLength={200} />
			</label>

			<label className="flex flex-col gap-1 text-sm">
				content
				<textarea className="rounded border px-3 py-2" name="content" required rows={8} />
			</label>

			{state.kind === 'failed' && (
				<p role="alert" className="text-sm text-red-700">
					{state.message}
				</p>
			)}

			<button
				type="submit"
				className="self-start rounded border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
				disabled={state.kind === 'saving'}
			>
				{state.kind === 'saving' ? 'saving…' : 'save document'}
			</button>
		</form>
	);
}
