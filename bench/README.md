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

## Frameworks

Hamur is measured against Nuxt with a small Vue app and against Next.js, vinext, TanStack Start and Astro with the same small app in React. Each app has an index page with a counter, a `/posts` page that renders 20 posts from a server route, and a default layout with navigation. Regenerate this section alone with `bun bench/run.ts frameworks --readme`.

Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise. Nothing here is copied from another project's announcements; every figure comes from `bench/run.ts`.

### Results

#### Vue: Hamur and Nuxt

|                                                  | Nuxt 4.6.2 (node) |   Hamur, bun preset, on Bun | Hamur, node preset, on Node |
| ------------------------------------------------ | ----------------: | --------------------------: | --------------------------: |
| Install size, `node_modules` (MB)                |             187.8 | 18.4 (+ 21.5 linked source) | 18.4 (+ 21.5 linked source) |
| Production build, median of 3 (s)                |              3.17 |                        0.54 |                        0.52 |
| Cold start to first 200 on `/`, median of 3 (ms) |               118 |                          75 |                          94 |
| SSR `/`, req/s, median of 3                      |             2,650 |                       3,257 |                       1,788 |
| SSR `/`, p99 latency (ms), median of 3           |              36.3 |                        23.1 |                        46.2 |
| SSR `/posts`, req/s, median of 3                 |             1,690 |                       2,274 |                       1,191 |
| SSR `/posts`, p99 latency (ms), median of 3      |              47.3 |                        30.6 |                        70.2 |
| Client JS for `/`, gzip (KB)                     |    72.0 (6 files) |             150.6 (9 files) |             150.6 (9 files) |
| Client JS for `/`, raw (KB)                      |             188.0 |                       401.9 |                       401.9 |

#### React: Hamur, Next.js, vinext, TanStack Start and Astro

|                                                  | Next.js 16.4.3 (node) | vinext 1.3.0 (node) | TanStack Start 1.168.61 (node) | Astro 7.3.8 (node) |  Hamur, bun preset, on Bun | Hamur, node preset, on Node |
| ------------------------------------------------ | --------------------: | ------------------: | -----------------------------: | -----------------: | -------------------------: | --------------------------: |
| Install size, `node_modules` (MB)                |                 340.9 |               147.9 |                          115.8 |              157.8 | 8.2 (+ 21.4 linked source) |  8.2 (+ 21.4 linked source) |
| Production build, median of 3 (s)                |                  2.10 |                2.15 |                           0.78 |               0.75 |                       0.36 |                        0.37 |
| Cold start to first 200 on `/`, median of 3 (ms) |                   270 |                 264 |                             86 |                110 |                         68 |                          77 |
| SSR `/`, req/s, median of 3                      |                   717 |                 398 |                          3,240 |              3,356 |                      4,356 |                       2,354 |
| SSR `/`, p99 latency (ms), median of 3           |                  93.5 |               191.4 |                           24.2 |               20.9 |                       15.4 |                        36.6 |
| SSR `/posts`, req/s, median of 3                 |                   572 |                 361 |                          2,714 |              3,763 |                      2,777 |                       1,572 |
| SSR `/posts`, p99 latency (ms), median of 3      |                 108.9 |               207.2 |                           28.9 |               18.7 |                       23.3 |                        58.6 |
| Client JS for `/`, gzip (KB)                     |       136.6 (7 files) |     146.9 (7 files) |                109.7 (2 files) |     68.2 (3 files) |            170.8 (7 files) |             170.8 (7 files) |
| Client JS for `/`, raw (KB)                      |                 453.6 |               475.2 |                          338.5 |              215.6 |                      491.2 |                       491.2 |

