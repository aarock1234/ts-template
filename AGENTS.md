# Repository guidance

- Read the local [typescript-style skill](.agents/skills/typescript-style/SKILL.md) and the relevant existing files before editing. Keep detailed language rules in the skill's owning topic references.
- Optimize for the person reading the whole operation. Expand every nonempty object literal and object type, including one-property options, nested schema shapes, arguments, and returns. Use purposeful whitespace and small focused functions.
- Keep I/O, validation, domain decisions, orchestration, and presentation separate when they have distinct reasons to change. Keep contracts with their capability; avoid unrelated type/helper dumps and trivial forwarding layers.
- Use `pnpm`. Preserve the runtime and dependency baselines in `package.json`; do not copy a dependency merely because another template uses it.
- Keep prompts in `prompts/` Markdown files. Use the `prompt-architect` skill when authoring or improving them. <!-- [ai] -->
- Validate untrusted JSON at its receiving boundary.
- Never add, write, run, propose, or plan tests unless explicitly requested. Type checking, linting, and formatting checks are separate; `pnpm check` runs all three and no tests.
- Review the actual changed code after formatting; formatter compliance does not establish readability. Preserve unrelated work and keep log messages lowercase except proper nouns.
