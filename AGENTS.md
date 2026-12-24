# Hamur

Full-stack web framework in the spirit of Nuxt, written for Bun: ESM only, zero runtime dependencies, one core for every UI library
(React, Vue, Preact, Svelte, Solid, Angular, Qwik, plain HTML) through adapters. Setup, pull requests and questions: [CONTRIBUTING.md](CONTRIBUTING.md).

## Layout

| Path                                                    | What                                                                                                                                |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `packages/hamur/`                                       | core package `hamur`                                                                                                                |
| `packages/adapter-<library>/`                           | adapters `@hamur/adapter-<library>`                                                                                                 |
| `packages/<module>/`                                    | modules `@hamur/<module>` (`auth`, `blob`, `content`, `db`, `i18n`, `image`, `seo`, ...)                                            |
| `apps/web/`                                             | the docs, a Hamur app on the html adapter: `content/` (the Markdown), `samples/` (every code sample, type-checked)                  |
| `apps/migrate/`                                         | migrate.hamur.dev: `data/` is the one table of where an app can come from and the prompts that move it, for the three sites         |
| `apps/playground/<library>/`                            | hand-run apps, one per UI library                                                                                                   |
| `examples/`                                             | small apps, each built in CI                                                                                                        |
| `tests/fixtures/`, `tests/conformance/`, `tests/utils/` | fixture apps, the conformance suite, the build-and-serve harness                                                                    |
| `plugins/hamur/`                                        | the plugin for Claude Code and Codex: the skills `migrate`, `ask`, `improve` and `report`; `.claude-plugin/` and `.agents/` list it |
| `scripts/`, `bench/`                                    | repository checks, release scripts, benchmarks                                                                                      |

The UI libraries `@hamur/ui-*` live beside the server in `packages/ui-*/` and `packages/ui/` (the styled layer), `apps/ui/` (hamur.dev), `apps/ui-showcase/`, `tests/ui/` and `scripts/ui/`. Their packages are not released with the server packages: `@hamur/ui-*` (but `ui-utils`) go to npm from their own workflow (`.github/workflows/ui-release.yml`, tag `ui-v*`), while `@hamur/ui` (a registry) and `@hamur/ui-utils` (vendored into the others) stay private. They run their own tooling with Vitest: `bun run ui:test`, see `scripts/ui/README.md`. The server checks skip them (`scripts/lib/source.ts`), and the root `devDependencies` also hold the toolchain they share (Vitest, Playwright, jsdom, Testing Library, Tailwind).

## Check

```sh
bun install && bun run check
```

`bun run check` runs the format check, lint, typecheck, `bun test` and the dependency, ESM, API-docs, console, link and name checks.
Unit tests sit next to the code as `*.test.ts`; a file that takes over 60 s in `tests/timings/check.json` is named `*.slow.test.ts`.

Where tests may run, `bun run check:changed` is the local check: it runs what `scripts/select-checks.ts` chooses for your diff against `origin/main` and the unit tests beside the changed files, without the `*.slow.test.ts` files. CI runs everything.

## Rules

- Zero dependencies: `dependencies` stays empty in every published package. UI libraries and their compilers are adapter
  `peerDependencies`. What Bun or the Web platform lacks is written in `packages/hamur/src/shared/`. Repo devDependencies: `typescript`, `@types/bun`, type-only `@types/*` of an adapter's library, UI
  libraries inside `apps/playground/`, `examples/` and `tests/fixtures/`, `graphql` and `@cedar-policy/cedar-wasm` as test oracles only.
- ESM and Web standards: no `require`, `module.exports` or `__dirname`. Bun and Node APIs live only in build, dev, CLI, presets and
  storage drivers.
- The core never imports a UI library; adapters never re-implement routing, payload, head or state.
- A changed public interface changes its docs page and its samples in `apps/web/` in the same pull request.
- Never invent an API, config key or hook. Read the installed types, not memory.
- English only in code, messages and docs. No comments that restate code.
- Name only what a reader can open: code, a docs page, a published standard with its section (`RFC 9110 §12.5.3`), or an issue as `owner/repo#N`. A comment, a test name, a message or a page never names a document that is not in this repository (`bun run check:names`).

## Commits

[Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `test:`, `chore:`). A commit ends with `Refs #N` or `Fixes #N` only for an issue of this repository, and has no such line when there is none:

```
fix: keep the query string when a route rule redirects

Fixes #123
```

Branches are named `<type>/<slug>` (`fix/keep-query`). Every change reaches `main` through a pull request.
