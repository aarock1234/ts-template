# Classes and configuration

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Constructor Pattern](#ts-constructors)
- [Options Pattern](#ts-options)
- [Abstract Base Classes](#ts-abstract-classes)

<a id="ts-classes"></a>

## Class Patterns

Choose [constructor dependencies](#ts-constructors), [named options](#ts-options), or [a shared processing algorithm](#ts-abstract-classes) from the actual ownership and behavior required.


<a id="ts-constructors"></a>

### Constructor Pattern

Inject dependencies through the constructor and keep the dependency contract small. Use parameter properties when they make ownership clear; do not keep unused fields merely to suggest a service architecture. A plain function is sufficient when the operation has no useful instance state or object contract.

```typescript
type User = {
	id: string;
	name: string;
};

type UserRepository = {
	findById(id: string): Promise<User | undefined>;
};

class UserService {
	constructor(private readonly users: UserRepository) {}

	findUser(id: string): Promise<User | undefined> {
		return this.users.findById(id);
	}
}
```


<a id="ts-options"></a>

### Options Pattern

Use a named options object when several configuration values have similar types or independent defaults. Make the units visible in names, apply defaults with `??` when zero or an empty string has meaning, and validate configuration where it becomes authoritative.

```typescript
type PreviewOptions = {
	maxLength?: number;
	ellipsis?: string;
};

class TextPreview {
	private readonly maxLength: number;
	private readonly ellipsis: string;

	constructor(options: PreviewOptions = {}) {
		const maxLength = options.maxLength ?? 80;
		const ellipsis = options.ellipsis ?? '…';

		if (!Number.isInteger(maxLength) || maxLength < ellipsis.length) {
			throw new RangeError('maxLength must be an integer at least as long as ellipsis');
		}

		this.maxLength = maxLength;
		this.ellipsis = ellipsis;
	}

	format(text: string): string {
		if (text.length <= this.maxLength) {
			return text;
		}

		const prefixLength = this.maxLength - this.ellipsis.length;
		const prefix = text.slice(0, prefixLength).trimEnd();

		return `${prefix}${this.ellipsis}`;
	}
}

const preview = new TextPreview({
	maxLength: 120,
	ellipsis: '...',
});

const summary = preview.format('A long report title that needs a bounded preview.');
```

This example counts UTF-16 code units. User-facing truncation that must preserve emoji or combined characters needs an explicit grapheme-segmentation contract rather than assuming `slice` counts visible characters.

For service options, name time units (`timeoutMs`) and distinguish retry counts from total attempts. Inject a real logger instead of assuming `console` implements the project's structured logger contract. See [HTTP ownership](http.md) and [logging](logging.md) for the behavior behind those options.


<a id="ts-abstract-classes"></a>

### Abstract Base Classes

Use an abstract class when related implementations share an actual algorithm and own its steps. A method contract alone usually needs an interface; reusable transformations usually need functions. Keep the subclass's public construction path visible and use every injected dependency.

```typescript
abstract class BaseProcessor<TInput, TOutput> {
	protected constructor(private readonly validateInput: (input: TInput) => void) {}

	process(input: TInput): TOutput {
		this.validateInput(input);

		return this.execute(input);
	}

	protected abstract execute(input: TInput): TOutput;
}

function validateNumbers(values: readonly number[]): void {
	if (values.length === 0 || values.some(value => !Number.isFinite(value))) {
		throw new RangeError('expected at least one finite number');
	}
}

class NumberListProcessor extends BaseProcessor<readonly number[], string> {
	constructor() {
		super(validateNumbers);
	}

	protected execute(values: readonly number[]): string {
		return values.join(', ');
	}
}

const processor = new NumberListProcessor();
const label = processor.process([2, 3, 5]);
```

The generic parameters preserve the input/output relationship without inventing a PDF implementation or retaining unused logger/configuration fields. An asynchronous processor can use `Promise<Output>` as its output contract; its caller must follow [async ownership](async.md). Keep the validation appropriate to the actual input rather than assuming every generic value forbids `null`.

