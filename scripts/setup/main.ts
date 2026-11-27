// configures a freshly scaffolded project: names it, removes the features it does not
// need, then deletes itself.
//
// without --yes, a short form asks for the name and which features to keep, starting
// from the flags. with --yes, the flags alone decide:
//
//	pnpm template:setup
//	pnpm template:setup --yes --no-ai
//	pnpm template:setup --yes --name my-app --no-database --no-docker
//
// --name defaults to the name of the project's directory. every feature in features.ts
// has a --<name> flag that defaults to true and a --no-<name> form that drops it.
// markers.ts describes how project files mark the content that belongs to a feature.
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';

import { features, removalFor, selectionOf } from './features';
import { askChoices } from './form';
import type { Choices } from './form';
import { loadMarkedFiles, removePaths, rewriteMarkedFiles } from './marked-files';
import { rewritePackageJson } from './package-json';
import { defaultProjectName, isValidProjectName, renameProject } from './project-name';

type Flags = {
	// whether to apply the flags without asking.
	isUnattended: boolean;
	choices: Choices;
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
			name: {
				type: 'string',
				default: defaultProjectName(),
			},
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
		choices: {
			name: values.name,
			selection: selectionOf(feature => featureValues[feature.name] !== false),
		},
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

// names the project, removes everything the selection drops, strips the remaining
// markers, deletes the setup command, and brings the lockfile and formatting in line
// with what is left. an invalid name or a malformed marker aborts before anything changes.
async function apply(choices: Choices): Promise<void> {
	if (!isValidProjectName(choices.name)) {
		throw new Error(
			`"${choices.name}" is not a valid package name: use lowercase letters, digits, ".", "_", and "-"`
		);
	}

	const removal = removalFor(choices.selection);
	const markedFiles = await loadMarkedFiles();

	// rewrite before removing paths so a marked file being deleted is not recreated,
	// and before renaming so the rename sees the files without their markers.
	await rewriteMarkedFiles(markedFiles, removal.tags);
	await removePaths(removal.paths);
	await renameProject(choices.name);
	await rewritePackageJson({
		name: choices.name,
		removal,
	});

	await run('pnpm install');
	await run('pnpm format');
}

async function main(): Promise<void> {
	const flags = parseFlags(process.argv.slice(2));
	const choices = flags.isUnattended ? flags.choices : await askChoices(flags.choices);

	if (!choices) {
		console.log('setup cancelled');

		return;
	}

	await apply(choices);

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
