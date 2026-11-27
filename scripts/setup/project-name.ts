import { readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';

// the name the template ships under, wherever it is shown.
export const TEMPLATE_NAME = 'ts-template';

const VALID_PROJECT_NAME = /^[a-z0-9][a-z0-9._-]*$/;

// files that show the project's name to a reader or a visitor. package.json is edited
// with its other fields.
const NAMED_FILE_PATHS = ['README.md', 'app/layout.tsx', 'app/page.tsx'];

export function isValidProjectName(name: string): boolean {
	return VALID_PROJECT_NAME.test(name);
}

// a freshly scaffolded project is usually cloned into a directory named after it.
export function defaultProjectName(): string {
	const directoryName = basename(process.cwd());

	return isValidProjectName(directoryName) ? directoryName : TEMPLATE_NAME;
}

// replaces the template's name with the project's in every file that shows it.
export async function renameProject(name: string): Promise<void> {
	await Promise.all(NAMED_FILE_PATHS.map(path => renameInFile(path, name)));
}

async function renameInFile(path: string, name: string): Promise<void> {
	const text = await readFile(path, 'utf-8');

	await writeFile(path, text.replaceAll(TEMPLATE_NAME, name));
}
