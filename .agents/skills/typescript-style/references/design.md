# Design, workflows, and prompt files

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Design](#ts-design)
- [One Definition Per Concept](#ts-one-definition)
- [Make Illegal States Unrepresentable](#ts-legal-states)
- [Carry Meaning as Data](#ts-meaning-as-data)
- [Code Owns Facts, Models Own Prose](#ts-facts-and-prose)
- [Records Over Parallel Arrays](#ts-related-data)
- [One Responsibility Per Function](#ts-responsibilities)
- [Expensive Work Belongs in the Workflow](#ts-durable-work)
- [Prompts Are Files](#ts-prompt-files)
- [Build the Smallest Model That Fits](#ts-smallest-model)
- [Readability and Abstraction Decisions](#ts-readability-and-abstraction-decisions)

<a id="ts-design"></a>

## Design

The [module conventions](modules.md) and [function conventions](functions.md) explain how a line reads. These are about how the pieces fit, and they are what a reviewer requests changes over. Slop at this level survives formatting: it is a shape declared twice, a fact held in two places, meaning thrown away and guessed back, a function that does five things behind one `catch`.


<a id="ts-one-definition"></a>

### One Definition Per Concept

A shape is declared once and derived everywhere else. A second declaration of the same fields is a second thing to update, and the two drift. Derive narrower or wider variants from the one definition with `Pick`, `Omit`, `Partial`, `.pick()`, `.extend()`, and `z.infer`; never retype the fields, and never reach into another schema for a description you could share.

```typescript
// BAD: the derived element restates the planned element, contest object included
type DerivedElement = {
	name: string;
	requirement: string;
	verification: string;
	equivalents: string[];
	contest: {
		kind: 'facts' | 'rule';
		result: 'won' | 'lost' | 'open';
	};
};

// BAD: the model output schema retypes the persisted schema field by field and steals its descriptions
const feedbackOutputSchema = z.object({
	feedback: z.string().describe(componentFeedbackSchema.shape.feedback.description!),
	takeaway: z.string().describe(componentFeedbackSchema.shape.takeaway.description!),
});

// GOOD: one definition, variants derived from it
type DerivedElement = Pick<PlannedElement, 'name' | 'requirement' | 'verification' | 'equivalents'> & {
	contest: ElementContest;
};

const feedbackFields = {
	feedback: z.string().describe('...'),
	takeaway: z.string().describe('...'),
};

const componentFeedbackSchema = z.object({
	...feedbackFields,
	version: z.number(),
});

const feedbackOutputSchema = z.object(feedbackFields);
```

The same holds for facts at runtime: a grade, a status, a total has one authoritative representation. Other shapes of it are adapters that read from the authority, never second copies that can disagree with it.

This rule applies to the same concept with the same reason to change. A persistence row, external DTO, and domain value may intentionally have different contracts. Use explicit adapters between them rather than coupling them solely because some current fields match. Keep one authority for a fact while allowing its boundary representations to differ.


<a id="ts-legal-states"></a>

### Make Illegal States Unrepresentable

When a comment explains which combinations of fields are allowed, the type is wrong. Model the variants as a discriminated union so the compiler enforces the relationship. Likewise, a `boolean` return that means "it worked, or it failed and was saved, or it fell back" collapses several outcomes into one bit the caller has to reconstruct; return the outcome as data.

```typescript
// BAD: the relationship lives in a comment; { grader: 'legacy', decisionId: 'abc' } type-checks
type GradeStamp = {
	grader: 'rubric' | 'legacy';
	// set when grader is 'rubric', null otherwise
	decisionId: string | null;
};

// BAD: true means graded and saved; false means either it could not grade or the save failed
declare function gradeWithRubric(attempt: Attempt): Promise<boolean>;

// GOOD: each variant carries exactly what it has
type GradeStamp =
	| {
			grader: 'rubric';
			decisionId: string;
	  }
	| { grader: 'legacy' };

type RubricOutcome =
	| {
			kind: 'graded';
			grade: Grade;
			stamp: GradeStamp;
	  }
	| {
			kind: 'ineligible';
			reason: string;
	  };

declare function gradeWithRubric(attempt: Attempt): Promise<RubricOutcome>;
```

The declarations compare alternative public contracts, not implementations to paste together. Each caller can narrow `kind` and retain the outcome's meaning; keep persistence failures separate as described in [focused responsibilities](#ts-responsibilities).


<a id="ts-meaning-as-data"></a>

### Carry Meaning as Data

Never throw a semantic field away and infer it back from a display label, the spelling of an ID, or a sentence the code generated earlier. The label will be reworded, the ID scheme will change, the generated sentence will be edited, and the inference breaks on data already persisted.

```typescript
// BAD: the component is recovered from the title text and the id spelling
function rowComponent(row: Criterion): Component {
	if (row.title === STRUCTURE_LABELS.conclusion) return 'conclusion';
	return row.checks.find(check => check.id === 'rule') ? 'rule' : 'application';
}

// BAD: a synthetic sentence written by an adapter is detected by matching its phrasing
const isFiller = (rule: string) => /^Apply .+ only within the closed .+ issue set\.$/.test(rule);

// GOOD: the field the code needs is on the record
function rowComponent(row: Criterion): Component {
	return row.component;
}
```


<a id="ts-facts-and-prose"></a>

### Code Owns Facts, Models Own Prose

Do not parse natural language with regular expressions and word lists to decide something the system already knows. A grammar of verbs, negations, and clause boundaries is fragile in both directions and grows forever. Decide the fact in code, hand the model the settled facts, and ask it only to explain them; validate its output structurally, by IDs and enumerations, not by reading its English.

```typescript
// BAD: a hand-built grammar decides whether prose claims full credit
const CLAIM = /\b(?:full credit|every element|(?:met|covered|proved) in full|(?:did|covers?) everything)\b/gi;
const NOT_A_CLAIM_BEFORE = /\b(?:to|would|not|never|short of)\s+(?:[\w'-]+\s+){0,2}$/i;

// GOOD: the model receives the verdicts and returns explanations keyed to them
const outputSchema = z.object({
	explanations: z.array(
		z.object({
			checkId: z.string(),
			text: z.string(),
		})
	),
});
// code verifies every checkId exists and that no explanation is attached to an unsettled check
```


<a id="ts-related-data"></a>

### Records Over Parallel Arrays

Data that belongs together travels together. Two arrays that must stay in the same order are one array of records that has not been written yet, and every sort, filter, or scale between them is a place to desynchronize them.

```typescript
// BAD: identity in one array, points in another, related by index
const areas: Area[] = [];
const points: number[] = [];
scale(points, total);
areas.forEach((area, k) => emit(area, points[k]));

// GOOD: one record per area through every stage
type Allocation = {
	area: Area;
	points: number;
};

const allocations: Allocation[] = [];
const scaled = allocations.map(entry => ({
	...entry,
	points: entry.points * factor,
}));
```


<a id="ts-responsibilities"></a>

### One Responsibility Per Function

A function computes a result, or persists one, or decides a fallback. Not all three behind one `try`. When a persistence failure is caught by the same `catch` as a computation failure, a transient database error changes the program's meaning, here by selecting a different grader after a correct grade already existed.

```typescript
// BAD: compute, save, and fall back share one catch
try {
	const outcome = await rubric.grade(attempt);
	await storage.saveGrade(attempt.id, outcome);
	return true;
} catch {
	return false; // caller now runs the legacy grader
}

// GOOD: resolve the fallback before persistence; a storage error stays a storage error
const outcome = await gradeOrFallback(attempt);
await storage.saveGrade(attempt.id, outcome);
```

The same instinct applies to modules: a file that owns schemas, prompt assembly, prose parsing, retries, and fallback rendering is five files. Split by responsibility, and keep display adapters out of the domain module's imports.


<a id="ts-durable-work"></a>

### Expensive Work Belongs in the Workflow

A request handler that makes several model calls before it has a durable ID loses all of that work on a restart, and gives the caller nothing to poll. Mint the ID, start the workflow or job, return, and do the work in the activity where retries, cancellation, and progress already live.

```typescript
// BAD: minutes of derivation inside the request, then the workflow starts
router.post('/prepare', async (req, res) => {
	const derived = await deriveElements(req.body); // several model calls
	const id = await workflows.start(derived);
	res.json({ id });
});

// GOOD: the request mints the ID and hands off; the activity derives
router.post('/prepare', async (req, res) => {
	const id = await workflows.start(prepareSchema.parse(req.body));
	res.json({ id });
});
```

Apply this handoff to long-running or restart-sensitive work that needs progress, retries, or durable results. A short bounded request with multiple independent calls does not automatically need a queue. Choose the boundary from latency, ownership, cancellation, and restart requirements; preserve the durable identity before expensive work when the operation needs one.


<a id="ts-prompt-files"></a>

### Prompts Are Files

Model instructions live in the project's dedicated Markdown prompts directory (`prompts/*.md` in the template; `src/prompts/*.md` when that fits the repository), loaded with the project's prompt loader and its validated `{{PLACEHOLDERS}}`. Not in a string array joined with `\n\n`, not in a template literal with escaped backticks. Prose in a Markdown file can be read, diffed, and edited by anyone; prose in TypeScript quoting cannot. Constants and schema descriptions stay in code and arrive through placeholders.

```typescript
// BAD: the prompt is a TypeScript constant
export const DERIVE_SYSTEM = ['You derive legal elements ...', 'Rules: ...', `Return at most ${MAX} elements.`].join('\n\n');

// GOOD: the prompt is a file; code supplies the values
const system = await loadPrompt('derive-elements', { MAX_ELEMENTS: String(MAX) });
```

Keep prompt assets in deployment packaging as well as source control. The template includes dynamic Markdown reads in its standalone output tracing. Choose the project's existing synchronous or asynchronous loader contract instead of adding an unnecessary await or inventing a second loader.


<a id="ts-smallest-model"></a>

### Build the Smallest Model That Fits

No structure for a caller that does not exist yet, no option nobody passes, no count-dependent exception to a validation that otherwise holds. A rule that says "remove unsupported criteria, unless that would leave fewer than three" has made a structural minimum more authoritative than the validation. Say what the code decides clearly. When an exception is necessary, name its domain reason and represent it explicitly. An unexplained fallback or count-based escape from validation deserves review; the presence of the word "unless" is not itself a design defect.


<a id="ts-readability-and-abstraction-decisions"></a>

## Readability and Abstraction Decisions

Optimize for a reader who must change the code later. Use descriptive domain names, purposeful blank lines between reasoning steps, and multiline object literals when they carry several independent facts. Split distinct responsibilities into separate files, but keep a short coherent operation together when extraction would only make the reader jump between names with no added meaning.

Extract a function when its name explains a step, it hides a meaningful detail, or it establishes a useful boundary. Do not extract only to satisfy a line-count threshold. Keep related conditions visible; avoid packing validation, transformation, persistence, and fallback into a clever expression.

Use a named options object when arguments have similar types, several optional values, or unclear positional meaning. Keep simple one- or two-argument operations direct. A generic should preserve a real relationship between inputs and outputs; a type parameter mentioned once often adds ceremony without a useful guarantee.

Introduce an interface, layer, base class, or shared helper for an existing dependency boundary or repeated behavior with the same reason to change. Prefer a little explicit repetition to an abstraction with unrelated modes, speculative knobs, or hidden failure semantics. A design may need an intentional exception; explain the domain reason instead of banning exceptions by wording.

During review, describe the concrete comprehension cost: an unclear name, hidden side effect, duplicated authority, unexplained state combination, or broad failure handler. A formatter can confirm layout rules but cannot establish these design qualities. Keep such feedback advisory until the evidence supports a specific rule violation.

Related: [Function declarations](functions.md#ts-function-declarations), [focused responsibilities](design.md#ts-responsibilities), [repository conventions](workflow.md#ts-repository-baseline-and-migrations).

