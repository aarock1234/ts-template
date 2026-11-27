import { readFile, rm, writeFile } from 'node:fs/promises';

import { knownTags } from './features';
import { parseMarkers, renderWithout } from './markers';
import type { MarkedLine } from './markers';

// every file that may contain markers. removing a feature removes its tagged sections
// from each of these, and setup strips the remaining markers so none reach the project.
const MARKED_FILE_PATHS = [
	'.env.example',
	'.prettierignore',
	'AGENTS.md',
	'Dockerfile',
	'README.md',
	'compose.yaml',
	'next.config.ts',
	'app/page.tsx',
	'app/documents/[id]/page.tsx',
	'lib/config/env.ts',
];

export type MarkedFile = {
	path: string;
	// whether the file is written back with CRLF line endings.
	usesCrlf: boolean;
	lines: MarkedLine[];
};

// reads and parses every marked file before setup changes anything, so a missing file or
// a malformed marker aborts with the project untouched.
export async function loadMarkedFiles(): Promise<MarkedFile[]> {
	return Promise.all(MARKED_FILE_PATHS.map(loadMarkedFile));
}

async function loadMarkedFile(path: string): Promise<MarkedFile> {
	const text = await readProjectFile(path);

	try {
		return {
			path,
			usesCrlf: text.includes('\r\n'),
			lines: parseMarkers(text.replaceAll('\r\n', '\n'), knownTags),
		};
	} catch (error) {
		throw new Error(`parse markers in ${path}`, {
			cause: error,
		});
	}
}

async function readProjectFile(path: string): Promise<string> {
	try {
		return await readFile(path, 'utf-8');
	} catch (error) {
		throw new Error(`read ${path}: run setup from the root of a freshly scaffolded project`, {
			cause: error,
		});
	}
}

// rewrites each file without the sections of removed tags and without any markers.
export async function rewriteMarkedFiles(files: readonly MarkedFile[], removedTags: readonly string[]): Promise<void> {
	await Promise.all(files.map(file => rewriteMarkedFile(file, removedTags)));
}

async function rewriteMarkedFile(file: MarkedFile, removedTags: readonly string[]): Promise<void> {
	const text = renderWithout(file.lines, removedTags);

	await writeFile(file.path, file.usesCrlf ? text.replaceAll('\n', '\r\n') : text);
}

// deletes each file or directory tree, ignoring paths that do not exist.
export async function removePaths(paths: readonly string[]): Promise<void> {
	const removals = paths.map(path =>
		rm(path, {
			recursive: true,
			force: true,
		})
	);

	await Promise.all(removals);
}
