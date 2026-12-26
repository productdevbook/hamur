# Scripts

Tooling of the UI libraries. Every script runs from the repository root with `bun scripts/ui/<name>.ts`; the verification tiers and
what runs where are in `docs/design/04-verification.md`.

The UI source: `apps/ui` is the hamur.dev site, `apps/ui-showcase` the showcase of every component, `packages/ui-core` and `packages/ui-dom` the logic and the DOM layer, `packages/ui-react`, `ui-vue`, `ui-svelte`, `ui-angular`, `ui-solid` and `ui-web` the adapters, `packages/ui` the styled layer (a shadcn registry), `tests/ui` the behavior tests every adapter runs, and `scripts/ui` its tooling (`scripts/ui/README.md`). The UI packages are `@hamur/ui-*`, private for now and released apart from the server packages.

| Script | What it does |
| --- | --- |
| `format.ts` | `bun run ui:format` checks the same UI packages and tests as `bun run ui:lint`. The UI verify workflow runs both. |
| `verify.ts` | The checks of a tier (`change`, `push`, `milestone`). |
| `test-all.ts` | Every test suite, each in its own Vitest process; `test-quarantine.json` lists quarantined tests. |
| `prebuilt/` | The bundle `test-all.ts --prebuilt` runs the neutral suites from in Chromium, and `check.ts`, which proves that a broken source still fails there. |
| `test-scripts.ts` | Runs each `scripts/ui/**/*.test.ts` in its own process. The UI verify workflow runs the suite once per verification. |
| `check-site-size.ts` | Fails when a built site's server bundle is over a ceiling of its `size-budget.json` or holds a package listed as absent. |
| `affected.ts` | Which components a change can affect, per adapter. |
| `canary.ts` | Breaks a component on purpose to prove the suites fail; `--site` breaks the site once per bug class of 2026-11-04 (`lib/site-canary.ts`) to prove the site checks fail. |
| `perf/` | Size, runtime and build timings. |
| `logic-budget.ts` | Adapter logic must not grow past `scripts/ui/reports/` baseline. |
| `gen-parts.ts`, `gen-parts/` | Writes a component's parts for each framework from its primitive. |
| `docs/` | Generates and checks the per-component reference (`scripts/ui/reports/docs`); see `docs/README.md`. |
| `docs/shapes.ts` | Measures the parts of the built site and writes what stands for each while it loads (`apps/ui/app/lib/shapes`); `--check` fails when a part has none or its height is off by more than a pixel. |
| `docs/wait-check.ts` | Checks the built site while a page or a part of one is on its way, and when it did not come. |
| `ssr-html/` | Compare server HTML and check hydration across the adapters, including Web Component upgrades. |
| `vitest.config.mts`, `vitest.shared.mts` | The Vitest projects of every UI package; `bun run ui:test` and `bunx vitest --config scripts/ui/vitest.config.mts` read them. |
| `pack-check.ts` | Packs the packages and bundles one component per framework in a fresh app. |
| `nuxt-exports.ts` | Writes what `@hamur/ui-nuxt` registers from the entry points of `@hamur/ui-vue`; `--check` fails when it is stale. |
| `nuxt-check.ts`, `nuxt/` | Installs the packed `@hamur/ui-nuxt` in the Nuxt starter and in a fixture with every Vue example, and checks the starter's bundle and that every page hydrates with no warning (`nuxt build`, `ssr: false`, `nuxt generate`). |
| `showcase-check.ts`, `showcase-docs-check.ts`, `showcase-popups-check.ts`, `showcase-select.ts`, `showcase-ssr/` | Showcase and docs-site checks. |
| `translated-coverage.ts` | Translated tests that the neutral layer already covers. |
| `sponsors.ts` | Writes `scripts/ui/reports/sponsors.json` for the docs site. |
| `release/` | Package build and release helpers. |
| `lib/` | Shared helpers (browser lock, gates, reuse). |

## Server HTML and hydration

The three showcase jobs in UI verify also run `bun scripts/ui/ssr-html/ci.ts <index> <count>`.
Use `0 3`, `1 3` or `2 3` to repeat one shard, or `0 1` for the whole pull request gate.
Each component stays on one shard so its known divergences are checked against every state.
A render failure, missing output, HTML difference, unexpected hydration log or stale divergence fails the job.
The Web column also checks that the upgraded root received the state's options. When a builder
translates a state into different options, share its conversion with `rootOptions` so the check
uses the same inputs as the server. For example, Treegrid expands a list of row IDs.

Each ID in `stateSpaces` belongs either to `components` (gated) or to `ungated` with a reason in
`ssr-html/ci.ts`. The gate checks the adapters each state space declares. Eleven gated components
have no Web column. To move a component into the gate, run
`bun scripts/ui/ssr-html/ssr-html.ts <component>` across its supported adapters, resolve any
differences and move its ID from `ungated` to `components`. The component command prints the states and diffs.

To measure all components in `ssr-html/ssr-html-states.ts`, select `all_ssr_states` on a manual
UI verify run. This adds 16 shards, including components with unresolved differences. Each
shard uses the same checks and can fail. Repeat the first with `bun scripts/ui/ssr-html/ci.ts 0 16 --all`.

## UI formatting

The formatter checks every new or edited file in its scope. Files that needed formatting when
the check was introduced are listed in `scripts/ui/reports/format-baseline.json`. An entry applies
only while the path and file contents match. Run `bun run ui:format --all` to see the full backlog.

When touching a listed file, format it with
`scripts/ui/node_modules/.bin/oxfmt -c scripts/ui/oxfmt.config.json --write <file>` and remove its
entry from the baseline.

## Agent bridge

`bun scripts/ui/check-agent.ts` checks the manifest against the public entries, primitive exports and documented components. It runs in `test-all` even with a component filter.

Run `bunx vitest run --config scripts/ui/vitest.agent.config.mts` in the browser lane for the native WebMCP smoke tests. The configuration enables WebMCP in Chromium. The tests require a browser that exposes `document.modelContext` and fail if it is absent.

For the unused bridge comparison, run `NODE_OPTIONS=--import=../lib/typescript6.mjs bun --preload ../lib/typescript6.bun.ts agent-size.ts` in `scripts/ui/perf`. Each row shows production bytes, gzip bytes and the two differences after stripping the bridge export. Both differences must be zero.
