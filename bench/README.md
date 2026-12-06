# Benchmarks

Hamur's own numbers, and what other frameworks do on the same small app, for information. No number here is a target to match or beat, and none is a test.

The tables below are generated: each one is the text between its two markers, written by `bun bench/run.ts <scenario> --readme` from one run of that scenario. Do not edit them by hand; a run replaces them. The machine of a run is the first line under each table, and a table that says "Not run yet." has not been run.

## Method

- **The apps.** The apps are the folders `bench/*-app/`: one small app per framework, each with an index page with a counter, a `/posts` page that renders 20 posts from a server route, and a default layout with navigation. Nothing is copied from another project's announcements; every figure comes from `bench/run.ts`.
- **Versions.** Every framework and library is pinned to an exact version in `bench/package.json`, and each table prints the version that was installed. The packages under them are pinned by the `bun.lock` of `bench/` and of each `bench/*-app/` folder, and those installs are `--frozen-lockfile` (the throwaway apps that `build-scale` and `client-bytes` generate install without a lockfile); a rival's version is changed by regenerating its lockfile and building that app. Hamur itself is the workspace of the commit named in the table, not a published package.
- **Load.** Load comes from `oha` (the image digest `OHA_IMAGE` of `bench/lib.ts`, or the binary named by `BENCH_OHA`) with 50 connections, a 3 second warm-up and 10 second runs, against `127.0.0.1` on the same machine as the server. `oha` and the server share the machine's CPUs.
- **Runs and medians.** Every figure is the median of its runs, and each section lists the runs: 3 per row by default; `react-rounds`, `observability` and `i18n` run 5 rounds, `asynccontext` 7, and `graphql` takes its own cold-start and cache-miss samples, as its section lists. The load average is recorded before every run.
- **Builds.** Builds are cold, and timed as `timedRun` in `bench/lib.ts` times them.
- **Reading a table.** Read the figures as relative: a figure moves with the machine's load, and a difference inside a row's own range is noise.

## Run it

```sh
bun install
bun install --cwd bench
bun bench/run.ts <scenario>
```

`<scenario>` is one of `all`, `frameworks`, `graphql`, `observability`, `react-rounds`, `i18n`, `asynccontext`, `build-scale`, `client-bytes` or `large-app`. Without `--readme` a scenario prints its tables and writes no file. `oha` runs from its Docker image, or from a native binary named by `BENCH_OHA`.

`--readme` writes the tables into this file as each scenario ends. It needs `BENCH_MACHINE`, a one-line public description of the machine (at most 80 characters), and a working tree with no changes to tracked files:

```sh
BENCH_MACHINE="Namespace 16 vCPU / 32 GB, Linux x64" bun bench/run.ts all --readme
```

`all` runs every scenario, the large app in React and then in Vue, and takes hours. The workflow `bench-readme` runs it on one machine and opens a pull request with the file; `large-app` runs the large app alone every Sunday and keeps the file as an artifact.

## Scenarios

**`frameworks`** compares Vue apps, Hamur (bun preset on Bun, node preset on Node) against Nuxt, and React apps, Hamur (both presets) against Next.js, vinext, TanStack Start (Nitro) and Astro (`@astrojs/node`). It measures install size, production build time, cold start, SSR requests per second and p99 latency on `/` and `/posts`, and client JavaScript. Command: `bun bench/run.ts frameworks`.

**`graphql`** compares Hamur's GraphQL with graphql-yoga on one schema and one data set. It measures the size and speed budgets, a cached query, a cache miss, and server size and start. Command: `bun bench/run.ts graphql`.

**`observability`** compares Hamur React with observability off and on, per preset. It measures requests per second and p99 latency on `/`. Command: `bun bench/run.ts observability`.

**`react-rounds`** compares Hamur React (bun and node presets) and Astro, all running at once. It measures requests per second of `/posts` over five rounds and the ratio between them. Command: `bun bench/run.ts react-rounds`.

**`i18n`** compares Hamur with and without `@hamur/i18n`, per preset. It measures requests per second, p99 latency and client bytes. Command: `bun bench/run.ts i18n`.

**`asynccontext`** compares Hamur with the request context on and off. It measures requests per second and p99 latency, and states the verdict on the default. Command: `bun bench/run.ts asynccontext`.

**`build-scale`** compares Hamur with the plain `Bun.build` floor (and Vite when it is installed) on a generated tree of 1,000, 5,000 and 10,000 components. It measures the cold and second build, peak memory, client JavaScript and Hamur's build phases. Command: `bun bench/run.ts build-scale`.

**`client-bytes`** compares the six conformance fixtures, and the scale app against the floor. It measures client bytes by source: libraries, Hamur runtime, adapter, app and glue. Command: `bun bench/run.ts client-bytes`.

**`large-app`** measures Hamur alone, in React and in Vue, on a generated app of 45,000 files. It measures build rows (cold, warm and after edits), dev rows and SSR rows. Command: `bun bench/run.ts large-app` (`--framework react` or `--framework vue` runs one).

<!-- frameworks:start -->

_Not run yet._

<!-- frameworks:end -->

<!-- graphql:start -->

_Not run yet._

<!-- graphql:end -->

<!-- observability:start -->

_Not run yet._

<!-- observability:end -->

<!-- react-rounds:start -->

_Not run yet._

<!-- react-rounds:end -->

<!-- i18n:start -->

_Not run yet._

<!-- i18n:end -->

<!-- asynccontext:start -->

_Not run yet._

<!-- asynccontext:end -->

<!-- build-scale:start -->

_Not run yet._

<!-- build-scale:end -->

<!-- client-bytes:start -->

_Not run yet._

<!-- client-bytes:end -->

<!-- large-app-react:start -->

_Not run yet._

<!-- large-app-react:end -->

<!-- large-app-vue:start -->

_Not run yet._

<!-- large-app-vue:end -->
