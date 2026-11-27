# Functions, control flow, and formatting

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Variables](#ts-variables)
- [Arrow Functions vs Declarations](#ts-function-declarations)
- [Explicit Return Types](#ts-return-types)
- [Guard Clauses](#ts-guard-clauses)
- [Ternaries](#ts-ternaries)
- [Prefer Template Literals Over String Concatenation](#ts-template-literals)
- [Object Literals](#ts-object-literals)

<a id="ts-variables"></a>

## Variables

`const` by default. `let` only when reassignment is needed. Never `var`.

```typescript
// GOOD
const maxRetries = 3;
const users = await fetchUsers(); // const binds the reference, not the value

let attempt = 0;
while (attempt < maxRetries) {
  attempt += 1;
  // ...
}

// BAD
var timeout = 5000; // never var
let baseUrl = "https://api.example.com"; // never reassigned — use const
```

<a id="ts-functions"></a>

## Functions

Use [function-shape conventions](functions.md#ts-function-declarations) and [public return contracts](functions.md#ts-return-types) for the functions being changed.

<a id="ts-function-declarations"></a>

### Arrow Functions vs Declarations

Prefer `function` declarations for top-level and exported functions, arrows for callbacks and inline expressions, and method shorthand in objects and classes. Preserve binding semantics: use a function expression when a callback API supplies `this`, and explicitly bind or wrap a method when it is passed without its receiver. An arrow property can be appropriate when a class deliberately exposes a callback that keeps the instance receiver.

```typescript
// GOOD: function declaration for top-level / exported
export function createUser(input: CreateUserInput): Promise<User> {
  // ...
}

// GOOD: arrow for callbacks
const activeUsers = users.filter((user) => user.isActive);
app.get("/health", (req, res) => res.json({ status: "ok" }));

// GOOD: method shorthand in objects
const userRepository = {
  async findById(id: string) {
    return db.user.findUnique({ where: { id } });
  },
};

// AVOID: a top-level arrow does not follow the declaration convention
export const createUser = async (input: CreateUserInput): Promise<User> => {
  // ...
};

// AVOID when the callback does not need its own this
users.filter(function (user) {
  return user.isActive;
});
```

**Why:** `function` declarations are hoisted and stand out visually as top-level units. Arrows are concise and capture `this` lexically, making them useful for callbacks. An arrow assigned to a named binding can also receive an inferred name; the preference is about readable structure and binding semantics, not a claim that all arrows are anonymous.

For a library whose filter callback is invoked with `this: User`:

```typescript
const activeUsers = database.filterUsers(function (this: User) {
  return this.isActive;
});
```

Sources: [TypeScript callback this](https://www.typescriptlang.org/docs/handbook/2/functions.html#declaring-this-in-a-function), [class binding choices](https://www.typescriptlang.org/docs/handbook/2/classes.html#this-at-runtime-in-classes).

<a id="ts-return-types"></a>

### Explicit Return Types

Write explicit return types on exported functions. Omit them on internal functions where inference is clear.

```typescript
// GOOD: explicit return type on exports — documents the contract
export function getUser(id: string): Promise<User | null> {
  return db.user.findUnique({ where: { id } });
}

export function parseConfig(raw: string): Result<Config> {
  // ...
}

// GOOD: omit on internal functions where the type is obvious
function buildWhereClause(filters: Filters) {
  return {
    ...(filters.status && { status: filters.status }),
    ...(filters.createdAfter && { createdAt: { gte: filters.createdAfter } }),
  };
}

// GOOD: omit on simple callbacks
const names = users.map((user) => user.name);
```

**Why:** Explicit return types on exports catch accidental return type changes at the definition site instead of at every call site, produce clearer error messages, and serve as documentation. For internal functions, inference keeps things concise without losing safety.

If the public contract promises an existing `User`, narrow the nullable result and throw or return a domain outcome before returning it. Framework-managed component signatures may rely on inference when that is the established framework convention; preserve that exception deliberately rather than adding inaccurate annotations.

<a id="ts-control-flow"></a>

## Control Flow

<a id="ts-guard-clauses"></a>

### Guard Clauses

Handle invalid cases first and return/throw early. This eliminates nesting and keeps the main logic at the top indentation level.

```typescript
// BAD: nested conditionals
async function updateUser(id: string, input: UpdateUserInput): Promise<User> {
  const user = await db.user.findUnique({ where: { id } });
  if (user) {
    if (user.isActive) {
      const updated = await db.user.update({ where: { id }, data: input });
      return updated;
    } else {
      throw new ForbiddenError(`user ${id} is deactivated`);
    }
  } else {
    throw new NotFoundError(`user ${id}`);
  }
}

// GOOD: guard clauses, flat structure
async function updateUser(id: string, input: UpdateUserInput): Promise<User> {
  const user = await db.user.findUnique({ where: { id } });

  if (!user) {
    throw new NotFoundError(`user ${id}`);
  }

  if (!user.isActive) {
    throw new ForbiddenError(`user ${id} is deactivated`);
  }

  return db.user.update({ where: { id }, data: input });
}
```

The pattern: validate preconditions at the top, exit early on failure, then proceed with the happy path unindented. Always use blocks for `if` statements — no braceless one-liners.

<a id="ts-ternaries"></a>

### Ternaries

Use ternaries for simple, single-condition expressions. Never nest them.

```typescript
// GOOD: simple ternary
const label = isActive ? "enabled" : "disabled";
const timeout = isProduction ? 30_000 : 5_000;

// BAD: nested ternary — use if/else or a function
const label = isAdmin
  ? "admin"
  : isModerator
    ? "moderator"
    : isActive
      ? "user"
      : "guest";

// GOOD: extract to a function or use if/else
function getRoleLabel(user: User): string {
  if (user.isAdmin) {
    return "admin";
  }

  if (user.isModerator) {
    return "moderator";
  }

  if (user.isActive) {
    return "user";
  }

  return "guest";
}
```

<a id="ts-strings"></a>

## Strings

<a id="ts-template-literals"></a>

### Prefer Template Literals Over String Concatenation

Use template literals (backtick strings) for building strings. Never use string concatenation (`+`) unless there is a specific reason it is necessary (e.g., performance-critical hot paths where the engine optimizes `+` better, or building strings incrementally in a loop with an accumulator).

```typescript
// BAD: string concatenation
const greeting = "hello, " + name + "!";
const url = baseUrl + "/users/" + userId + "/posts";
const message = "user " + user.name + " (" + user.email + ") signed in";

// GOOD: template literals
const greeting = `hello, ${name}!`;
const url = `${baseUrl}/users/${userId}/posts`;
const message = `user ${user.name} (${user.email}) signed in`;

// BAD: concatenation for multi-line strings
const html =
  '<div class="card">' + "\n" + "  <h1>" + title + "</h1>" + "\n" + "</div>";

// GOOD: template literals for multi-line strings
const html = `<div class="card">
  <h1>${title}</h1>
</div>`;

// ACCEPTABLE: concatenation in a loop accumulator
let csv = "";
for (const row of rows) {
  csv += row.join(",") + "\n";
}
```

<a id="ts-object-literals"></a>

## Object Literals

Write every nonempty object literal and object type on multiple lines, with one property per line. This includes single-property objects, function arguments, returned values, schema shapes, nested records, and discriminated-union variants. Use trailing commas where the repository's syntax and formatter allow them.

The purpose is to expose structure, keep additions easy to review, and avoid making a reader unpack several decisions from one line. An object fitting within the line width is not a reason to collapse it. Empty objects may remain `{}`. Named imports and destructuring bindings are not object literals and can retain their idiomatic compact form.

```typescript
// GOOD: structured values have one property per line
const config = {
  timeout: 5000,
  retries: 3,
};
return {
  success: true,
  data,
};

// GOOD: the rule also applies to a single-property value
return {
  data,
};

res.json({
  error: error.message,
});

throw new Error("failed", {
  cause: error,
});

type Failure = {
  error: Error;
};

// BAD: multiple properties crammed on one line
const config = { timeout: 5000, retries: 3 };
return { success: true, data };

// BAD: one field does not make a record an exception
return { data };
```

Prettier's `objectWrap: 'preserve'` retains a deliberately inserted newline after an opening brace; it does not expand every newly written inline literal. Write the readable layout first, run the formatter, and inspect the result. Do not add widespread formatter-ignore comments as a substitute for clear code. Preserve generated/vendor code and syntax-required forms; document a real compatibility exception rather than making compressed objects the default.

Sources: [reference 1](https://nodejs.org/api/errors.html#errorcause).
