import { createInterface } from 'node:readline';

import { features, selectionOf } from './features';
import type { Selection } from './features';

// what the project is called and which features it keeps.
export type Choices = {
	name: string;
	selection: Selection;
};

// prints a question and resolves with the line typed in reply.
type AnswerReader = (question: string) => Promise<string>;

const NEGATIVE_ANSWERS = ['n', 'no'];

// asks for a line of text. an empty answer keeps the default.
async function ask(readAnswer: AnswerReader, question: string, defaultAnswer: string): Promise<string> {
	const answer = await readAnswer(`${question} [${defaultAnswer}] `);

	return answer.trim() || defaultAnswer;
}

// asks a yes/no question. an empty answer keeps the default.
async function confirm(readAnswer: AnswerReader, question: string, defaultAnswer: boolean): Promise<boolean> {
	const hint = defaultAnswer ? 'Y/n' : 'y/N';
	const answer = await readAnswer(`${question} [${hint}] `);
	const normalizedAnswer = answer.trim().toLowerCase();

	if (normalizedAnswer === '') {
		return defaultAnswer;
	}

	return !NEGATIVE_ANSWERS.includes(normalizedAnswer);
}

// asks what to call the project and which features to keep, starting from the initial
// choices. returns undefined when the user declines to apply the changes.
export async function askChoices(initial: Choices): Promise<Choices | undefined> {
	const input = createInterface({
		input: process.stdin,
	});

	// reading through the iterator keeps lines that arrive before they are asked for,
	// so answers piped in all at once are consumed one question at a time.
	const lines = input[Symbol.asyncIterator]();

	const readAnswer: AnswerReader = async question => {
		process.stdout.write(question);

		const line = await lines.next();

		if (line.done) {
			throw new Error('input ended before every question was answered');
		}

		return line.value;
	};

	try {
		const name = await ask(readAnswer, 'project name', initial.name);
		const keptFeatures = new Map<string, boolean>();

		for (const feature of features) {
			const question = `keep ${feature.label}? (${feature.description})`;
			const isKept = await confirm(readAnswer, question, initial.selection[feature.name]);

			keptFeatures.set(feature.name, isKept);
		}

		const isConfirmed = await confirm(readAnswer, 'apply changes?', true);

		if (!isConfirmed) {
			return undefined;
		}

		return {
			name,
			selection: selectionOf(feature => keptFeatures.get(feature.name) ?? initial.selection[feature.name]),
		};
	} finally {
		input.close();
	}
}