### What ran

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 0.16 0.04 0.02; at end: 1.67 1.31 0.78. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, Hamur at commit 55a1cc6 (workspace, not published).
- Versions: Nuxt 4.6.2, Vue 3.5.44, Next.js 16.4.3, vinext 1.3.0, TanStack Start 1.168.61 (with @tanstack/react-router 1.170.42, Nitro 3.0.260903-beta and Vite 8.3.5), Astro 7.3.8 (with @astrojs/node 11.1.7 and @astrojs/react 7.0.1), Vite 8.3.5 (vinext), React 19.3.1. Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`. Exact versions of every opponent package are pinned in `bench/package.json`.
- Every app is installed with `bun install` into a fresh copy under `bench/.work/` (the copy gets a `package.json` built from `bench/package.json`). Nuxt depends on `nuxt` and `vue`; Next.js on `next`, `react` and `react-dom`; vinext on `vinext`, `vite`, `@vitejs/plugin-react`, `@vitejs/plugin-rsc`, `react-server-dom-webpack`, `react` and `react-dom` (the packages vinext's README lists for the App Router; `next` is not installed); TanStack Start on `@tanstack/react-start`, `@tanstack/react-router`, `nitro`, `vite`, `@vitejs/plugin-react`, `react` and `react-dom` (the packages its Vite setup and its deployment guide list for a Node server); Astro on `astro`, `@astrojs/node`, `@astrojs/react`, `react` and `react-dom`. The Hamur Vue app depends on `vue`, the Hamur React app on `react` and `react-dom`; both get `hamur` and the adapters symlinked from the workspace with `linkPackages` (`tests/utils/app.ts`), so their source size is listed next to the install size instead of inside it.
- The Hamur React copy is installed with `react` and `react-dom` so the install size counts them, and then those two folders are replaced by the workspace's copies, so the adapter and the app share one React instance at run time.
- Install size is `du -sk node_modules` straight after the install (symlinks not followed).
- Build: Nuxt `node node_modules/nuxt/bin/nuxt.mjs build` (node preset, telemetry off); Next.js `node node_modules/next/dist/bin/next build` (Turbopack, the default of this version; telemetry off); vinext `node node_modules/vite/bin/vite.js build` (what `vinext build` aliases); TanStack Start the same `vite build` with `tanstackStart()`, `nitro()` and `viteReact()` in `vite.config.mjs`, which writes `.output/`; Astro `node node_modules/astro/bin/astro.mjs build` (telemetry off through `ASTRO_TELEMETRY_DISABLED`), which writes `dist/`; Hamur `bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`. Each build starts from a clean tree (no `.nuxt`, `.next`, `dist`, `.hamur`, `.output`). Median of 3.
- Cold start: wall time from spawning the production server until the first `GET /` returns 200 (polled every 2 ms, full body read). Median of 3 fresh processes. Nuxt runs `node .output/server/index.mjs`, Hamur's bun preset `bun .output-bun/server/index.mjs` and its node preset `node .output-node/server/index.mjs`, Next.js `node node_modules/next/dist/bin/next start -p <port> -H 127.0.0.1`, vinext `node node_modules/vinext/dist/cli.js start --port <port> --hostname 127.0.0.1`, TanStack Start `node .output/server/index.mjs` (the Nitro server its deployment guide gives for Node), Astro `node dist/server/entry.mjs` (the standalone server of `@astrojs/node`, host and port from `HOST` and `PORT`).
- Next.js and vinext pages carry `export const dynamic = "force-dynamic"`: without it Next.js prerenders both pages at build time and the benchmark would measure static files, not SSR. `/posts` calls the `GET` handler of the app's own `app/api/posts/route.js` in process, the way `useFetch` in Nuxt and `fetch` in a Hamur loader reach their server route without leaving the process. Next.js and vinext are server components; only the counter and the layout header are client components.
- TanStack Start renders every request on the server (its default `ssr: true`; nothing is prerendered and no route sets `ssr: false`); the harness checks that `/posts` answers with `Post 20` in the HTML. `/posts` has a route loader that calls a `createServerFn` whose handler calls the `GET` handler in `src/posts.js`; the same handler also backs the server route `/api/posts` (`createFileRoute` with `server.handlers`). TanStack Start's own build has no production server: its deployment guide uses Nitro for Node, so the app runs on the Nitro node server (`nitro` with the `nitro/vite` plugin), the server Nuxt also builds on. All components are client-hydrated React (no server components), so its client JS includes React, TanStack Router and the Start client; the `/posts` data is also serialised into the HTML for hydration. `nitro` is pinned to its newest `latest` release, a beta older than two weeks; the guide names a nightly build.
- Astro runs with `output: "server"` and `@astrojs/node` in `standalone` mode, so every request is rendered on the server (nothing is prerendered); the harness checks that `/posts` answers with `<h2>Post 20</h2>` in the HTML. `src/pages/posts.astro` calls the `GET` handler of the app's own endpoint `src/pages/api/posts.js` in process. The layout and the navigation are plain `.astro` markup and send no JavaScript. Client JS counts the island's `component-url` and `renderer-url` from the `<astro-island>` tag and the modules they import statically; Astro's own island bootstrap is an inline `<script>`, which the rule leaves out (about 2 KB gzipped). **Astro hydrates islands only**: the counter on `/` is the one React island (`client:load`), so its client JS is React plus that counter and is not comparable one to one with the full-hydration frameworks above, which also ship their router and hydrate the layout header; the other React apps additionally hydrate a layout counter that the Astro app does not have.
- Throughput: `docker run --rm --network host ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f -z 10s -c 50 --no-tui` against `127.0.0.1`, after a 3 s warm-up on the same route and the same process. Three runs per route and server; the table shows the median req/s and the median p99. The last table lists how many responses were 200. oha sends no `Accept-Encoding`, so no server compresses. oha runs on the same host as the server, so both compete for CPU.
- Client JS: the `src` of every `<script>` (except `nomodule` ones, which modern browsers skip) and the `href` of every `<link rel="modulepreload">` and `<link rel="preload" as="script">` in the HTML served for `/`, each fetched once and gzipped at level 6. Inline scripts, JSON and flight payload scripts and `prefetch` links are not counted.

### Every throughput run

| Server                                  | Route    | Run | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| --------------------------------------- | -------- | --: | ------------------------ | ----: | -------: | --------------: |
| Nuxt, node (default preset)             | `/`      |   1 | 0.94 0.27 0.10           | 2,343 |     40.7 | 23,382 / 23,382 |
| Nuxt, node (default preset)             | `/`      |   2 | 1.16 0.35 0.13           | 2,650 |     36.3 | 26,454 / 26,454 |
| Nuxt, node (default preset)             | `/`      |   3 | 1.14 0.37 0.14           | 2,657 |     34.4 | 26,532 / 26,532 |
| Nuxt, node (default preset)             | `/posts` |   1 | 1.12 0.40 0.15           | 2,005 |     38.8 | 20,006 / 20,006 |
| Nuxt, node (default preset)             | `/posts` |   2 | 1.39 0.48 0.18           | 1,690 |     49.6 | 16,856 / 16,856 |
| Nuxt, node (default preset)             | `/posts` |   3 | 1.33 0.50 0.19           | 1,545 |     47.3 | 15,400 / 15,400 |
| Hamur, bun preset on Bun                | `/`      |   1 | 1.41 0.56 0.21           | 3,314 |     23.1 | 33,099 / 33,099 |
| Hamur, bun preset on Bun                | `/`      |   2 | 1.43 0.59 0.23           | 3,256 |     21.6 | 32,519 / 32,519 |
| Hamur, bun preset on Bun                | `/`      |   3 | 1.44 0.62 0.24           | 3,257 |     28.3 | 32,527 / 32,527 |
| Hamur, bun preset on Bun                | `/posts` |   1 | 1.34 0.64 0.25           | 2,274 |     30.6 | 22,698 / 22,698 |
| Hamur, bun preset on Bun                | `/posts` |   2 | 1.29 0.65 0.26           | 2,230 |     38.1 | 22,251 / 22,251 |
| Hamur, bun preset on Bun                | `/posts` |   3 | 1.24 0.66 0.27           | 2,286 |     30.2 | 22,811 / 22,811 |
| Hamur, node preset on Node              | `/`      |   1 | 1.77 0.81 0.33           | 1,666 |     46.2 | 16,617 / 16,617 |
| Hamur, node preset on Node              | `/`      |   2 | 1.66 0.82 0.33           | 1,793 |     45.3 | 17,884 / 17,884 |
| Hamur, node preset on Node              | `/`      |   3 | 1.55 0.83 0.34           | 1,788 |     49.4 | 17,830 / 17,830 |
| Hamur, node preset on Node              | `/posts` |   1 | 1.43 0.83 0.35           | 1,180 |     72.7 | 11,748 / 11,748 |
| Hamur, node preset on Node              | `/posts` |   2 | 1.37 0.84 0.36           | 1,191 |     69.8 | 11,861 / 11,861 |
| Hamur, node preset on Node              | `/posts` |   3 | 1.31 0.85 0.37           | 1,215 |     70.2 | 12,105 / 12,105 |
| Next.js, next start on Node             | `/`      |   1 | 1.24 0.86 0.38           |   615 |    111.7 |   6,104 / 6,104 |
| Next.js, next start on Node             | `/`      |   2 | 1.65 0.96 0.42           |   717 |     93.5 |   7,118 / 7,118 |
| Next.js, next start on Node             | `/`      |   3 | 1.62 0.98 0.43           |   742 |     85.9 |   7,373 / 7,373 |
| Next.js, next start on Node             | `/posts` |   1 | 1.64 1.01 0.45           |   527 |    119.2 |   5,220 / 5,220 |
| Next.js, next start on Node             | `/posts` |   2 | 1.62 1.03 0.46           |   572 |    108.9 |   5,667 / 5,667 |
| Next.js, next start on Node             | `/posts` |   3 | 1.53 1.03 0.47           |   601 |    101.5 |   5,958 / 5,958 |
| vinext, vinext start on Node            | `/`      |   1 | 1.56 1.06 0.49           |   356 |    186.2 |   3,515 / 3,515 |
| vinext, vinext start on Node            | `/`      |   2 | 1.47 1.06 0.49           |   398 |    191.4 |   3,928 / 3,928 |
| vinext, vinext start on Node            | `/`      |   3 | 1.40 1.05 0.50           |   403 |    197.9 |   3,978 / 3,978 |
| vinext, vinext start on Node            | `/posts` |   1 | 1.39 1.07 0.51           |   341 |    207.2 |   3,356 / 3,356 |
| vinext, vinext start on Node            | `/posts` |   2 | 1.33 1.07 0.52           |   384 |    211.0 |   3,788 / 3,788 |
| vinext, vinext start on Node            | `/posts` |   3 | 1.28 1.06 0.53           |   361 |    197.3 |   3,557 / 3,557 |
| TanStack Start, Nitro server on Node    | `/`      |   1 | 1.56 1.14 0.56           | 3,089 |     25.1 | 30,848 / 30,848 |
| TanStack Start, Nitro server on Node    | `/`      |   2 | 1.48 1.14 0.57           | 3,240 |     24.2 | 32,354 / 32,354 |
| TanStack Start, Nitro server on Node    | `/`      |   3 | 1.40 1.13 0.57           | 3,435 |     22.1 | 34,303 / 34,303 |
| TanStack Start, Nitro server on Node    | `/posts` |   1 | 1.34 1.13 0.58           | 2,714 |     29.0 | 27,091 / 27,091 |
| TanStack Start, Nitro server on Node    | `/posts` |   2 | 1.29 1.12 0.58           | 2,712 |     28.9 | 27,080 / 27,080 |
| TanStack Start, Nitro server on Node    | `/posts` |   3 | 1.25 1.12 0.59           | 2,763 |     28.1 | 27,591 / 27,591 |
| Astro, @astrojs/node standalone on Node | `/`      |   1 | 1.11 1.09 0.59           | 3,335 |     20.3 | 33,311 / 33,311 |
| Astro, @astrojs/node standalone on Node | `/`      |   2 | 1.09 1.09 0.59           | 3,356 |     20.9 | 33,518 / 33,518 |
| Astro, @astrojs/node standalone on Node | `/`      |   3 | 1.24 1.12 0.61           | 3,363 |     21.5 | 33,581 / 33,581 |
| Astro, @astrojs/node standalone on Node | `/posts` |   1 | 1.19 1.12 0.61           | 3,734 |     19.0 | 37,294 / 37,294 |
| Astro, @astrojs/node standalone on Node | `/posts` |   2 | 1.16 1.11 0.62           | 3,788 |     17.4 | 37,830 / 37,830 |
| Astro, @astrojs/node standalone on Node | `/posts` |   3 | 1.22 1.13 0.63           | 3,763 |     18.7 | 37,585 / 37,585 |
| Hamur React, bun preset on Bun          | `/`      |   1 | 1.25 1.14 0.64           | 4,250 |     15.5 | 42,464 / 42,464 |
| Hamur React, bun preset on Bun          | `/`      |   2 | 1.21 1.13 0.65           | 4,356 |     15.4 | 43,520 / 43,520 |
| Hamur React, bun preset on Bun          | `/`      |   3 | 1.18 1.13 0.65           | 4,385 |     14.4 | 43,799 / 43,799 |
| Hamur React, bun preset on Bun          | `/posts` |   1 | 1.28 1.15 0.67           | 2,777 |     23.3 | 27,723 / 27,723 |
| Hamur React, bun preset on Bun          | `/posts` |   2 | 1.23 1.15 0.67           | 2,783 |     25.0 | 27,784 / 27,784 |
| Hamur React, bun preset on Bun          | `/posts` |   3 | 1.20 1.14 0.67           | 2,767 |     23.2 | 27,630 / 27,630 |
| Hamur React, node preset on Node        | `/`      |   1 | 1.15 1.13 0.68           | 2,254 |     37.7 | 22,492 / 22,492 |
| Hamur React, node preset on Node        | `/`      |   2 | 1.75 1.26 0.73           | 2,354 |     36.5 | 23,495 / 23,495 |
| Hamur React, node preset on Node        | `/`      |   3 | 1.63 1.25 0.73           | 2,362 |     36.6 | 23,572 / 23,572 |
| Hamur React, node preset on Node        | `/posts` |   1 | 1.54 1.24 0.73           | 1,563 |     58.6 | 15,581 / 15,581 |
| Hamur React, node preset on Node        | `/posts` |   2 | 1.75 1.30 0.76           | 1,579 |     58.9 | 15,738 / 15,738 |
| Hamur React, node preset on Node        | `/posts` |   3 | 1.71 1.31 0.77           | 1,572 |     57.8 | 15,677 / 15,677 |

<!-- frameworks:end -->

<!-- graphql:start -->

## GraphQL

Hamur's built-in GraphQL against its size and speed budget, and against graphql-yoga 6.0.1 on `graphql` 17.0.2. `bench/hamur-graphql-app` and `bench/graphql-yoga-app` hold the same schema (`User`, `Post`, `Query.posts`, `Query.post`), the same in-memory resolvers (20 posts, 5 authors) and the same query, `query Posts { posts(first: 20) { id title author { name } } }`. `/api/posts` in the Hamur app is a server route that returns the exact JSON of that query's response; the harness checks that all three bodies are byte-for-byte equal before it measures. Regenerate this section alone with `bun bench/run.ts graphql --readme`.

### Against the budget

| What                                                                                |   Budget |                              Measured | Result     |
| ----------------------------------------------------------------------------------- | -------: | ------------------------------------: | ---------- |
| Server gzip, `documents: "any"`, introspection off                                  |  ≤ 28 KB |                               27.2 KB | within     |
| Server gzip, `documents: "trusted"`, introspection off                              |  ≤ 13 KB |                               13.2 KB | **missed** |
| Introspection on, added to `any`                                                    |   ≤ 4 KB |                                2.6 KB | within     |
| Introspection on, added to `trusted`                                                |   ≤ 4 KB |                                2.7 KB | within     |
| Cached query, req/s against `/api/posts`                                            |   ≥ 85 % | 241.5 % (rounds: 244.5, 240.2, 241.5) | within     |
| Cache miss of the 3 KB document (parse, validate, limits), median of 1000 on Bun    | ≤ 0.3 ms |                              0.087 ms | within     |
| First GraphQL request after start, over the cold start without GraphQL, median of 7 |  ≤ 15 ms |                               -4.6 ms | within     |

### Cached query: Hamur and graphql-yoga

|                                                             | Hamur `/api/posts` | Hamur GraphQL | graphql-yoga GraphQL |
| ----------------------------------------------------------- | -----------------: | ------------: | -------------------: |
| req/s, median of 3                                          |              5,876 |        14,144 |                8,604 |
| p99 latency (ms), median of 3                               |               11.6 |           6.7 |                 11.3 |
| req/s as % of `/api/posts` (median of the per-round ratios) |                100 |         241.5 |                146.3 |

### Server size and start

|                                                                                         | `.output/server` gzip, without source maps (KB) | Raw (KB) | Files | Over the app without GraphQL, gzip (KB) | Same, source maps counted (KB) |
| --------------------------------------------------------------------------------------- | ----------------------------------------------: | -------: | ----: | --------------------------------------: | -----------------------------: |
| Without GraphQL (`server.graphql: false`, `server/graphql/` and `app/graphql/` removed) |                                           229.9 |    743.2 |     6 |                                       - |                              - |
| `documents: "any"`, introspection off                                                   |                                           257.1 |    853.9 |     8 |                                    27.2 |                           95.4 |
| `documents: "any"`, introspection on                                                    |                                           259.6 |    863.3 |     8 |                                    29.8 |                          103.0 |
| `documents: "trusted"`, introspection off                                               |                                           243.0 |    791.2 |     8 |                                    13.2 |                           57.1 |
| `documents: "trusted"`, introspection on                                                |                                           245.7 |    800.6 |     8 |                                    15.9 |                           64.7 |

|                                                                       | Median of 7 (ms) | Runs (ms)                         |
| --------------------------------------------------------------------- | ---------------: | --------------------------------- |
| Cold start without GraphQL, spawn to first 200 on `/`                 |               62 | 53, 63, 62, 61, 64, 62, 64        |
| Cold start with GraphQL, spawn to first 200 from the GraphQL endpoint |               57 | 45, 58, 57, 57, 62, 60, 57        |
| First GraphQL request alone, after `/` already answered               |              6.7 | 6.0, 7.7, 6.6, 6.8, 6.7, 6.7, 6.8 |

### How the GraphQL numbers were taken

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.67 1.31 0.78; at end: 1.54 1.37 0.86. Run on 2026-12-07. Bun 1.4.5, graphql-yoga 6.0.1, graphql 17.0.2, Hamur at commit 55a1cc6 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Size: each variant is a copy of `bench/hamur-graphql-app` built with `bun packages/hamur/bin/hamur.ts build . --preset bun`; the number is the sum of every file under `.output/server` except the `.map` source maps (they are not code that runs), each gzipped alone at level 6 (the rule the client JS numbers use), minus the same sum for the app built with `server.graphql: false` and `server/graphql/` and `app/graphql/` removed. The last column of the size table counts the source maps as well, for the reading of the rule that includes them. A KB is 1024 bytes. `server/api/posts.get.ts` and `server/utils/data.ts` stay in all builds.
- Throughput: the Hamur app (bun preset, `documents: "any"`, introspection off) and graphql-yoga (`bun server.ts`, `createYoga` with `graphiql: false` and `logging: false`, endpoint `/api/graphql`) run on Bun at the same time; both are warmed for 3 s. Then, 3 rounds, each round runs `/api/posts`, the Hamur GraphQL POST and the yoga GraphQL POST one after another with the settings of the tables above (`-z 10s -c 50`; the POST adds `-m POST -T application/json -d '{"query":"query Posts {\n  posts(first: 20) {\n    id\n    title\n    author {\n      name\n    }\n  }\n}"}'`), so the three members of a round share one load window. The ratio is taken inside each round and the table shows the median of the 3 ratios. The query is sent as a `query` string, so after the first request it is served from the document cache.
- Cache miss: in one Bun process, `parse` (with `limits.tokens`), `validate` (suggestions off, introspection off), `checkStaticLimits` (depth, aliases) and `checkCost` of the default limits, on the schema loaded with `loadSchema` from the compact schema `buildSchema` returns, for `bench/graphql-miss.graphql` (3,002 bytes, 29 aliases, 2 fragments). 200 runs warm up, then 1000 are timed one by one with `performance.now()`; the median is shown, the 95th percentile was 0.144 ms and the slowest 1.064 ms.
- First request: the cold start with GraphQL is the wall time from spawning `bun .output/server/index.mjs` until the first `POST /api/graphql` answers 200 with the posts (polled every 2 ms); the one without GraphQL is the time until the first `GET /` answers 200, as in the cold start rows above. The difference of the two medians is the budget figure. The last row is the latency of the first GraphQL POST on a server that already answered `GET /`.
- Every figure here moves with machine load, the cache-miss time and the req/s ratio most. Read a result within 10 % of its budget as undecided until it is repeated on a quiet machine; a result far past a budget is a miss at any load.
- graphql-yoga runs on Bun through `Bun.serve({ fetch: yoga })`, as its documentation recommends for Bun. It keeps its defaults (parser and validation caches, introspection allowed); only the GraphiQL page and its logger are off.

### Every GraphQL throughput run

| Server           | Round | Load before (1/5/15 min) |  req/s | p99 (ms) |       200 / total |
| ---------------- | ----: | ------------------------ | -----: | -------: | ----------------: |
| hamur /api/posts |     1 | 1.56 1.31 0.79           |  5,742 |     12.4 |   57,389 / 57,389 |
| hamur graphql    |     1 | 1.56 1.32 0.80           | 14,039 |      6.8 | 140,366 / 140,366 |
| yoga graphql     |     1 | 1.55 1.32 0.80           |  8,637 |     11.3 |   86,326 / 86,326 |
| hamur /api/posts |     2 | 1.46 1.31 0.81           |  5,887 |     11.6 |   58,837 / 58,837 |
| hamur graphql    |     2 | 1.51 1.33 0.82           | 14,144 |      6.7 | 141,418 / 141,418 |
| yoga graphql     |     2 | 1.59 1.35 0.84           |  8,604 |     11.4 |   85,996 / 85,996 |
| hamur /api/posts |     3 | 1.58 1.36 0.84           |  5,876 |     11.5 |   58,721 / 58,721 |
| hamur graphql    |     3 | 1.65 1.38 0.86           | 14,186 |      6.7 | 141,832 / 141,832 |
| yoga graphql     |     3 | 1.55 1.37 0.86           |  8,593 |     11.3 |   85,899 / 85,899 |

<!-- graphql:end -->

<!-- observability:start -->

## Observability overhead

What the observability features cost on the React app of the tables above (`bench/hamur-react-app`), `GET /` rendered on the server. The defaults row is the build with no `server` key: the logger is on and the rest is off. It is a second build of the same app next to the reference row, which is the same app again, so the gap between those two rows is the run-to-run noise of this run. Regenerate this section alone with `bun bench/run.ts observability --readme`.

### Hamur, bun preset, on Bun

|                                                                   | SSR `/`, req/s, median of 5 | Lowest to highest req/s | SSR `/`, p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------------------- | --------------------------: | ----------------------: | --------------------------------: | ---------------------------------: |
| Reference: the SSR `/` build of the React table                   |                       3,906 |          3,765 to 4,361 |                              17.7 |                                  - |
| Defaults, a second build of the same app                          |                       3,856 |          3,704 to 4,246 |                              18.1 |                             -1.3 % |
| `server.requestLog: true`                                         |                       3,677 |          3,433 to 4,018 |                              18.8 |                             -5.9 % |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter |                       3,609 |          3,352 to 3,900 |                              18.2 |                             -7.6 % |

### Hamur, node preset, on Node

|                                                                   | SSR `/`, req/s, median of 5 | Lowest to highest req/s | SSR `/`, p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------------------- | --------------------------: | ----------------------: | --------------------------------: | ---------------------------------: |
| Reference: the SSR `/` build of the React table                   |                       2,157 |          1,887 to 2,256 |                              40.0 |                                  - |
| Defaults, a second build of the same app                          |                       2,141 |          1,996 to 2,230 |                              39.7 |                             -0.7 % |
| `server.requestLog: true`                                         |                       2,078 |          1,802 to 2,159 |                              43.0 |                             -3.7 % |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter |                       1,934 |          1,790 to 2,040 |                              42.5 |                            -10.3 % |

- Acceptance: the median of the defaults row sits inside the lowest to highest range of the reference row of the same run. bun preset, on Bun: defaults 3,856 req/s, reference range 3,765 to 4,361 req/s, inside; node preset, on Node: defaults 2,141 req/s, reference range 1,887 to 2,256 req/s, inside.
- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.54 1.37 0.86; at end: 1.22 1.31 1.03. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, Hamur at commit 55a1cc6 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Variants: four builds of `bench/hamur-react-app` per preset (`bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`), each with its own `hamur.config.ts`: `export default { framework: "react" }` for the reference and the defaults, with `server: { requestLog: true }` for the request log, and with `server: { tracing: { sample: 1, otlp: false } }` plus a server plugin that calls `server.addSpanExporter({ export: async () => {} })` for tracing. With `sample: 1` every request makes a request span and its child spans, and each ended span goes to the exporter's queue. The request log writes one line per request to the server's standard output, which the harness sends to `/dev/null`.
- Throughput: all 8 servers run at the same time. Each is warmed for 3 s on `/`, then 5 rounds run one after another (every server once per round, in a fixed order), `-z 10s -c 50` with the oha image above. Every round visits every variant, so a load spike of the host lands on all of them; the table shows the median of the 5 rounds and the lowest and highest values.
- Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise.

### Every observability run

| Server                                                                  | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----------------------------------------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Reference: the SSR `/` build of the React table, bun                    |     1 | 1.61 1.40 0.89           | 4,361 |     14.8 | 43,565 / 43,565 |
| Reference: the SSR `/` build of the React table, node                   |     1 | 1.52 1.39 0.89           | 2,198 |     37.2 | 21,930 / 21,930 |
| Defaults, a second build of the same app, bun                           |     1 | 1.51 1.39 0.90           | 4,246 |     15.8 | 42,421 / 42,421 |
| Defaults, a second build of the same app, node                          |     1 | 1.59 1.41 0.91           | 2,193 |     37.5 | 21,883 / 21,883 |
| `server.requestLog: true`, bun                                          |     1 | 1.50 1.40 0.92           | 4,018 |     16.9 | 40,129 / 40,129 |
| `server.requestLog: true`, node                                         |     1 | 1.43 1.38 0.92           | 2,078 |     40.6 | 20,730 / 20,730 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     1 | 1.36 1.37 0.92           | 3,900 |     17.3 | 38,961 / 38,961 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     1 | 1.38 1.38 0.92           | 1,894 |     41.4 | 18,890 / 18,890 |
| Reference: the SSR `/` build of the React table, bun                    |     2 | 1.32 1.36 0.92           | 3,850 |     18.2 | 38,463 / 38,463 |
| Reference: the SSR `/` build of the React table, node                   |     2 | 1.27 1.35 0.93           | 1,887 |     45.5 | 18,824 / 18,824 |
| Defaults, a second build of the same app, bun                           |     2 | 1.31 1.36 0.93           | 3,755 |     19.3 | 37,512 / 37,512 |
| Defaults, a second build of the same app, node                          |     2 | 1.41 1.38 0.94           | 1,996 |     43.7 | 19,914 / 19,914 |
| `server.requestLog: true`, bun                                          |     2 | 1.34 1.36 0.94           | 3,433 |     19.9 | 34,289 / 34,289 |
| `server.requestLog: true`, node                                         |     2 | 1.37 1.37 0.95           | 1,802 |     48.4 | 17,975 / 17,975 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     2 | 1.31 1.36 0.95           | 3,352 |     21.4 | 33,486 / 33,486 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     2 | 1.26 1.34 0.95           | 1,790 |     50.2 | 17,852 / 17,852 |
| Reference: the SSR `/` build of the React table, bun                    |     3 | 1.22 1.33 0.95           | 3,765 |     20.0 | 37,604 / 37,604 |
| Reference: the SSR `/` build of the React table, node                   |     3 | 1.19 1.32 0.95           | 2,082 |     42.8 | 20,777 / 20,777 |
| Defaults, a second build of the same app, bun                           |     3 | 1.16 1.31 0.96           | 3,856 |     18.1 | 38,523 / 38,523 |
| Defaults, a second build of the same app, node                          |     3 | 1.14 1.30 0.96           | 2,141 |     39.7 | 21,364 / 21,364 |
| `server.requestLog: true`, bun                                          |     3 | 1.12 1.29 0.96           | 3,677 |     18.5 | 36,729 / 36,729 |
| `server.requestLog: true`, node                                         |     3 | 1.10 1.28 0.96           | 2,010 |     43.1 | 20,051 / 20,051 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     3 | 1.24 1.30 0.97           | 3,609 |     18.2 | 36,049 / 36,049 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     3 | 1.28 1.31 0.98           | 1,934 |     43.7 | 19,291 / 19,291 |
| Reference: the SSR `/` build of the React table, bun                    |     4 | 1.24 1.30 0.98           | 3,906 |     17.6 | 39,019 / 39,019 |
| Reference: the SSR `/` build of the React table, node                   |     4 | 1.20 1.29 0.98           | 2,256 |     37.2 | 22,521 / 22,521 |
| Defaults, a second build of the same app, bun                           |     4 | 1.32 1.31 0.99           | 4,057 |     16.6 | 40,529 / 40,529 |
| Defaults, a second build of the same app, node                          |     4 | 1.27 1.30 0.99           | 2,230 |     37.4 | 22,253 / 22,253 |
| `server.requestLog: true`, bun                                          |     4 | 1.60 1.37 1.02           | 3,814 |     18.8 | 38,092 / 38,092 |
| `server.requestLog: true`, node                                         |     4 | 1.60 1.39 1.03           | 2,096 |     41.0 | 20,911 / 20,911 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     4 | 1.51 1.37 1.03           | 3,582 |     20.3 | 35,775 / 35,775 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     4 | 1.43 1.36 1.03           | 2,006 |     42.5 | 20,016 / 20,016 |
| Reference: the SSR `/` build of the React table, bun                    |     5 | 1.37 1.35 1.03           | 4,031 |     17.7 | 40,271 / 40,271 |
| Reference: the SSR `/` build of the React table, node                   |     5 | 1.39 1.36 1.03           | 2,157 |     40.0 | 21,521 / 21,521 |
| Defaults, a second build of the same app, bun                           |     5 | 1.33 1.34 1.03           | 3,704 |     19.9 | 37,001 / 37,001 |
| Defaults, a second build of the same app, node                          |     5 | 1.28 1.33 1.03           | 2,054 |     42.0 | 20,496 / 20,496 |
| `server.requestLog: true`, bun                                          |     5 | 1.24 1.32 1.03           | 3,496 |     20.5 | 34,919 / 34,919 |
| `server.requestLog: true`, node                                         |     5 | 1.36 1.34 1.04           | 2,159 |     43.0 | 21,545 / 21,545 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     5 | 1.30 1.33 1.04           | 3,880 |     17.6 | 38,757 / 38,757 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     5 | 1.25 1.32 1.04           | 2,040 |     39.6 | 20,357 / 20,357 |

<!-- observability:end -->

<!-- react-rounds:start -->

## React rounds

| Server                                  | SSR `/posts`, req/s, median of 5 | Lowest req/s | Highest req/s | p99 latency (ms), median |
| --------------------------------------- | -------------------------------: | -----------: | ------------: | -----------------------: |
| Astro, @astrojs/node standalone on Node |                            3,629 |        3,350 |         3,781 |                     19.6 |
| Hamur React, bun preset on Bun          |                            2,646 |        2,388 |         2,724 |                     25.2 |
| Hamur React, node preset on Node        |                            1,454 |        1,376 |         1,493 |                     62.8 |

|  Round | Astro req/s | Hamur bun req/s | Hamur node req/s | Hamur bun / Astro |
| -----: | ----------: | --------------: | ---------------: | ----------------: |
|      1 |       3,350 |           2,388 |            1,376 |             0.713 |
|      2 |       3,612 |           2,586 |            1,454 |             0.716 |
|      3 |       3,781 |           2,724 |            1,493 |             0.720 |
|      4 |       3,629 |           2,646 |            1,392 |             0.729 |
|      5 |       3,700 |           2,683 |            1,454 |             0.725 |
| Median |             |                 |                  |             0.720 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.22 1.31 1.03; at end: 1.43 1.34 1.09. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, Astro 7.3.8, Hamur at commit 55a1cc6 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Servers: the Astro app (`bench/astro-app`, `@astrojs/node` standalone on Node) and the Hamur React app (`bench/hamur-react-app`) built with `--preset bun` and `--preset node`, started the way the React table starts them. All 3 run at the same time.
- Throughput: each server is warmed for 3 s on `/posts`, then 5 rounds run one after another (every server once per round, in the order of the table), `-z 10s -c 50` with the oha above. The ratio is Hamur bun preset over Astro inside one round; the table shows the median of the 5 rounds and the lowest and highest values.
- Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise.

### Every react-rounds run

| Server                                  | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| --------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Astro, @astrojs/node standalone on Node |     1 | 1.18 1.30 1.03           | 3,350 |     22.7 | 33,459 / 33,459 |
| Hamur React, bun preset on Bun          |     1 | 1.16 1.29 1.03           | 2,388 |     29.7 | 23,836 / 23,836 |
| Hamur React, node preset on Node        |     1 | 1.21 1.30 1.04           | 1,376 |     63.8 | 13,713 / 13,713 |
| Astro, @astrojs/node standalone on Node |     2 | 1.17 1.29 1.04           | 3,612 |     19.6 | 36,082 / 36,082 |
| Hamur React, bun preset on Bun          |     2 | 1.15 1.28 1.04           | 2,586 |     25.8 | 25,819 / 25,819 |
| Hamur React, node preset on Node        |     2 | 1.21 1.28 1.04           | 1,454 |     61.1 | 14,491 / 14,491 |
| Astro, @astrojs/node standalone on Node |     3 | 1.17 1.27 1.04           | 3,781 |     18.8 | 37,765 / 37,765 |
| Hamur React, bun preset on Bun          |     3 | 1.23 1.28 1.04           | 2,724 |     24.5 | 27,193 / 27,193 |
| Hamur React, node preset on Node        |     3 | 1.19 1.27 1.04           | 1,493 |     60.7 | 14,879 / 14,879 |
| Astro, @astrojs/node standalone on Node |     4 | 1.23 1.28 1.05           | 3,629 |     18.9 | 36,244 / 36,244 |
| Hamur React, bun preset on Bun          |     4 | 1.20 1.27 1.05           | 2,646 |     25.2 | 26,409 / 26,409 |
| Hamur React, node preset on Node        |     4 | 1.65 1.36 1.08           | 1,392 |     74.1 | 13,877 / 13,877 |
| Astro, @astrojs/node standalone on Node |     5 | 1.62 1.36 1.08           | 3,700 |     19.8 | 36,957 / 36,957 |
| Hamur React, bun preset on Bun          |     5 | 1.60 1.37 1.09           | 2,683 |     23.7 | 26,789 / 26,789 |
| Hamur React, node preset on Node        |     5 | 1.51 1.35 1.09           | 1,454 |     62.8 | 14,493 / 14,493 |

<!-- react-rounds:end -->

<!-- i18n:start -->

## i18n overhead

What `@hamur/i18n` costs on the React app of the tables above (`bench/hamur-react-app`): `/posts` without the module against `/fr/posts` with it, both rendered on the server, and the client bytes of the localized page with 2 and with 6 locales. The numbers are information only; no target is set and nothing in the code was changed for them. A difference beyond the lowest to highest range is explained under "Where the difference comes from" after this section. Regenerate this section alone with `bun bench/run.ts i18n --readme`.

### Hamur, bun preset, on Bun

|                                                       | SSR, req/s, median of 5 | Lowest to highest req/s | p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------- | ----------------------: | ----------------------: | -----------------------: | ---------------------------------: |
| Without the module, `/posts`                          |                   2,560 |          2,319 to 2,639 |                     25.1 |                                  - |
| With the module, 2 locales, `/posts` (default locale) |                   1,971 |          1,801 to 2,107 |                     34.6 |                            -23.0 % |
| With the module, 2 locales, `/fr/posts`               |                   2,128 |          1,848 to 2,188 |                     35.1 |                            -16.9 % |

### Hamur, node preset, on Node

|                                                       | SSR, req/s, median of 5 | Lowest to highest req/s | p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------- | ----------------------: | ----------------------: | -----------------------: | ---------------------------------: |
| Without the module, `/posts`                          |                   1,397 |          1,272 to 1,478 |                     65.9 |                                  - |
| With the module, 2 locales, `/posts` (default locale) |                   1,180 |          1,114 to 1,284 |                     71.5 |                            -15.5 % |
| With the module, 2 locales, `/fr/posts`               |                   1,245 |          1,137 to 1,317 |                     72.1 |                            -10.8 % |

### Client bytes

|                                         | Client JS, gzip (KB) | Client JS, raw (KB) | Files |
| --------------------------------------- | -------------------: | ------------------: | ----: |
| Without the module, `/posts`            |               170.89 |              491.23 |     8 |
| With the module, 2 locales, `/fr/posts` |               181.24 |              517.79 |    11 |
| With the module, 6 locales, `/fr/posts` |               181.52 |              520.32 |    11 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.43 1.34 1.09; at end: 1.48 1.42 1.18. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, Hamur at commit 55a1cc6 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Apps: `bench/hamur-react-app` three times. The plain copy is untouched. The i18n copies add `modules: [i18n]` (imported from `@hamur/i18n`), `site: { url: "https://bench.example" }`, `i18n: { locales: [...], defaultLocale: "en" }` (the first 2 of `en, fr, de, es, ar, ja`, or all 6), a `locales/<code>.json` of 26 messages per locale (a plural, a date argument and 20 plain sentences) and a `posts.tsx` that renders its heading with `useI18n().t("posts.title")`. Built with `bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`; the 6-locale build is for the byte count only.
- Throughput: the 6 servers of the table run at the same time; each is warmed for 3 s, then 5 rounds run one after another (every row once per round), `-z 10s -c 50` with the oha above. Every response was checked to contain `<h2>Post 20</h2>` before the runs. A difference between rows that lies inside the reference row's lowest to highest range is noise.
- Client bytes: the `src` of every `<script>` and the `href` of every `modulepreload` link in the HTML of the page, each fetched once and gzipped at level 6, as in the tables above. The server writes a `modulepreload` for the page's locale chunk, so that chunk is counted; the chunks of the other locales are not fetched.

### Every i18n run

| Server                                                      | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----------------------------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Without the module, `/posts`, bun                           |     1 | 1.37 1.34 1.09           | 2,600 |     25.0 | 25,952 / 25,952 |
| With the module, 2 locales, `/posts` (default locale), bun  |     1 | 1.32 1.32 1.09           | 2,107 |     31.6 | 21,018 / 21,018 |
| With the module, 2 locales, `/fr/posts`, bun                |     1 | 1.27 1.31 1.09           | 2,164 |     28.9 | 21,593 / 21,593 |
| Without the module, `/posts`, node                          |     1 | 1.23 1.30 1.09           | 1,312 |     70.4 | 13,074 / 13,074 |
| With the module, 2 locales, `/posts` (default locale), node |     1 | 1.19 1.29 1.09           | 1,180 |     71.5 | 11,754 / 11,754 |
| With the module, 2 locales, `/fr/posts`, node               |     1 | 1.24 1.30 1.09           | 1,245 |     72.1 | 12,406 / 12,406 |
| Without the module, `/posts`, bun                           |     2 | 1.21 1.29 1.09           | 2,639 |     24.0 | 26,345 / 26,345 |
| With the module, 2 locales, `/posts` (default locale), bun  |     2 | 1.69 1.39 1.13           | 1,959 |     52.3 | 19,547 / 19,547 |
| With the module, 2 locales, `/fr/posts`, bun                |     2 | 1.59 1.38 1.13           | 2,188 |     35.1 | 21,832 / 21,832 |
| Without the module, `/posts`, node                          |     2 | 1.57 1.38 1.13           | 1,478 |     61.6 | 14,733 / 14,733 |
| With the module, 2 locales, `/posts` (default locale), node |     2 | 1.48 1.37 1.13           | 1,250 |     71.1 | 12,450 / 12,450 |
| With the module, 2 locales, `/fr/posts`, node               |     2 | 1.41 1.36 1.13           | 1,257 |     68.6 | 12,526 / 12,526 |
| Without the module, `/posts`, bun                           |     3 | 1.42 1.36 1.13           | 2,560 |     25.1 | 25,553 / 25,553 |
| With the module, 2 locales, `/posts` (default locale), bun  |     3 | 1.40 1.36 1.13           | 2,021 |     33.3 | 20,164 / 20,164 |
| With the module, 2 locales, `/fr/posts`, bun                |     3 | 1.34 1.35 1.13           | 2,128 |     32.1 | 21,237 / 21,237 |
| Without the module, `/posts`, node                          |     3 | 1.28 1.34 1.13           | 1,397 |     65.9 | 13,920 / 13,920 |
| With the module, 2 locales, `/posts` (default locale), node |     3 | 1.24 1.33 1.13           | 1,159 |     76.7 | 11,546 / 11,546 |
| With the module, 2 locales, `/fr/posts`, node               |     3 | 1.20 1.32 1.12           | 1,153 |     75.4 | 11,487 / 11,487 |
| Without the module, `/posts`, bun                           |     4 | 1.25 1.32 1.13           | 2,319 |     30.3 | 23,146 / 23,146 |
| With the module, 2 locales, `/posts` (default locale), bun  |     4 | 1.21 1.31 1.13           | 1,801 |     39.5 | 17,962 / 17,962 |
| With the module, 2 locales, `/fr/posts`, bun                |     4 | 1.18 1.30 1.12           | 1,848 |     39.0 | 18,431 / 18,431 |
| Without the module, `/posts`, node                          |     4 | 1.23 1.31 1.13           | 1,272 |     66.1 | 12,667 / 12,667 |
| With the module, 2 locales, `/posts` (default locale), node |     4 | 1.19 1.30 1.13           | 1,114 |     74.9 | 11,091 / 11,091 |
| With the module, 2 locales, `/fr/posts`, node               |     4 | 1.16 1.29 1.12           | 1,137 |     73.9 | 11,324 / 11,324 |
| Without the module, `/posts`, bun                           |     5 | 1.97 1.46 1.18           | 2,431 |     28.0 | 24,274 / 24,274 |
| With the module, 2 locales, `/posts` (default locale), bun  |     5 | 1.82 1.44 1.18           | 1,971 |     34.6 | 19,669 / 19,669 |
| With the module, 2 locales, `/fr/posts`, bun                |     5 | 1.77 1.44 1.18           | 1,906 |     37.5 | 19,017 / 19,017 |
| Without the module, `/posts`, node                          |     5 | 1.80 1.46 1.19           | 1,446 |     60.8 | 14,413 / 14,413 |
| With the module, 2 locales, `/posts` (default locale), node |     5 | 1.68 1.45 1.19           | 1,284 |     68.7 | 12,790 / 12,790 |
| With the module, 2 locales, `/fr/posts`, node               |     5 | 1.57 1.43 1.19           | 1,317 |     68.3 | 13,120 / 13,120 |

<!-- i18n:end -->

<!-- asynccontext:start -->

## Request context overhead

What the request context costs: the bun preset `GET /api/hello` of `bench/hamur-app` (a server route that returns `{ hello: "world" }`), built once with `server.asyncContext: true` and once with `false`. Regenerate this section alone with `bun bench/run.ts asynccontext --readme`.

|                                           | req/s, median of 7 | Lowest to highest req/s | p99 latency (ms), median | req/s against the off median |
| ----------------------------------------- | -----------------: | ----------------------: | -----------------------: | ---------------------------: |
| `server.asyncContext: true` (the default) |              5,586 |          5,417 to 6,035 |                     14.5 |                       +0.1 % |
| `server.asyncContext: false`              |              5,580 |          5,460 to 5,933 |                     14.8 |                            - |

- Verdict: the run-to-run spread is the off build's highest minus lowest run, 473 req/s; the on median is 7 req/s above the off median. The loss is inside the spread: the default stays `true`.
- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.48 1.42 1.18; at end: 2.46 2.16 1.52. Run on 2026-12-07. Bun 1.4.5, Hamur at commit 55a1cc6 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Method: both servers run at the same time (`bun .output/server/index.mjs`, `bun packages/hamur/bin/hamur.ts build . --preset bun`). Each is warmed for 3 s, then 7 rounds run one after another, each round running both builds once, `-z 10s -c 50`; odd rounds start with the on build and even rounds with the off build, so the two alternate and a load spike lands on both.

### Every request context run

| Build | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----- | ----: | ------------------------ | ----: | -------: | --------------: |
| on    |     1 | 2.21 1.57 1.24           | 6,035 |     12.3 | 60,303 / 60,303 |
| off   |     1 | 2.11 1.57 1.24           | 5,933 |     12.6 | 59,288 / 59,288 |
| on    |     2 | 2.84 1.76 1.31           | 5,622 |     13.6 | 56,189 / 56,189 |
| off   |     2 | 2.18 1.60 1.25           | 5,810 |     13.0 | 58,063 / 58,063 |
| on    |     3 | 2.72 1.77 1.32           | 5,586 |     15.7 | 55,833 / 55,833 |
| off   |     3 | 3.81 2.03 1.41           | 5,460 |     14.8 | 54,561 / 54,561 |
| on    |     4 | 4.67 2.33 1.52           | 5,609 |     14.4 | 56,057 / 56,057 |
| off   |     4 | 3.76 2.08 1.43           | 5,592 |     14.3 | 55,889 / 55,889 |
| on    |     5 | 4.11 2.29 1.52           | 5,417 |     16.0 | 54,139 / 54,139 |
| off   |     5 | 3.78 2.28 1.52           | 5,580 |     15.2 | 55,764 / 55,764 |
| on    |     6 | 3.13 2.23 1.52           | 5,495 |     14.5 | 54,911 / 54,911 |
| off   |     6 | 3.51 2.27 1.53           | 5,461 |     15.1 | 54,574 / 54,574 |
| on    |     7 | 2.96 2.22 1.53           | 5,554 |     15.5 | 55,498 / 55,498 |
| off   |     7 | 2.73 2.20 1.53           | 5,520 |     14.9 | 55,174 / 55,174 |

<!-- asynccontext:end -->

<!-- build-scale:start -->

## Build scale

What a Hamur build costs over the build floor: the same generated tree of N React components (a binary tree, every tenth with `useState` and a button) built by plain `Bun.build` and by Hamur. Regenerate this section alone with `bun bench/run.ts build-scale --readme`; `SIZES` and `RUNS` override the sizes and the number of cold runs.

| Components | Build                                                                | Cold, median of 3 (runs)  | Second run | Peak RSS | Client JS files | Client JS raw / gzip |
| ---------: | -------------------------------------------------------------------- | ------------------------- | ---------: | -------: | --------------: | -------------------- |
|      1,000 | Floor, client                                                        | 0.03 s (0.03, 0.03, 0.03) |     0.03 s |    66 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server                                             | 0.05 s (0.05, 0.05, 0.04) |     0.05 s |    84 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.05 s (0.05, 0.06, 0.05) |     0.05 s |    98 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.06 s (0.07, 0.06, 0.06) |     0.07 s |   107 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 0.37 s (0.39, 0.36, 0.37) |     0.39 s |   302 MB |               9 | 620 KB / 188 KB      |
|      1,000 | Hamur, `hamur build --preset bun`                                    | 0.52 s (0.52, 0.51, 0.52) |     0.51 s |   308 MB |               9 | 620 KB / 188 KB      |
|      1,000 | Vite 8, client (information only)                                    | 0.21 s (0.24, 0.20, 0.21) |     0.21 s |   307 MB |               1 | 363 KB / 82 KB       |
|      1,000 | Vite 8, client and `--ssr` (information only)                        | 0.38 s (0.36, 0.38, 0.42) |     0.41 s |   297 MB |               1 | 363 KB / 82 KB       |
|      5,000 | Floor, client                                                        | 0.11 s (0.11, 0.11, 0.12) |     0.11 s |   141 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server                                             | 0.21 s (0.20, 0.21, 0.21) |     0.18 s |   181 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.20 s (0.19, 0.20, 0.20) |     0.18 s |   209 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.32 s (0.32, 0.32, 0.27) |     0.26 s |   212 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 0.91 s (0.89, 0.91, 0.93) |     0.90 s |   419 MB |               9 | 1,124 KB / 246 KB    |
|      5,000 | Hamur, `hamur build --preset bun`                                    | 1.04 s (1.04, 1.01, 1.07) |     1.11 s |   420 MB |               9 | 1,124 KB / 246 KB    |
|      5,000 | Vite 8, client (information only)                                    | 0.41 s (0.65, 0.41, 0.39) |     0.45 s |   537 MB |               1 | 967 KB / 140 KB      |
|      5,000 | Vite 8, client and `--ssr` (information only)                        | 0.74 s (0.76, 0.74, 0.74) |     0.73 s |   551 MB |               1 | 967 KB / 140 KB      |
|     10,000 | Floor, client                                                        | 0.20 s (0.21, 0.19, 0.20) |     0.20 s |   233 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server                                             | 0.42 s (0.42, 0.39, 0.42) |     0.38 s |   273 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.40 s (0.40, 0.42, 0.39) |     0.38 s |   321 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.56 s (0.55, 0.56, 0.59) |     0.55 s |   333 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 1.60 s (1.61, 1.60, 1.55) |     1.49 s |   576 MB |               9 | 1,761 KB / 318 KB    |
|     10,000 | Hamur, `hamur build --preset bun`                                    | 1.72 s (1.66, 1.74, 1.72) |     1.77 s |   571 MB |               9 | 1,761 KB / 318 KB    |
|     10,000 | Vite 8, client (information only)                                    | 0.68 s (1.00, 0.68, 0.65) |     0.82 s |   856 MB |               1 | 1,729 KB / 215 KB    |
|     10,000 | Vite 8, client and `--ssr` (information only)                        | 1.31 s (1.37, 1.31, 1.30) |     1.21 s |   865 MB |               1 | 1,729 KB / 215 KB    |

### Hamur phases, in one process

The three phases of a build, timed inside one process (no prerender, no preset output).

| Components | createContext, median (runs) | buildClient, median (runs) | buildServer, median (runs) |
| ---------: | ---------------------------- | -------------------------- | -------------------------- |
|      1,000 | 0.04 s (0.04, 0.04, 0.04)    | 0.16 s (0.18, 0.16, 0.16)  | 0.17 s (0.17, 0.17, 0.17)  |
|      5,000 | 0.04 s (0.04, 0.04, 0.04)    | 0.47 s (0.47, 0.44, 0.48)  | 0.41 s (0.38, 0.43, 0.41)  |
|     10,000 | 0.05 s (0.05, 0.04, 0.05)    | 0.84 s (0.88, 0.84, 0.82)  | 0.69 s (0.69, 0.72, 0.68)  |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 2.46 2.16 1.52; at end: 3.73 2.51 1.68. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, React 19.3.1, Vite 8.3.5, Hamur at commit 55a1cc6 (workspace, not published).
- Method: every cold run removes the output and cache directories first; "second run" is one more run with them left. The floor with 1 no-op `onLoad` is the reference: one plugin callback per `.tsx` file that reads the file and returns `undefined`. Peak RSS is `/usr/bin/time -f %M` where it exists (the largest of the build's processes). Client JS gzip sums each file gzipped alone. The Vite rows are information only.

over the floor at 10,000: 1.20 s (budget 1.0 s) over budget

<!-- build-scale:end -->

<!-- client-bytes:start -->

## Client bytes

Where the written client JS of a Hamur build comes from, by input. Information only: no row is a target. The floor is the same generated tree of React components built by plain `Bun.build` without Hamur. Each client is built twice, as `hamur build --preset bun` writes it and with `build.sourcemap: "external"`; each byte of a written file goes to the input whose source map segment covers it (a segment covers the bytes up to the next segment of its line), through the maps `stableChunks` composes after `minifyFile`. Glue is every byte no segment claims: the newlines, and what Bun writes between inputs (imports, exports, helpers). A row's gzip compresses that row's bytes concatenated, so the gzip rows do not add up to the gzip of the files. Each build is split in two: the entry closure, the files reached from the client entry and from the route chunk of `/` through `import-statement` edges of the client metafile (what a first load of `/` imports), and on demand, every other file (lazy route chunks, and the feature chunks a page asks for at run time). The written columns hold both; the Δ columns compare the entry closure with the floor. Regenerate this section alone with `bun bench/run.ts client-bytes --readme`; `SIZES` overrides the size of the scale app (default 1,000).

### The scale app at N = 1,000

Hamur wrote 9 client JS files (634,771 bytes raw), 4 of them in the entry closure (623,058 bytes); the floor wrote 1 (338,008 bytes), all of it its entry. The raw bytes of the rows add up to each total to the byte, for the written files and for the entry closure.

| Row                                         | Hamur raw KB | Hamur gzip KB | Entry closure raw KB | Entry closure gzip KB | Floor raw KB | Floor gzip KB | Δ entry closure raw KB | Δ entry closure gzip KB |
| ------------------------------------------- | -----------: | ------------: | -------------------: | --------------------: | -----------: | ------------: | ---------------------: | ----------------------: |
| `react`                                     |          3.9 |           1.6 |                  3.9 |                   1.6 |          1.2 |           0.6 |                    2.7 |                     1.0 |
| `react-dom`                                 |        202.5 |          63.4 |                202.5 |                  63.4 |        201.3 |          63.1 |                    1.2 |                     0.3 |
| `scheduler`                                 |          3.2 |           1.4 |                  3.2 |                   1.4 |          3.2 |           1.4 |                    0.0 |                     0.0 |
| Hamur runtime `src/app/navigator.ts`        |         73.0 |          27.5 |                 73.0 |                  27.5 |          0.0 |           0.0 |                   73.0 |                    27.5 |
| Hamur runtime `src/app/head.ts`             |         17.6 |           6.6 |                 17.6 |                   6.6 |          0.0 |           0.0 |                   17.6 |                     6.6 |
| Hamur runtime `src/runtime/client.ts`       |         15.9 |           6.8 |                 15.9 |                   6.8 |          0.0 |           0.0 |                   15.9 |                     6.8 |
| Hamur runtime `src/app/routes.ts`           |         12.8 |           4.7 |                 12.8 |                   4.7 |          0.0 |           0.0 |                   12.8 |                     4.7 |
| Hamur runtime `src/shared/serialize.ts`     |          8.7 |           3.5 |                  8.7 |                   3.5 |          0.0 |           0.0 |                    8.7 |                     3.5 |
| Hamur runtime `src/app/async-data.ts`       |          7.2 |           2.7 |                  7.2 |                   2.7 |          0.0 |           0.0 |                    7.2 |                     2.7 |
| Hamur runtime `src/shared/fetch.ts`         |          7.0 |           3.0 |                  7.0 |                   3.0 |          0.0 |           0.0 |                    7.0 |                     3.0 |
| Hamur runtime `src/router/router.ts`        |          4.6 |           2.0 |                  4.6 |                   2.0 |          0.0 |           0.0 |                    4.6 |                     2.0 |
| Hamur runtime `src/app/transition.ts`       |          4.6 |           1.9 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| Hamur runtime `src/app/loader.ts`           |          4.0 |           2.0 |                  4.0 |                   2.0 |          0.0 |           0.0 |                    4.0 |                     2.0 |
| Hamur runtime `src/app/link.ts`             |          3.9 |           1.7 |                  3.9 |                   1.7 |          0.0 |           0.0 |                    3.9 |                     1.7 |
| Hamur runtime `src/app/server-component.ts` |          3.7 |           1.7 |                  3.7 |                   1.7 |          0.0 |           0.0 |                    3.7 |                     1.7 |
| Hamur runtime `src/shared/route-rules.ts`   |          3.7 |           1.6 |                  3.7 |                   1.6 |          0.0 |           0.0 |                    3.7 |                     1.6 |
| Hamur runtime `src/app/router-api.ts`       |          3.3 |           1.5 |                  3.3 |                   1.5 |          0.0 |           0.0 |                    3.3 |                     1.5 |
| Hamur runtime `src/app/data.ts`             |          3.2 |           1.4 |                  3.2 |                   1.4 |          0.0 |           0.0 |                    3.2 |                     1.4 |
| Hamur runtime `src/app/client-loader.ts`    |          3.0 |           1.3 |                  3.0 |                   1.3 |          0.0 |           0.0 |                    3.0 |                     1.3 |
| Hamur runtime `src/app/error.ts`            |          2.9 |           1.3 |                  2.9 |                   1.3 |          0.0 |           0.0 |                    2.9 |                     1.3 |
| Hamur runtime `src/shared/svg.ts`           |          2.9 |           1.2 |                  2.9 |                   1.2 |          0.0 |           0.0 |                    2.9 |                     1.2 |
| Hamur runtime `src/app/plugin.ts`           |          2.9 |           1.3 |                  2.9 |                   1.3 |          0.0 |           0.0 |                    2.9 |                     1.3 |
| Hamur runtime `src/app/search-query.ts`     |          2.8 |           1.1 |                  2.8 |                   1.1 |          0.0 |           0.0 |                    2.8 |                     1.1 |
| Hamur runtime `src/app/client-paths.ts`     |          2.7 |           1.3 |                  2.7 |                   1.3 |          0.0 |           0.0 |                    2.7 |                     1.3 |
| Hamur runtime `src/router/pattern.ts`       |          2.6 |           1.2 |                  2.6 |                   1.2 |          0.0 |           0.0 |                    2.6 |                     1.2 |
| Hamur runtime `src/app/announcer.ts`        |          2.4 |           1.2 |                  2.4 |                   1.2 |          0.0 |           0.0 |                    2.4 |                     1.2 |
| Hamur runtime `src/app/intercept.ts`        |          2.3 |           0.9 |                  2.3 |                   0.9 |          0.0 |           0.0 |                    2.3 |                     0.9 |
| Hamur runtime `src/app/link-pending.ts`     |          2.2 |           1.0 |                  2.2 |                   1.0 |          0.0 |           0.0 |                    2.2 |                     1.0 |
| Hamur runtime `src/app/prefetch.ts`         |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| Hamur runtime `src/app/redirect.ts`         |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| Hamur runtime `src/app/search-codec.ts`     |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| Hamur runtime `src/app/url-reads.ts`        |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| other runtime modules (82)                  |         51.4 |          20.2 |                 49.1 |                  19.3 |          0.0 |           0.0 |                   49.1 |                    19.3 |
| adapter `src/boundary.ts`                   |          0.5 |           0.3 |                  0.5 |                   0.3 |          0.0 |           0.0 |                    0.5 |                     0.3 |
| adapter `src/client-component.ts`           |          5.7 |           2.5 |                  5.7 |                   2.5 |          0.0 |           0.0 |                    5.7 |                     2.5 |
| adapter `src/context.ts`                    |          3.1 |           1.4 |                  3.1 |                   1.4 |          0.0 |           0.0 |                    3.1 |                     1.4 |
| adapter `src/error-boundary.ts`             |          1.8 |           0.7 |                  1.8 |                   0.7 |          0.0 |           0.0 |                    1.8 |                     0.7 |
| adapter `src/index.ts`                      |          3.4 |           1.5 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| adapter `src/keepalive.ts`                  |          0.5 |           0.4 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| adapter `src/runtime/client.ts`             |          2.0 |           1.1 |                  2.0 |                   1.1 |          0.0 |           0.0 |                    2.0 |                     1.1 |
| adapter `src/runtime/hydration.ts`          |          0.0 |           0.0 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| app tree                                    |        125.9 |          15.9 |                125.9 |                  15.9 |        123.2 |          14.5 |                    2.7 |                     1.5 |
| glue                                        |          7.7 |           3.2 |                  7.0 |                   3.0 |          1.2 |           0.4 |                    5.8 |                     2.6 |
| **client JS, each file gzipped alone**      |    **619.9** |     **188.1** |            **608.5** |             **182.8** |    **330.1** |      **80.2** |              **278.4** |               **102.6** |

### The conformance fixtures

One row per fixture, each cell raw / gzip KB. Entry closure is the part of the written files a first load of `/` imports; the other columns split all written files. Libraries are the packages under `node_modules`; glue holds the bytes no input claims.

| Fixture            | Files |       Written | Entry closure |    Libraries | Hamur runtime |     Adapter |          App |        Glue |
| ------------------ | ----: | ------------: | ------------: | -----------: | ------------: | ----------: | -----------: | ----------: |
| conformance-html   |   251 | 516.6 / 200.3 | 411.9 / 138.2 |    0.0 / 0.0 | 320.6 / 117.2 |  23.5 / 9.0 | 119.1 / 23.5 |  53.4 / 7.7 |
| conformance-preact |   253 | 580.2 / 215.1 | 464.6 / 150.1 |   19.4 / 8.0 | 325.7 / 118.6 |  25.3 / 9.5 | 150.5 / 24.9 |  59.4 / 8.0 |
| conformance-react  |   257 | 778.3 / 277.4 | 659.0 / 210.1 | 209.7 / 66.1 | 325.9 / 118.8 | 26.4 / 10.1 | 152.7 / 25.1 |  63.6 / 9.0 |
| conformance-solid  |   254 | 665.6 / 254.5 | 530.9 / 175.2 |  87.3 / 33.0 | 325.3 / 118.7 |  26.6 / 9.9 | 159.9 / 30.9 |  66.5 / 9.7 |
| conformance-svelte |   255 | 675.3 / 258.3 | 517.8 / 168.8 |  63.3 / 23.8 | 324.9 / 118.5 | 35.0 / 13.0 | 168.9 / 34.0 | 83.1 / 12.9 |
| conformance-vue    |   258 | 711.0 / 279.1 | 542.1 / 181.1 |  87.6 / 34.1 | 328.5 / 119.7 | 35.8 / 12.6 | 187.1 / 34.2 | 72.0 / 10.8 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 3.73 2.51 1.68; at end: 3.25 2.50 1.70. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, React 19.3.1, Hamur at commit 55a1cc6 (workspace, not published).

<!-- client-bytes:end -->

<!-- large-app-react:start -->

## Large app, React

_Failed in the run of 2026-12-06: the scenario threw before it had a table, so there are no figures. The error is in that run's log._

<!-- large-app-react:end -->

<!-- large-app-vue:start -->

## Large app, Vue

_Failed in the run of 2026-12-07: the scenario threw before it had a table, so there are no figures. The error is in that run's log._

<!-- large-app-vue:end -->
