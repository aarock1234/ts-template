// configures a freshly scaffolded project by removing the features it does not need,
// then deletes itself.
//
// without --yes, a short form asks which features to keep, starting from the flags.
// with --yes, the flags alone decide:
//
//	pnpm template:setup
//	pnpm template:setup --yes --no-ai
//	pnpm template:setup --yes --no-database --no-docker
//
// every feature in features.ts has a --<name> flag that defaults to true and a
// --no-<name> form that drops it. markers.ts describes how project files mark the
// content that belongs to a feature.
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';

import { features, removalFor, selectionOf } from './features';
import type { Selection } from './features';
import { askSelection } from './form';
import { loadMarkedFiles, removePaths, rewriteMarkedFiles } from './marked-files';
import { prunePackageJson } from './package-json';

type Flags = {
	// whether to apply the flags without asking.
	isUnattended: boolean;
	selection: Selection;
};

const keepFlag = {
	type: 'boolean',
	default: true,
} as const;

function parseFlags(args: string[]): Flags {
	const featureFlags = Object.fromEntries(features.map(feature => [feature.name, keepFlag]));

	const { values } = parseArgs({
		args,
		options: {
			...featureFlags,
			yes: {
				type: 'boolean',
				short: 'y',
				default: false,
			},
		},
		allowNegative: true,
		strict: true,
	});

	// the feature flags are built from data, so their names are not part of the parsed type.
	const featureValues: Record<string, unknown> = values;

	return {
		isUnattended: values.yes,
		selection: selectionOf(feature => featureValues[feature.name] !== false),
	};
}

// runs a command line in the project root, streaming its output.
function run(commandLine: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const child = spawn(commandLine, {
			stdio: 'inherit',
			shell: true,
		});

		child.on('error', reject);
		child.on('close', exitCode => {
			if (exitCode === 0) {
				resolve();

				return;
			}

			reject(new Error(`${commandLine} exited with code ${exitCode}`));
		});
	});
}

// removes everything the selection drops, strips the remaining markers, deletes the
// setup command, and brings the lockfile and formatting in line with what is left.
// malformed markers abort before anything changes.
async function apply(selection: Selection): Promise<void> {
	const removal = removalFor(selection);
	const markedFiles = await loadMarkedFiles();

	// rewrite before removing paths so a marked file being deleted is not recreated.
	await rewriteMarkedFiles(markedFiles, removal.tags);
	await removePaths(removal.paths);
	await prunePackageJson(removal);

	await run('pnpm install');
	await run('pnpm format');
}

async function main(): Promise<void> {
	const flags = parseFlags(process.argv.slice(2));
	const selection = flags.isUnattended ? flags.selection : await askSelection(flags.selection);

	if (!selection) {
		console.log('setup cancelled');

		return;
	}

	await apply(selection);

	console.log('\nsetup complete');
}

// prints an error with the chain of causes that led to it.
function reportFailure(error: unknown): void {
	console.error(`error: ${error instanceof Error ? error.message : String(error)}`);

	if (error instanceof Error && error.cause !== undefined) {
		reportFailure(error.cause);
	}
}

try {
	await main();
} catch (error) {
	reportFailure(error);

	process.exitCode = 1;
}
