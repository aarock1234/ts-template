import { createInterface } from 'node:readline/promises';
import type { Interface } from 'node:readline/promises';

import { features, selectionOf } from './features';
import type { Selection } from './features';

const NEGATIVE_ANSWERS = ['n', 'no'];

// asks a yes/no question. an empty answer keeps the default.
async function confirm(prompt: Interface, question: string, defaultAnswer: boolean): Promise<boolean> {
	const hint = defaultAnswer ? 'Y/n' : 'y/N';
	const answer = await prompt.question(`${question} [${hint}] `);
	const normalizedAnswer = answer.trim().toLowerCase();

	if (normalizedAnswer === '') {
		return defaultAnswer;
	}

	return !NEGATIVE_ANSWERS.includes(normalizedAnswer);
}

// asks which features to keep, starting from the initial selection.
// returns undefined when the user declines to apply the changes.
export async function askSelection(initial: Selection): Promise<Selection | undefined> {
	const prompt = createInterface({
		input: process.stdin,
		output: process.stdout,
	});

	try {
		const answers = new Map<string, boolean>();

		for (const feature of features) {
			const question = `keep ${feature.label}? (${feature.description})`;

			answers.set(feature.name, await confirm(prompt, question, initial[feature.name]));
		}

		const isConfirmed = await confirm(prompt, 'apply changes?', true);

		if (!isConfirmed) {
			return undefined;
		}

		return selectionOf(feature => answers.get(feature.name) ?? initial[feature.name]);
	} finally {
		prompt.close();
	}
}
