import { join } from 'node:path';

// resolved from the working directory, not this file: a bundled server module no longer
// sits beside the source tree, while Next.js, the standalone server, and scripts all run
// from the project root.
export const PROMPTS_DIR = join(process.cwd(), 'prompts');

export const PROMPT_EXTENSION = '.md';

// matches a {{DIRECTIVE}} placeholder and captures its name.
export const DIRECTIVE_PATTERN = /\{\{([A-Z][A-Z0-9_]*)\}\}/g;

// lists the distinct directive names a template uses, in order of first appearance.
export function templateDirectives(template: string): string[] {
	const names = new Set<string>();

	for (const [, name] of template.matchAll(DIRECTIVE_PATTERN)) {
		if (name !== undefined) {
			names.add(name);
		}
	}

	return [...names];
}
