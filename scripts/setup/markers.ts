// project files mark feature-specific content with comments made only of tags.
//
// a block runs from a full-line "[tag]" comment to the matching "[/tag]", and blocks may
// nest. the comment may be written as "# [tag]", "// [tag]", "<!-- [tag] -->", or, between
// JSX elements, "{/* [tag] */}". a trailing "// [tag]", "# [tag]", or "<!-- [tag] -->"
// marks a single line instead, which is removed when any of its tags is.

type PlainLine = {
	kind: 'plain';
	text: string;
};

type BlockOpenLine = {
	kind: 'open';
	tag: string;
};

type BlockCloseLine = {
	kind: 'close';
	tag: string;
};

type InlineMarkedLine = {
	kind: 'inline';
	// the line as written, without its marker comment.
	text: string;
	tags: string[];
};

export type MarkedLine = PlainLine | BlockOpenLine | BlockCloseLine | InlineMarkedLine;

const BLOCK_MARKER = /^(?:#|\/\/|<!--|\{\/\*)\s*\[(\/?)([a-z0-9-]+)\](?:\s*(?:-->|\*\/\}))?$/;
const INLINE_MARKER = /^(.*?\S)\s+(?:#|\/\/|<!--)((?:\s*\[[a-z0-9-]+\])+)(?:\s*-->)?\s*$/;
const TAG_TOKEN = /\[([a-z0-9-]+)\]/g;

// splits text, which must use "\n" line endings, into classified lines.
// throws when a marker carries an unknown tag, a block is unbalanced, or blocks overlap
// without nesting, so a malformed file is reported before anything is changed.
export function parseMarkers(text: string, knownTags: readonly string[]): MarkedLine[] {
	const lines = text.split('\n').map(parseLine);
	const openBlocks: BlockOpenLine[] = [];

	for (const [index, line] of lines.entries()) {
		const lineNumber = index + 1;
		const unknownTag = lineTags(line).find(tag => !knownTags.includes(tag));

		if (unknownTag !== undefined) {
			throw new Error(`line ${lineNumber}: unknown tag [${unknownTag}]`);
		}

		if (line.kind === 'open') {
			openBlocks.push(line);
		}

		if (line.kind === 'close' && openBlocks.pop()?.tag !== line.tag) {
			throw new Error(`line ${lineNumber}: [/${line.tag}] does not close the innermost open block`);
		}
	}

	const unclosedBlock = openBlocks.at(-1);

	if (unclosedBlock) {
		throw new Error(`[${unclosedBlock.tag}] is never closed`);
	}

	return lines;
}

function parseLine(raw: string): MarkedLine {
	const block = BLOCK_MARKER.exec(raw.trim());

	if (block?.[2] !== undefined) {
		return {
			kind: block[1] === '/' ? 'close' : 'open',
			tag: block[2],
		};
	}

	const inline = INLINE_MARKER.exec(raw);

	if (inline?.[1] === undefined || inline[2] === undefined) {
		return {
			kind: 'plain',
			text: raw,
		};
	}

	const tags = Array.from(inline[2].matchAll(TAG_TOKEN), token => token[1] ?? '');

	return {
		kind: 'inline',
		text: inline[1],
		tags,
	};
}

function lineTags(line: MarkedLine): string[] {
	if (line.kind === 'plain') {
		return [];
	}

	return line.kind === 'inline' ? line.tags : [line.tag];
}

// renders lines without the blocks and inline lines tagged with any removed tag, and
// without any remaining markers. a blank line that would directly follow another blank
// line, or start the file, only because lines between them were dropped is dropped too.
export function renderWithout(lines: readonly MarkedLine[], removedTags: readonly string[]): string {
	const kept: string[] = [];
	let removedDepth = 0;
	let hasDroppedSinceKept = false;

	for (const line of lines) {
		if (removedDepth > 0) {
			removedDepth += blockDepthChange(line);
			hasDroppedSinceKept = true;

			continue;
		}

		if (line.kind === 'open' || line.kind === 'close') {
			if (line.kind === 'open' && removedTags.includes(line.tag)) {
				removedDepth = 1;
			}

			hasDroppedSinceKept = true;

			continue;
		}

		if (line.kind === 'inline' && line.tags.some(tag => removedTags.includes(tag))) {
			hasDroppedSinceKept = true;

			continue;
		}

		if (hasDroppedSinceKept && isBlank(line.text) && endsBlank(kept)) {
			continue;
		}

		kept.push(line.text);
		hasDroppedSinceKept = false;
	}

	return kept.join('\n');
}

function blockDepthChange(line: MarkedLine): number {
	if (line.kind === 'open') {
		return 1;
	}

	return line.kind === 'close' ? -1 : 0;
}

function isBlank(text: string): boolean {
	return text.trim() === '';
}

function endsBlank(lines: readonly string[]): boolean {
	const lastLine = lines.at(-1);

	return lastLine === undefined || isBlank(lastLine);
}
