// what to delete when a feature is not kept.
export type Removal = {
	// files and directories, removed recursively.
	paths: readonly string[];
	// marked sections, removed from every marked file.
	tags: readonly string[];
	// entries removed from dependencies and devDependencies in package.json.
	dependencies: readonly string[];
	// entries removed from scripts in package.json.
	scripts: readonly string[];
};

type Feature = {
	// names the feature's flag and its marker tag.
	name: string;
	label: string;
	description: string;
	removal: Removal;
};

// the single source of truth for the features a project can drop. the flags, the form,
// the known tags, and removal all derive from this list.
export const features = [
	{
		name: 'ai',
		label: 'AI',
		description: 'AI SDK, OpenRouter provider, Markdown prompts, structured and streaming output',
		removal: {
			paths: [
				'lib/ai',
				'prompts',
				'scripts/example.ts',
				'scripts/generate-prompt-types.ts',
				'lib/documents/summary.ts',
				'lib/documents/summarize.ts',
				'app/api/documents/[id]/summary',
				'app/documents/[id]/document-summary.tsx',
			],
			tags: ['ai'],
			dependencies: ['ai', '@ai-sdk/provider-utils', '@ai-sdk/react', '@openrouter/ai-sdk-provider'],
			scripts: ['generate:prompts'],
		},
	},
	{
		name: 'database',
		label: 'PostgreSQL',
		description: 'Drizzle ORM, migrations, and the documents example built on them',
		removal: {
			paths: [
				'lib/db',
				'drizzle.config.ts',
				'lib/documents/documents.ts',
				'lib/documents/summarize.ts',
				'app/api/documents',
				'app/documents',
				'app/readyz',
			],
			tags: ['database'],
			dependencies: ['drizzle-orm', 'drizzle-kit', 'postgres', '@ai-sdk/react'],
			scripts: ['db:generate', 'db:migrate', 'db:push', 'db:studio'],
		},
	},
	{
		name: 'docker',
		label: 'Docker',
		description: 'multi-stage Dockerfile and a Compose stack',
		removal: {
			paths: ['Dockerfile', 'compose.yaml', '.dockerignore'],
			tags: ['docker'],
			dependencies: [],
			scripts: [],
		},
	},
] as const satisfies readonly Feature[];

export type FeatureName = (typeof features)[number]['name'];

// which features the project keeps.
export type Selection = Record<FeatureName, boolean>;

// the bundled PostgreSQL container needs both the database and Docker.
const bundledDatabaseRemoval: Removal = {
	paths: [],
	tags: ['database-docker'],
	dependencies: [],
	scripts: [],
};

// content that exists only because some feature reads a runtime secret.
const runtimeSecretsRemoval: Removal = {
	paths: ['lib/documents'],
	tags: ['runtime-secrets'],
	dependencies: [],
	scripts: [],
};

// the setup command removes itself. it always applies.
const setupRemoval: Removal = {
	paths: ['scripts/setup'],
	tags: ['setup'],
	dependencies: [],
	scripts: ['template:setup'],
};

const derivedRemovals = [bundledDatabaseRemoval, runtimeSecretsRemoval, setupRemoval];

// every tag a marked file may use. a marker with any other tag is a mistake and aborts setup.
export const knownTags = [...features.map(feature => feature.removal), ...derivedRemovals].flatMap(
	removal => removal.tags
);

// builds a selection by asking, for each feature in order, whether it is kept.
export function selectionOf(isKept: (feature: (typeof features)[number]) => boolean): Selection {
	const entries = features.map(feature => [feature.name, isKept(feature)]);

	// Object.fromEntries cannot express that the keys are exactly the feature names.
	return Object.fromEntries(entries) as Selection;
}

// returns everything to delete for the features a selection drops.
export function removalFor(selection: Selection): Removal {
	const removals: Removal[] = features.filter(feature => !selection[feature.name]).map(feature => feature.removal);

	if (!selection.database || !selection.docker) {
		removals.push(bundledDatabaseRemoval);
	}

	if (!selection.ai && !selection.database) {
		removals.push(runtimeSecretsRemoval);
	}

	removals.push(setupRemoval);

	return {
		paths: removals.flatMap(removal => removal.paths),
		tags: removals.flatMap(removal => removal.tags),
		dependencies: removals.flatMap(removal => removal.dependencies),
		scripts: removals.flatMap(removal => removal.scripts),
	};
}
