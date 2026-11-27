# Principles and applicability

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Overview](#ts-overview)
- [Philosophy](#ts-philosophy)

<a id="ts-overview"></a>

# TypeScript Style Guide

Project-agnostic TypeScript style guide. Favor idiomatic TypeScript over clever abstractions.

**Example syntax baseline:** TypeScript 5.0+ for the guide's general examples. Use the target repository's installed compiler and dependency requirements; this is not a request to raise its minimum version.

<a id="ts-philosophy"></a>

## Philosophy

Write boring code. Prefer explicit over implicit. Optimize for reading, not writing. Keep functions small and focused. Use the type system to prevent bugs at compile time.

Code is a document for the next person maintaining it. A beautiful implementation lets a reader follow an operation continuously: names explain meaning, whitespace separates real stages, decisions stay visible, and structured values are not compressed into punctuation. Fewer lines or tokens are not an improvement when they increase the reader's work.

These principles apply across languages. TypeScript expresses them through expanded object values and types, validated boundaries, explicit asynchronous ownership, and focused modules. Follow the actual repository's runtime and public contracts rather than importing another language's syntax or architecture.

Read [object layout](functions.md#ts-object-literals), [responsibility boundaries](architecture.md#ts-readability-boundaries), and [design reasoning](design.md#ts-responsibilities) together when reviewing structure. A formatter verifies a particular layout, not whether a module has a coherent purpose or a function preserves the meaning of its result.
