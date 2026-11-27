# Advanced type tools

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Branded Types (Nominal Typing)](#ts-branded-types)
- [Utility Types](#ts-utility-types)
- [Template Literal Types](#ts-template-literal-types)
- [Conditional Types and `infer`](#ts-conditional-types)

<a id="ts-branded-types"></a>

### Branded Types (Nominal Typing)

Prevent mixing up values that share the same base type.

```typescript
// Problem: all IDs are strings, easy to mix up
function getUser(userId: string): Promise<User>;
function getPost(postId: string): Promise<Post>;

getUser(postId); // no error! but semantically wrong

// Solution: branded types
type Brand<T, B> = T & { readonly __brand: B };

type UserId = Brand<string, 'UserId'>;
type PostId = Brand<string, 'PostId'>;
type OrderId = Brand<string, 'OrderId'>;

// Constructor functions
function createUserId(id: string): UserId {
	return id as UserId;
}

function createPostId(id: string): PostId {
	return id as PostId;
}

// Now the compiler catches mistakes
function getUser(userId: UserId): Promise<User>;
function getPost(postId: PostId): Promise<Post>;

const userId = createUserId('user-123');
const postId = createPostId('post-456');

getUser(userId); // ok
getUser(postId); // error: PostId not assignable to UserId

// Works with Zod too
const userIdSchema = z.uuid().transform(createUserId);
const postIdSchema = z.uuid().transform(createPostId);
```

The constructors above only brand a string; they do not validate its format. Keep such assertions at a small trusted boundary and use the validating schema when input is external. The `user-123` strings illustrate nominal separation only; they are not UUID examples. Choose the actual identifier format required by the domain rather than imposing UUIDs on every ID.


Sources: [reference 1](https://zod.dev/v4/changelog).

<a id="ts-utility-types"></a>

### Utility Types

Built-in utility types for transforming existing types.

```typescript
type User = {
	id: string;
	name: string;
	email: string;
	role: 'admin' | 'user';
	createdAt: Date;
};

type UserProfileFields = Pick<User, 'name' | 'email'>;

type UserProfileUpdate = Partial<UserProfileFields>;
type RequiredUserProfile = Required<UserProfileUpdate>;
type ImmutableUser = Readonly<User>;

type UserPreview = Pick<User, 'id' | 'name'>;
type CreateUser = Omit<User, 'id' | 'createdAt'>;

// Object construction
type UserMap = Record<string, User>; // object with keys K and values V
type RolePermissions = Record<User['role'], string[]>;

// Union manipulation
type StringOrNumber = string | number | boolean;
type OnlyStrNum = Extract<StringOrNumber, string | number>; // extract types assignable to U
type NotBoolean = Exclude<StringOrNumber, boolean>; // remove types assignable to U
type MaybeUser = User | null | undefined;
type DefiniteUser = NonNullable<MaybeUser>; // remove null and undefined

// Function introspection
function createUser(name: string): User {
	return {
		id: '1',
		name,
		email: '',
		role: 'user',
		createdAt: new Date(),
	};
}
type CreatedUser = ReturnType<typeof createUser>; // get return type of function
type CreateUserParams = Parameters<typeof createUser>; // get parameter types as tuple

// Promise unwrapping
type UserPromise = Promise<User>;
type ResolvedUser = Awaited<UserPromise>; // unwrap Promise type
```

Select the fields an operation is allowed to change before making them optional. `Partial` does not distinguish editable values from identity, audit fields, or privileged settings, and it changes only top-level optionality. A profile-edit contract can intentionally differ from a full administrative update. At an external boundary, establish that contract with its [runtime schema](validation.md#ts-schema-first); utility types do not validate or authorize an update. Preserve the distinction between an omitted field and explicitly clearing its value.

Sources: [TypeScript utility types](https://www.typescriptlang.org/docs/handbook/utility-types.html#partialtype), [Zod object variants](https://zod.dev/api#partial).


<a id="ts-template-literal-types"></a>

### Template Literal Types

Type-safe string patterns.

```typescript
// Type-safe event names
type EventName = `on${Capitalize<'click' | 'focus' | 'blur'>}`;
// "onClick" | "onFocus" | "onBlur"

// Type-safe CSS properties
type CssUnit = 'px' | 'rem' | 'em' | '%';
type CssValue = `${number}${CssUnit}`;
// "10px", "1.5rem", etc.

// Type-safe route params
type RouteParam<T extends string> = T extends `${string}:${infer Param}/${infer Rest}`
	? Param | RouteParam<Rest>
	: T extends `${string}:${infer Param}`
		? Param
		: never;

type UserRouteParams = RouteParam<'/users/:userId/posts/:postId'>;
// "userId" | "postId"

// Illustrative paths for required, acyclic plain-data fields
type PathKeys<T, Prefix extends string = ''> = T extends object
	? {
			[K in keyof T & string]: T[K] extends object ? PathKeys<T[K], `${Prefix}${K}.`> : `${Prefix}${K}`;
		}[keyof T & string]
	: never;

type User = {
	name: string;
	address: {
		city: string;
		zip: string;
	};
};
type UserPaths = PathKeys<User>; // "name" | "address.city" | "address.zip"
```

The path helper illustrates a small acyclic object whose nested fields are required plain data. It is not a general path contract for optional branches, arrays, dates, functions, recursive structures, or arbitrary dictionary keys. Define those semantics before generalizing it, and keep recursive type expansion bounded. For a small known set of public paths, an explicit union is often clearer.


<a id="ts-conditional-types"></a>

### Conditional Types and `infer`

Use a conditional type when it preserves a relationship the standard utility types do not express. Prefer `ReturnType`, `Parameters`, and `Awaited` for their existing jobs rather than maintaining local approximations. A helper consuming arrays should accept readonly arrays when it does not mutate them. Keep type operators named and small enough that their supported inputs and output are clear.

```typescript
type ArrayElement<T> = T extends readonly (infer Element)[]
	? Element
	: never;

type UserElement = ArrayElement<readonly User[]>;

type UserResult = Awaited<ReturnType<typeof fetchUser>>;
type FetchUserParameters = Parameters<typeof fetchUser>;

type ValueOf<T> = T[keyof T];

type SettingValues = ValueOf<{
	region: string;
	retries: number;
}>;
```

`Awaited` models recursive promise unwrapping; a one-level `Promise<infer Value>` helper does not have the same contract. Conditional types over a naked type parameter distribute over unions, so decide whether per-variant transformation is intended. Advanced type syntax is justified by a real caller and a readable contract, not by avoiding a small explicit domain type.

For an individual parameter, index the `Parameters` tuple; avoid maintaining another function-signature matcher. For React props, use [component contracts](react.md#ts-component-contracts) and the framework's existing utility types.

Sources: [TypeScript conditional types](https://www.typescriptlang.org/docs/handbook/2/conditional-types.html), [standard utility types](https://www.typescriptlang.org/docs/handbook/utility-types.html).

