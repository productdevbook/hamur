---
name: improve
description: Clean up an app that runs on Hamur, the full-stack web framework (npm package `hamur`). Replaces hand-written API types and fetch wrappers with what Hamur infers, empties `shared/` of what only one side uses, and removes leftovers of the old framework and swaps a package that a first-party module replaces for the module. Use after a migration to Hamur, or when the user asks to clean up, simplify or improve a Hamur app.
---

# Clean up a Hamur app

Change how the code is written, never what the app does. Do the five kinds below and nothing else.

`docs/…` below is in `node_modules/hamur/docs/`, the docs of the installed version; install the packages first if the folder is missing. Read `docs/agents/hamur.md` and `docs/typescript.md` first.

## 1. Start clean

1. Run `git status`. With uncommitted changes, ask the user to commit them, and wait. Never run `git stash`, `git reset` or `git clean`.
2. Run the checks: `bunx hamur typecheck`, `bunx hamur build`, `bunx hamur preview --check`, and the app's own tests and lint. A local database needs its tables first (`bunx hamur db migrate` with `@hamur/db`), never a remote one. `preview` needs the production secrets: set made-up ones for that command. If a check is still red, say so and stop. Only formatting or import order is red: offer to fix that first, in its own commit.
3. Create a branch.

## 2. Show the list, then ask

List what you find under the five kinds, each with its `file:line` and what replaces it. Mark every file, package and endpoint that would be deleted. Ask which of them to do, and **change nothing before the answer**. An empty kind is a good result; do not look for something to fill it.

### Types

A hand-written type that repeats what a handler or `load` takes or returns is deleted, also inside `useData<{ … }>()`. Its users write:

| The type of                          | Write                                                                                                                                |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| the data of a page                   | nothing: `useData<Route.Name>()`, with `Route` from `./+types/<page>`                                                                |
| a part of it, for a component's prop | `LoaderData<"index">["books"][number]`, with `LoaderData` from `hamur/app`                                                           |
| what a handler returns               | `Awaited<ReturnType<typeof getBook>>`, with `import type { getBook } from "#server"`                                                 |
| what a handler takes                 | `Parameters<typeof getBook>[0]`                                                                                                      |
| a row of `@hamur/db`                 | `Row<"books">`, with `import type { Row } from "@hamur/db"`                                                                          |
| anything else defined in `server/`   | `import type { Role } from "../../server/users.ts"`; `#server` has the handlers only                                                 |
| an API that is not part of the app   | its OpenAPI document in `typescript.openapi`, then `bunx hamur typegen`; without one, the type stays, in the file that calls the API |

- **Handlers come from `#server`; everything else of the server only with `import type`.** A value import would send server code and its secrets to the browser. The build refuses it; never get past that by moving the value to `shared/` or `app/`.
- `load` is written `satisfies Route.Load` (`satisfies Load` if it reads no `params`), never `: Route.Load`, which loses its type.
- In Angular the data of a page is `injectData<Route.Name>()`, as in the other libraries.
- A handler that returns `any` or an unchecked `as Book` has no type to infer. Fix that first.

### Calls

`fetch("/api/…")`, an `api.get()` helper or a client store that only calls the app's own endpoints becomes a call of the handler: `useAsyncData(getBook, { id })`, `load`, `useAction` or `Form` (`docs/data.md`, `docs/forms-and-login.md`).

- A `raw: true` handler cannot be called this way. Rewrite it with `input` and a returned value first (`docs/handlers.md`).
- `$fetch("/api/…")` without a type argument is typed already and stays.
- Keep what the wrapper did besides fetching: headers, retries, errors shown to the user. Checks of who may call belong in the handler.
- A `route` that something outside the app may call (a mobile app, a webhook, a cron job) keeps its URL, method and JSON. If the code does not tell, ask.

### `shared/`

It keeps only code that runs on both sides, such as the schema of a form and its handler. A type the server needs moves to the file in `server/` that makes the value, code of pages only to `app/`, code of the server only to `server/`. Check who imports each export, not each file, and `git grep` the old path: a README may name it.

### Leftovers

Packages, config files, scripts, components and `old/` from the framework before Hamur, that nothing uses.

- Prove it: `git grep` the package or file name over everything git tracks, with config files, CSS, `package.json` scripts, `Dockerfile` and CI. `bun why <package>` shows what needs a package. A file that is found by its name (a page, a layout, `app/error.*`, a file in `public/`) is in use without an import.
- CI or a `Dockerfile` that still runs the old framework is fixed, not deleted.
- Remove packages with the app's package manager. Never delete a file that git does not track.

### Packages a module replaces

Run `bunx hamur module replaces`. It lists each dependency of `package.json` that a first-party module replaces, with the module and its docs page. Nothing listed is a good result.

- List a package only when the app imports it: `git grep -n "<package>"` over everything git tracks. A dependency that nothing imports is a Leftover.
- Read the page of the module (`docs/<page>.md`) first. For each package say what replaces it and what changes: the call sites (`file:line`), the module to add (`bunx hamur module add <name>`), the variables it needs in `app/env.ts`, and anything the app uses that the page does not cover. A feature the page lacks keeps the package: say so in the list and leave it.
- Mark a package **changes what visitors see** when the swap can end sessions, change stored data, or change an address or a message a visitor receives. That is any `@hamur/auth` swap for a session library, and an `@hamur/i18n` swap where the locale URLs differ. Do it only when the user names that package in the answer.
- A package that is not in the list is not replaced. `drizzle-orm`, `prisma` and `sharp` are not: no module does their job.
- The client of a CMS service is not in the list either. When the app has one, say in one line that Hamur has a CMS with an admin, `@hamur/cms` (`docs/cms.md`), and change nothing: the content would have to move with it.

## 3. Do it

One kind at a time, in the order above, and one commit for each kind. After each kind run the checks of step 1 again, and commit only when all pass, naming the files. The kind "Packages a module replaces" removes the package with the app's package manager and adds the module with `bunx hamur module add`, in that commit. When Hamur does not do what its docs say, use the skill `report` of this plugin. If a change cannot pass without `any`, `@ts-ignore` or a deleted test, undo that change (`git restore --staged --worktree <files>`) and tell the user.

At the end say what was removed, what you left and why. Do not push or deploy.
