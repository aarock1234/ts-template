# Project organization and dependency wiring

[Back to the TypeScript entrypoint](../SKILL.md). Read the sections matching the current change; follow crosslinks when the change crosses a boundary.

- [Project Structure](#ts-project-structure)
- [Layered Architecture](#ts-layers)
- [Dependency Wiring](#ts-dependency-wiring)
- [Human-readable responsibility boundaries](#ts-readability-boundaries)

<a id="ts-organization"></a>

## Code Organization

<a id="ts-project-structure"></a>

### Project Structure

**API/Server:**

```
src/
├── routes/
├── services/
├── repositories/
├── middleware/
├── lib/
├── config.ts
└── main.ts
```

**Library/Package:**

```
src/
├── core/
├── utils/
├── lib.ts
└── main.ts
```

**CLI Tool:**

```
src/
├── commands/
├── utils/
├── config.ts
└── main.ts
```

**Worker/Job Processor:**

```
src/
├── jobs/
├── processors/
├── queues/
├── lib/
└── main.ts
```

Guidelines:

- Within an application or package implementation, import focused modules directly and avoid convenience `index.ts` barrels. Across a package boundary, use the package's declared public entrypoint or exported subpath. An intentional package facade is a public contract; its filename does not make it an internal convenience barrel.
- No `types.ts` files; co-locate types with the code that uses them
- Zod schemas live where they're used
- Export inline at the declaration site (see [Exports](modules.md#ts-exports))

These layouts are examples for different project shapes, not directories to create automatically. The concrete template uses root `app/`, `lib/`, `prompts/`, and `scripts/` directories with `@/*` pointing at the repository root. Follow the existing framework and dependency boundaries. A domain-specific schema or contract file is appropriate when it has a coherent responsibility; the restriction on `types.ts` is against unrelated type dumps.

<a id="ts-readability-boundaries"></a>

### Human-readable responsibility boundaries

Keep the entrypoint or application runner focused on the readable sequence: obtain configuration, construct dependencies, load input, execute the domain operation, present or persist its result, and release owned resources. Do not bury the whole operation inside an anonymous callback or scatter it among trivial forwarding wrappers.

External I/O belongs in capability-specific adapters. Decoding and schema validation belong at the boundary receiving untrusted data. Domain rules should operate on trusted domain values, while CLI rendering and HTTP response formatting belong in presentation adapters. A failed save must not be confused with a failed computation.

Split a file when responsibilities have different owners, contracts, or reasons to change. Keep a short coherent sequence together when splitting would force a reader to chase temporary state across files. Do not create a class, interface, repository, or tiny module merely because a diagram includes one. Co-locate domain contracts and derive related shapes from one definition instead of maintaining duplicate schema fields.

After formatting, read the actual files from top to bottom. Review the continuity of the workflow, [expanded records](functions.md#ts-object-literals), semantic names, purposeful blank lines, boundary validation, and asynchronous/resource ownership. A formatter pass does not establish these properties.

<a id="ts-layers"></a>

### Layered Architecture

**Repository Layer** (Data access)

```typescript
type UserRepository = {
  findById(id: string): Promise<User | null>;
  save(user: User): Promise<void>;
};

// Propagate driver failures to the owning boundary.
function createUserRepository(db: Database): UserRepository {
  return {
    async findById(id) {
      return db.user.findUnique({
        where: {
          id,
        },
      });
    },
    async save(user) {
      await db.user.upsert({
        where: {
          id: user.id,
        },
        create: user,
        update: user,
      });
    },
  };
}
```

**Service Layer** (Business logic)

```typescript
class UserService {
  constructor(private readonly repo: UserRepository) {}

  async getUser(id: string): Promise<User> {
    const user = await this.repo.findById(id);

    if (!user) {
      throw new NotFoundError(`user ${id}`);
    }

    return user;
  }
}
```

**Controller/Handler Layer** (HTTP/transport)

```typescript
class UserController {
  constructor(
    private readonly service: UserService,
    private readonly logger: Logger,
  ) {}

  async getUser(req: Request, res: Response) {
    try {
      const user = await this.service.getUser(req.params.id);
      res.json(user);
    } catch (error: unknown) {
      if (error instanceof NotFoundError) {
        res.status(404).json({ error: "not found" });
        return;
      }

      this.logger.error({ err: error }, "get user failed");
      res.status(500).json({ error: "internal error" });
    }
  }
}
```

The repository/service/controller split illustrates distinct responsibilities; it is not a requirement to wrap every function in three classes. Add boundaries for real ownership and change reasons. The template's `app/` handlers and focused `lib/` capabilities often provide enough structure. Keep transport decisions out of domain logic and avoid storing unused dependencies on a service merely to fill a constructor pattern.

Sources: [reference 1](https://github.com/pinojs/pino/blob/main/docs/api.md#loggererror-mergingobject-message-interpolationvalues).

<a id="ts-dependency-wiring"></a>

### Dependency Wiring

Keep it explicit in the entrypoint.

```typescript
import { createLogger } from "./lib/logger";
import { createDatabase } from "./lib/database";
import { createUserRepository } from "./modules/users/user.repository";
import { UserService } from "./modules/users/user.service";
import { UserController } from "./modules/users/user.controller";

async function main() {
  const logger = createLogger();
  const db = await createDatabase();

  const userRepo = createUserRepository(db);
  const userService = new UserService(userRepo);
  const userController = new UserController(userService, logger);

  const app = createApp();
  app.get("/users/:id", (req, res) => userController.getUser(req, res));

  app.listen(3000, () => {
    logger.info({ port: 3000 }, "server started");
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

The entrypoint owns application resources as well as construction. The abbreviated wiring example omits server shutdown and pool release; a real entrypoint must close resources it acquired and wait for owned work before completing. On normal failure, perform cleanup and set the exit status. Keep an immediate hard exit only for an explicit shutdown policy that accepts interrupted I/O.

Sources: [reference 1](https://github.com/pinojs/pino/blob/main/docs/api.md#loggererror-mergingobject-message-interpolationvalues), [reference 2](https://nodejs.org/api/process.html#processexitcode).
