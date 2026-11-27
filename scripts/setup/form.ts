import { createInterface } from 'node:readline/promises';
import type { Interface } from 'node:readline/promises';

import { features, selectionOf } from './features';
import type { Selection } from './features';

// what the project is called and which features it keeps.
export type Choices = {
	name: string;
	selection: Selection;
};

const NEGATIVE_ANSWERS = ['n', 'no'];

// asks for a line of text. an empty answer keeps the default.
async function ask(prompt: Interface, question: string, defaultAnswer: string): Promise<string> {
	const answer = await prompt.question(`${question} [${defaultAnswer}] `);

	return answer.trim() || defaultAnswer;
}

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

// asks what to call the project and which features to keep, starting from the initial
// choices. returns undefined when the user declines to apply the changes.
export async function askChoices(initial: Choices): Promise<Choices | undefined> {
	const prompt = createInterface({
		input: process.stdin,
		output: process.stdout,
	});

	try {
		const name = await ask(prompt, 'project name', initial.name);
		const keptFeatures = new Map<string, boolean>();

		for (const feature of features) {
			const question = `keep ${feature.label}? (${feature.description})`;
			const isKept = await confirm(prompt, question, initial.selection[feature.name]);

			keptFeatures.set(feature.name, isKept);
		}

		const isConfirmed = await confirm(prompt, 'apply changes?', true);

		if (!isConfirmed) {
			return undefined;
		}

		return {
			name,
			selection: selectionOf(feature => keptFeatures.get(feature.name) ?? initial.selection[feature.name]),
		};
	} finally {
		prompt.close();
	}
}
