import type { NextConfig } from 'next';

const config: NextConfig = {
	output: 'standalone', // [docker]
	// [ai]
	// loadPrompt() reads prompts/*.md at runtime, which the file tracer cannot follow,
	// so the markdown files are included in the standalone output explicitly.
	outputFileTracingIncludes: {
		'/**': ['./prompts/**/*.md'],
	},
	// [/ai]
};

export default config;
