# Contributing to Hamur

The docs have the short version of this file, [Contributing](apps/web/content/16.6-contributing.md), and it links back here.

## Setup

Bun 1.5.0 or newer.

```sh
bun install
bun run check
```

`bun run check` runs typecheck, `bun test`, and the dependency, ESM, API-docs, console and module checks. The pull request runs
the same command in CI.

## From a checkout

Try your changes in an app outside the repository.

```sh
git clone https://github.com/productdevbook/hamur.git
cd hamur && bun install && bun run link
cd .. && bun hamur/packages/hamur/bin/hamur.ts init my-app --framework react
cd my-app && bun add hamur@link:hamur @hamur/adapter-react@link:@hamur/adapter-react
```

`bun run link` runs `bun link` in `packages/hamur` first, then in every other package that is not `"private": true`, and prints a `bun link <name>` line for each. A `file:` or `link:` path to a package directory fails with `Workspace dependency "hamur" not found`, because every package lists `hamur` as `workspace:*`; use the `link:<name>` specifiers above.

## Preview packages

A pull request that changes what is published, also one from a fork, publishes its packages to [pkg.pr.new](https://pkg.pr.new), and
so does such a push to `main`, so you can try a change before it is merged or released. A change to the docs, the tests or the
examples alone publishes nothing. Install `hamur` and your adapter in one `bun add`, from the same commit:

```sh
bun add https://pkg.pr.new/productdevbook/hamur/hamur@<sha> https://pkg.pr.new/productdevbook/hamur/@hamur/adapter-react@<sha>
```

`<sha>` is the full SHA of the commit, or `main` for the newest one that `main` published. The comment on the pull request has the line of
each package. Add a module by its URL too: `hamur module add` looks for it on npm, where a preview is not.

## Rules

- **Zero dependencies.** `dependencies` stays empty in every published package. UI libraries and their compilers are adapter
  `peerDependencies`. What Bun or the Web platform lacks is written in `packages/hamur/src/shared/`.
- **ESM and Web standards.** Bun and Node APIs live only in build, dev, CLI, presets and storage drivers.
- **The core never imports a UI library.** Adapters never re-implement routing, payload, head or state.
- **Docs move with the code.** A changed public interface changes its docs page and its samples in `apps/web/` in the same pull request.
- **Errors carry a code.** An error that the app's config, files or command line can cause is a coded class. A plain `Error` stays
  only for a fault in Hamur itself, for the error of a protocol with its own form, and for an error rethrown from the app's code.
  `bun run check:diagnostics` fails a plain throw that is not listed in `scripts/plain-errors/<package>.json`; `bun scripts/check-diagnostics.ts --plain`
  prints the list's counts. A listed throw has one of three reasons: `fault` (a bug in Hamur itself, never the app's doing),
  `protocol` (the error of a protocol with its own form, such as a GraphQL or MCP error), `rethrow` (an error from the app's code
  passed on as it is). No other reason is accepted.
  A package's codes are rows of its own table, `packages/<dir>/src/diagnostics.ts` (exported as `@hamur/<dir>/diagnostics`; the
  first number of its block is in `PACKAGE_BLOCKS` of `packages/hamur/src/shared/diagnostics/blocks.ts`), and a source of the
  package imports the code it writes from `src/diagnostics/HAMUR_<code>.ts` and passes that constant, never the code as a string.
  The module is generated from the code's row, so write the row first, then run `bun scripts/check-diagnostics.ts --write`.
  In `hamur`, a file imports its code from `shared/diagnostics/<block>/HAMUR_<code>.ts`, generated the same way. A file of
  `packages/hamur/src/server/` imports the codes it writes from one module of the block, `shared/diagnostics/texts/<block>`, so the
  server build loads one file in place of one for each code; no other file imports it.
- **Public declarations are reviewed.** `packages/<package>/api-report.d.ts` holds the declarations of every entry point of a
  package's `exports` but its internal ones, as `tsc` emits them for a release, with the types of the package they name.
  `bun run check:api-report` fails when one is out of date: run `bun run api-report` and commit the reports with the change, so
  its diff shows every changed signature. The release compares them with those of the last tag: a removed or changed declaration
  needs a commit marked breaking, and an added optional member or parameter, or a readonly member that a constant gains, does not.
- **An entry that is not stable says so.** `hamur.stability` in a package's `package.json` gives an `exports` key the tier
  `experimental` or `internal`, and the entry's section in the API reference starts with it. A name of a stable entry that only a
  key of `experimental` reaches gets `@experimental experimental.<key>` in its doc comment. `bun run check:stability` checks both.
- **English only** in code, messages and docs.
- **Name only what a reader can open:** code, a docs page, a published standard with its section, or an issue as `owner/repo#N`.

[AGENTS.md](AGENTS.md) has the same rules in full.

A large change, or a new public contract (a config key, a hook, a CLI command, a file convention), starts as an
issue, opened with the "Feature request" form before you write the code.

## Commits and pull requests

Commits use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). Name the
branch `<type>/<slug>`, for example `fix/keep-query`. A commit ends with `Refs #N` or `Fixes #N` only when the change belongs to an
issue of this repository:

```
fix: keep the query string when a route rule redirects

Fixes #123
```

Every change reaches `main` through a pull request. Fill in the template: the issue if there is one, the checks you ran and the docs
page you changed.

## CI for a fork

The `check` workflow runs your pull request after a maintainer approves it, because it comes from a fork. The deploy smoke tests
(Cloudflare, Netlify, Vercel) need secrets and are skipped for forks; they run on `main` every night and before a release.

## Browser checks

Anything that hydrates, navigates or reloads on HMR is checked in a real browser:

```sh
bun run test:browser
```

It needs a local Chrome. Run one file with `bun test --preload ./tests/browser/setup.ts tests/browser/<file>`.

## Questions and security

Ask on [Discord](https://discord.hamur.dev). Use issues for bugs and feature requests. News is on [X](https://x.com/hamurdev).

Report a security problem privately, as [SECURITY.md](SECURITY.md) says. Do not open a public issue for it.

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
