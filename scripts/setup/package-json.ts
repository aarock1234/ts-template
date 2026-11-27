import { readFile, writeFile } from 'node:fs/promises';

import { z } from 'zod';

import type { Removal } from './features';

const PACKAGE_JSON_PATH = 'package.json';

const fieldsSchema = z.record(z.string(), z.unknown());
const entriesSchema = z.record(z.string(), z.string());

type PackageJsonChanges = {
	name: string;
	removal: Removal;
};

// returns the named section of package.json without the removed entries.
function pruneSection(section: unknown, removedNames: readonly string[]): Record<string, string> {
	const entries = Object.entries(entriesSchema.parse(section));
	const keptEntries = entries.filter(([name]) => !removedNames.includes(name));

	return Object.fromEntries(keptEntries);
}

// names the project and removes the scripts and dependencies of dropped features.
// every other field passes through untouched and in its original position.
export async function rewritePackageJson(changes: PackageJsonChanges): Promise<void> {
	const source = await readFile(PACKAGE_JSON_PATH, 'utf-8');
	const fields = fieldsSchema.parse(JSON.parse(source));

	const rewritten = {
		...fields,
		name: changes.name,
		scripts: pruneSection(fields.scripts, changes.removal.scripts),
		dependencies: pruneSection(fields.dependencies, changes.removal.dependencies),
		devDependencies: pruneSection(fields.devDependencies, changes.removal.dependencies),
	};

	await writeFile(PACKAGE_JSON_PATH, `${JSON.stringify(rewritten, null, '\t')}\n`);
}
