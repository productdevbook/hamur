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
| Production build, median of 3 (s)                |              3.45 |                        0.51 |                        0.51 |
| Cold start to first 200 on `/`, median of 3 (ms) |               111 |                          66 |                          81 |
| SSR `/`, req/s, median of 3                      |             2,391 |                       3,836 |                       2,171 |
| SSR `/`, p99 latency (ms), median of 3           |              37.8 |                        25.5 |                        43.3 |
| SSR `/posts`, req/s, median of 3                 |             1,924 |                       2,637 |                       1,487 |
| SSR `/posts`, p99 latency (ms), median of 3      |              38.1 |                        36.7 |                        59.3 |
| Client JS for `/`, gzip (KB)                     |    72.0 (6 files) |             150.1 (9 files) |             150.1 (9 files) |
| Client JS for `/`, raw (KB)                      |             188.0 |                       400.8 |                       400.8 |

#### React: Hamur, Next.js, vinext, TanStack Start and Astro

|                                                  | Next.js 16.4.3 (node) | vinext 1.3.0 (node) | TanStack Start 1.168.61 (node) | Astro 7.3.8 (node) |  Hamur, bun preset, on Bun | Hamur, node preset, on Node |
| ------------------------------------------------ | --------------------: | ------------------: | -----------------------------: | -----------------: | -------------------------: | --------------------------: |
| Install size, `node_modules` (MB)                |                 340.9 |               147.9 |                          115.8 |              157.8 | 8.2 (+ 21.4 linked source) |  8.2 (+ 21.4 linked source) |
| Production build, median of 3 (s)                |                  2.16 |                2.02 |                           0.76 |               0.72 |                       0.43 |                        0.66 |
| Cold start to first 200 on `/`, median of 3 (ms) |                   231 |                 220 |                             72 |                118 |                         68 |                          77 |
| SSR `/`, req/s, median of 3                      |                   977 |                 540 |                          3,663 |              3,209 |                      4,170 |                       2,253 |
| SSR `/`, p99 latency (ms), median of 3           |                  60.8 |               144.4 |                           20.5 |               21.6 |                       16.2 |                        38.7 |
| SSR `/posts`, req/s, median of 3                 |                   812 |                 478 |                          2,697 |              3,779 |                      2,776 |                       1,579 |
| SSR `/posts`, p99 latency (ms), median of 3      |                  76.4 |               173.0 |                           29.0 |               18.0 |                       23.0 |                        57.5 |
| Client JS for `/`, gzip (KB)                     |       136.6 (7 files) |     146.9 (7 files) |                109.7 (2 files) |     68.2 (3 files) |            170.3 (7 files) |             170.3 (7 files) |
| Client JS for `/`, raw (KB)                      |                 453.6 |               475.2 |                          338.5 |              215.6 |                      490.1 |                       490.1 |

### What ran

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 0.09 0.02 0.01; at end: 1.19 1.29 0.79. Run on 2026-12-06. Bun 1.4.5, Node v22.23.4, Hamur at commit c1ffbeb (workspace, not published).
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
| Nuxt, node (default preset)             | `/`      |   1 | 0.88 0.25 0.09           | 2,229 |     39.8 | 22,247 / 22,247 |
| Nuxt, node (default preset)             | `/`      |   2 | 1.19 0.34 0.12           | 2,391 |     37.6 | 23,861 / 23,861 |
| Nuxt, node (default preset)             | `/`      |   3 | 1.24 0.38 0.14           | 2,461 |     37.8 | 24,566 / 24,566 |
| Nuxt, node (default preset)             | `/posts` |   1 | 1.18 0.41 0.15           | 1,924 |     38.1 | 19,198 / 19,198 |
| Nuxt, node (default preset)             | `/posts` |   2 | 1.16 0.43 0.16           | 1,933 |     33.5 | 19,287 / 19,287 |
| Nuxt, node (default preset)             | `/posts` |   3 | 1.13 0.45 0.17           | 1,922 |     55.6 | 19,174 / 19,174 |
| Hamur, bun preset on Bun                | `/`      |   1 | 1.40 0.55 0.21           | 3,770 |     25.8 | 37,662 / 37,662 |
| Hamur, bun preset on Bun                | `/`      |   2 | 1.34 0.56 0.22           | 3,860 |     25.3 | 38,551 / 38,551 |
| Hamur, bun preset on Bun                | `/`      |   3 | 1.44 0.61 0.24           | 3,836 |     25.5 | 38,324 / 38,324 |
| Hamur, bun preset on Bun                | `/posts` |   1 | 1.45 0.64 0.25           | 2,624 |     36.9 | 26,199 / 26,199 |
| Hamur, bun preset on Bun                | `/posts` |   2 | 1.38 0.65 0.26           | 2,637 |     36.6 | 26,323 / 26,323 |
| Hamur, bun preset on Bun                | `/posts` |   3 | 1.33 0.66 0.27           | 2,645 |     36.7 | 26,409 / 26,409 |
| Hamur, node preset on Node              | `/`      |   1 | 1.17 0.66 0.28           | 2,052 |     43.5 | 20,472 / 20,472 |
| Hamur, node preset on Node              | `/`      |   2 | 1.23 0.69 0.29           | 2,174 |     43.3 | 21,698 / 21,698 |
| Hamur, node preset on Node              | `/`      |   3 | 1.27 0.72 0.30           | 2,171 |     43.0 | 21,668 / 21,668 |
| Hamur, node preset on Node              | `/posts` |   1 | 1.81 0.87 0.36           | 1,494 |     61.9 | 14,888 / 14,888 |
| Hamur, node preset on Node              | `/posts` |   2 | 1.68 0.87 0.36           | 1,477 |     59.3 | 14,724 / 14,724 |
| Hamur, node preset on Node              | `/posts` |   3 | 1.58 0.88 0.37           | 1,487 |     58.1 | 14,818 / 14,818 |
| Next.js, next start on Node             | `/`      |   1 | 2.16 1.03 0.43           |   896 |     71.7 |   8,913 / 8,913 |
| Next.js, next start on Node             | `/`      |   2 | 2.05 1.05 0.44           |   987 |     60.8 |   9,820 / 9,820 |
| Next.js, next start on Node             | `/`      |   3 | 1.97 1.06 0.46           |   977 |     60.3 |   9,721 / 9,721 |
| Next.js, next start on Node             | `/posts` |   1 | 1.75 1.06 0.46           |   788 |     84.2 |   7,835 / 7,835 |
| Next.js, next start on Node             | `/posts` |   2 | 1.64 1.06 0.47           |   812 |     75.4 |   8,073 / 8,073 |
| Next.js, next start on Node             | `/posts` |   3 | 1.54 1.06 0.48           |   812 |     76.4 |   8,071 / 8,071 |
| vinext, vinext start on Node            | `/`      |   1 | 1.42 1.05 0.49           |   481 |    133.9 |   4,757 / 4,757 |
| vinext, vinext start on Node            | `/`      |   2 | 1.36 1.05 0.49           |   540 |    144.4 |   5,354 / 5,354 |
| vinext, vinext start on Node            | `/`      |   3 | 1.62 1.12 0.52           |   540 |    157.7 |   5,347 / 5,347 |
| vinext, vinext start on Node            | `/posts` |   1 | 1.56 1.13 0.53           |   477 |    176.3 |   4,722 / 4,722 |
| vinext, vinext start on Node            | `/posts` |   2 | 1.77 1.19 0.56           |   496 |    173.0 |   4,913 / 4,913 |
| vinext, vinext start on Node            | `/posts` |   3 | 1.73 1.20 0.57           |   478 |    171.0 |   4,732 / 4,732 |
| TanStack Start, Nitro server on Node    | `/`      |   1 | 1.84 1.25 0.60           | 3,621 |     20.5 | 36,169 / 36,169 |
| TanStack Start, Nitro server on Node    | `/`      |   2 | 1.79 1.26 0.61           | 3,710 |     20.7 | 37,060 / 37,060 |
| TanStack Start, Nitro server on Node    | `/`      |   3 | 1.75 1.27 0.62           | 3,663 |     20.5 | 36,587 / 36,587 |
| TanStack Start, Nitro server on Node    | `/posts` |   1 | 1.63 1.26 0.62           | 2,640 |     31.7 | 26,353 / 26,353 |
| TanStack Start, Nitro server on Node    | `/posts` |   2 | 1.53 1.25 0.63           | 2,778 |     28.0 | 27,730 / 27,730 |
| TanStack Start, Nitro server on Node    | `/posts` |   3 | 1.45 1.24 0.63           | 2,697 |     29.0 | 26,921 / 26,921 |
| Astro, @astrojs/node standalone on Node | `/`      |   1 | 1.35 1.23 0.64           | 3,209 |     21.8 | 32,044 / 32,044 |
| Astro, @astrojs/node standalone on Node | `/`      |   2 | 1.30 1.22 0.65           | 3,281 |     21.6 | 32,774 / 32,774 |
| Astro, @astrojs/node standalone on Node | `/`      |   3 | 1.25 1.21 0.65           | 3,206 |     20.9 | 32,012 / 32,012 |
| Astro, @astrojs/node standalone on Node | `/posts` |   1 | 1.35 1.24 0.67           | 3,779 |     18.0 | 37,745 / 37,745 |
| Astro, @astrojs/node standalone on Node | `/posts` |   2 | 1.37 1.25 0.68           | 3,745 |     19.8 | 37,406 / 37,406 |
| Astro, @astrojs/node standalone on Node | `/posts` |   3 | 1.61 1.30 0.70           | 3,804 |     17.5 | 37,991 / 37,991 |
| Hamur React, bun preset on Bun          | `/`      |   1 | 1.88 1.37 0.73           | 4,206 |     16.0 | 42,023 / 42,023 |
| Hamur React, bun preset on Bun          | `/`      |   2 | 1.82 1.38 0.74           | 4,157 |     16.7 | 41,529 / 41,529 |
| Hamur React, bun preset on Bun          | `/`      |   3 | 1.77 1.38 0.75           | 4,170 |     16.2 | 41,661 / 41,661 |
| Hamur React, bun preset on Bun          | `/posts` |   1 | 1.53 1.35 0.75           | 2,776 |     23.0 | 27,714 / 27,714 |
| Hamur React, bun preset on Bun          | `/posts` |   2 | 1.45 1.33 0.75           | 2,788 |     22.3 | 27,839 / 27,839 |
| Hamur React, bun preset on Bun          | `/posts` |   3 | 1.38 1.32 0.75           | 2,733 |     23.9 | 27,288 / 27,288 |
| Hamur React, node preset on Node        | `/`      |   1 | 1.38 1.32 0.76           | 2,177 |     40.5 | 21,726 / 21,726 |
| Hamur React, node preset on Node        | `/`      |   2 | 1.47 1.35 0.78           | 2,253 |     38.7 | 22,482 / 22,482 |
| Hamur React, node preset on Node        | `/`      |   3 | 1.40 1.33 0.78           | 2,307 |     37.5 | 23,020 / 23,020 |
| Hamur React, node preset on Node        | `/posts` |   1 | 1.31 1.32 0.79           | 1,536 |     59.7 | 15,318 / 15,318 |
| Hamur React, node preset on Node        | `/posts` |   2 | 1.27 1.31 0.79           | 1,579 |     57.5 | 15,741 / 15,741 |
| Hamur React, node preset on Node        | `/posts` |   3 | 1.22 1.30 0.79           | 1,579 |     56.9 | 15,745 / 15,745 |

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
| Cached query, req/s against `/api/posts`                                            |   ≥ 85 % | 234.2 % (rounds: 233.8, 234.2, 238.1) | within     |
| Cache miss of the 3 KB document (parse, validate, limits), median of 1000 on Bun    | ≤ 0.3 ms |                              0.100 ms | within     |
| First GraphQL request after start, over the cold start without GraphQL, median of 7 |  ≤ 15 ms |                               -5.1 ms | within     |

### Cached query: Hamur and graphql-yoga

|                                                             | Hamur `/api/posts` | Hamur GraphQL | graphql-yoga GraphQL |
| ----------------------------------------------------------- | -----------------: | ------------: | -------------------: |
| req/s, median of 3                                          |              5,755 |        13,573 |                8,563 |
| p99 latency (ms), median of 3                               |               12.2 |           7.0 |                 11.3 |
| req/s as % of `/api/posts` (median of the per-round ratios) |                100 |         234.2 |                147.4 |

### Server size and start

|                                                                                         | `.output/server` gzip, without source maps (KB) | Raw (KB) | Files | Over the app without GraphQL, gzip (KB) | Same, source maps counted (KB) |
| --------------------------------------------------------------------------------------- | ----------------------------------------------: | -------: | ----: | --------------------------------------: | -----------------------------: |
| Without GraphQL (`server.graphql: false`, `server/graphql/` and `app/graphql/` removed) |                                           229.8 |    743.2 |     6 |                                       - |                              - |
| `documents: "any"`, introspection off                                                   |                                           257.0 |    853.9 |     8 |                                    27.2 |                           95.4 |
| `documents: "any"`, introspection on                                                    |                                           259.6 |    863.3 |     8 |                                    29.8 |                          103.0 |
| `documents: "trusted"`, introspection off                                               |                                           242.9 |    791.2 |     8 |                                    13.2 |                           57.1 |
| `documents: "trusted"`, introspection on                                                |                                           245.6 |    800.6 |     8 |                                    15.8 |                           64.7 |

|                                                                       | Median of 7 (ms) | Runs (ms)                         |
| --------------------------------------------------------------------- | ---------------: | --------------------------------- |
| Cold start without GraphQL, spawn to first 200 on `/`                 |               62 | 52, 63, 63, 62, 62, 61, 61        |
| Cold start with GraphQL, spawn to first 200 from the GraphQL endpoint |               57 | 46, 57, 57, 58, 56, 57, 56        |
| First GraphQL request alone, after `/` already answered               |              6.7 | 5.4, 6.9, 6.6, 6.8, 6.7, 6.7, 6.7 |

### How the GraphQL numbers were taken

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.19 1.29 0.79; at end: 2.76 1.79 1.03. Run on 2026-12-06. Bun 1.4.5, graphql-yoga 6.0.1, graphql 17.0.2, Hamur at commit c1ffbeb (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Size: each variant is a copy of `bench/hamur-graphql-app` built with `bun packages/hamur/bin/hamur.ts build . --preset bun`; the number is the sum of every file under `.output/server` except the `.map` source maps (they are not code that runs), each gzipped alone at level 6 (the rule the client JS numbers use), minus the same sum for the app built with `server.graphql: false` and `server/graphql/` and `app/graphql/` removed. The last column of the size table counts the source maps as well, for the reading of the rule that includes them. A KB is 1024 bytes. `server/api/posts.get.ts` and `server/utils/data.ts` stay in all builds.
- Throughput: the Hamur app (bun preset, `documents: "any"`, introspection off) and graphql-yoga (`bun server.ts`, `createYoga` with `graphiql: false` and `logging: false`, endpoint `/api/graphql`) run on Bun at the same time; both are warmed for 3 s. Then, 3 rounds, each round runs `/api/posts`, the Hamur GraphQL POST and the yoga GraphQL POST one after another with the settings of the tables above (`-z 10s -c 50`; the POST adds `-m POST -T application/json -d '{"query":"query Posts {\n  posts(first: 20) {\n    id\n    title\n    author {\n      name\n    }\n  }\n}"}'`), so the three members of a round share one load window. The ratio is taken inside each round and the table shows the median of the 3 ratios. The query is sent as a `query` string, so after the first request it is served from the document cache.
- Cache miss: in one Bun process, `parse` (with `limits.tokens`), `validate` (suggestions off, introspection off), `checkStaticLimits` (depth, aliases) and `checkCost` of the default limits, on the schema loaded with `loadSchema` from the compact schema `buildSchema` returns, for `bench/graphql-miss.graphql` (3,002 bytes, 29 aliases, 2 fragments). 200 runs warm up, then 1000 are timed one by one with `performance.now()`; the median is shown, the 95th percentile was 0.212 ms and the slowest 1.719 ms.
- First request: the cold start with GraphQL is the wall time from spawning `bun .output/server/index.mjs` until the first `POST /api/graphql` answers 200 with the posts (polled every 2 ms); the one without GraphQL is the time until the first `GET /` answers 200, as in the cold start rows above. The difference of the two medians is the budget figure. The last row is the latency of the first GraphQL POST on a server that already answered `GET /`.
- Every figure here moves with machine load, the cache-miss time and the req/s ratio most. Read a result within 10 % of its budget as undecided until it is repeated on a quiet machine; a result far past a budget is a miss at any load.
- graphql-yoga runs on Bun through `Bun.serve({ fetch: yoga })`, as its documentation recommends for Bun. It keeps its defaults (parser and validation caches, introspection allowed); only the GraphiQL page and its logger are off.

### Every GraphQL throughput run

| Server           | Round | Load before (1/5/15 min) |  req/s | p99 (ms) |       200 / total |
| ---------------- | ----: | ------------------------ | -----: | -------: | ----------------: |
| hamur /api/posts |     1 | 1.07 1.25 0.79           |  6,046 |     11.6 |   60,418 / 60,418 |
| hamur graphql    |     1 | 1.77 1.39 0.85           | 14,133 |      6.7 | 141,297 / 141,297 |
| yoga graphql     |     1 | 1.73 1.40 0.85           |  8,725 |     11.1 |   87,231 / 87,231 |
| hamur /api/posts |     2 | 1.69 1.40 0.86           |  5,755 |     12.5 |   57,512 / 57,512 |
| hamur graphql    |     2 | 2.18 1.52 0.90           | 13,480 |      7.1 | 134,778 / 134,778 |
| yoga graphql     |     2 | 2.08 1.52 0.91           |  8,563 |     11.3 |   85,612 / 85,612 |
| hamur /api/posts |     3 | 2.16 1.55 0.93           |  5,700 |     12.2 |   56,965 / 56,965 |
| hamur graphql    |     3 | 3.24 1.81 1.02           | 13,573 |      7.0 | 135,712 / 135,712 |
| yoga graphql     |     3 | 2.89 1.78 1.02           |  8,403 |     11.5 |   83,999 / 83,999 |

<!-- graphql:end -->

<!-- observability:start -->

## Observability overhead

What the observability features cost on the React app of the tables above (`bench/hamur-react-app`), `GET /` rendered on the server. The defaults row is the build with no `server` key: the logger is on and the rest is off. It is a second build of the same app next to the reference row, which is the same app again, so the gap between those two rows is the run-to-run noise of this run. Regenerate this section alone with `bun bench/run.ts observability --readme`.

### Hamur, bun preset, on Bun

|                                                                   | SSR `/`, req/s, median of 5 | Lowest to highest req/s | SSR `/`, p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------------------- | --------------------------: | ----------------------: | --------------------------------: | ---------------------------------: |
| Reference: the SSR `/` build of the React table                   |                       4,155 |          4,049 to 4,317 |                              16.8 |                                  - |
| Defaults, a second build of the same app                          |                       4,124 |          3,995 to 4,224 |                              16.9 |                             -0.8 % |
| `server.requestLog: true`                                         |                       3,929 |          3,818 to 4,057 |                              17.0 |                             -5.4 % |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter |                       3,783 |          3,609 to 3,976 |                              17.6 |                             -8.9 % |

### Hamur, node preset, on Node

|                                                                   | SSR `/`, req/s, median of 5 | Lowest to highest req/s | SSR `/`, p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------------------- | --------------------------: | ----------------------: | --------------------------------: | ---------------------------------: |
| Reference: the SSR `/` build of the React table                   |                       2,181 |          2,141 to 2,319 |                              37.4 |                                  - |
| Defaults, a second build of the same app                          |                       2,279 |          1,998 to 2,310 |                              36.5 |                             +4.5 % |
| `server.requestLog: true`                                         |                       2,215 |          2,004 to 2,222 |                              36.5 |                             +1.5 % |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter |                       2,011 |          1,934 to 2,128 |                              40.5 |                             -7.8 % |

- Acceptance: the median of the defaults row sits inside the lowest to highest range of the reference row of the same run. bun preset, on Bun: defaults 4,124 req/s, reference range 4,049 to 4,317 req/s, inside; node preset, on Node: defaults 2,279 req/s, reference range 2,141 to 2,319 req/s, inside.
- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 2.76 1.79 1.03; at end: 1.15 1.38 1.11. Run on 2026-12-06. Bun 1.4.5, Node v22.23.4, Hamur at commit c1ffbeb (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Variants: four builds of `bench/hamur-react-app` per preset (`bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`), each with its own `hamur.config.ts`: `export default { framework: "react" }` for the reference and the defaults, with `server: { requestLog: true }` for the request log, and with `server: { tracing: { sample: 1, otlp: false } }` plus a server plugin that calls `server.addSpanExporter({ export: async () => {} })` for tracing. With `sample: 1` every request makes a request span and its child spans, and each ended span goes to the exporter's queue. The request log writes one line per request to the server's standard output, which the harness sends to `/dev/null`.
- Throughput: all 8 servers run at the same time. Each is warmed for 3 s on `/`, then 5 rounds run one after another (every server once per round, in a fixed order), `-z 10s -c 50` with the oha image above. Every round visits every variant, so a load spike of the host lands on all of them; the table shows the median of the 5 rounds and the lowest and highest values.
- Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise.

### Every observability run

| Server                                                                  | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----------------------------------------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Reference: the SSR `/` build of the React table, bun                    |     1 | 2.29 1.76 1.05           | 4,155 |     15.9 | 41,512 / 41,512 |
| Reference: the SSR `/` build of the React table, node                   |     1 | 2.09 1.74 1.05           | 2,141 |     37.6 | 21,365 / 21,365 |
| Defaults, a second build of the same app, bun                           |     1 | 2.01 1.73 1.05           | 4,124 |     16.6 | 41,195 / 41,195 |
| Defaults, a second build of the same app, node                          |     1 | 1.93 1.72 1.05           | 1,998 |     48.7 | 19,933 / 19,933 |
| `server.requestLog: true`, bun                                          |     1 | 1.78 1.70 1.05           | 3,818 |     16.9 | 38,145 / 38,145 |
| `server.requestLog: true`, node                                         |     1 | 1.66 1.68 1.05           | 2,004 |     39.3 | 19,993 / 19,993 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     1 | 1.56 1.65 1.05           | 3,783 |     17.6 | 37,789 / 37,789 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     1 | 1.55 1.65 1.06           | 1,934 |     41.1 | 19,293 / 19,293 |
| Reference: the SSR `/` build of the React table, bun                    |     2 | 1.46 1.63 1.06           | 4,148 |     17.6 | 41,438 / 41,438 |
| Reference: the SSR `/` build of the React table, node                   |     2 | 1.39 1.61 1.05           | 2,178 |     37.4 | 21,737 / 21,737 |
| Defaults, a second build of the same app, bun                           |     2 | 1.33 1.59 1.05           | 3,995 |     16.9 | 39,910 / 39,910 |
| Defaults, a second build of the same app, node                          |     2 | 1.28 1.57 1.05           | 2,180 |     37.3 | 21,755 / 21,755 |
| `server.requestLog: true`, bun                                          |     2 | 1.24 1.55 1.05           | 3,871 |     17.3 | 38,665 / 38,665 |
| `server.requestLog: true`, node                                         |     2 | 1.20 1.53 1.05           | 2,095 |     39.0 | 20,900 / 20,900 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     2 | 1.17 1.51 1.05           | 3,754 |     17.6 | 37,493 / 37,493 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     2 | 1.23 1.51 1.05           | 1,970 |     40.8 | 19,656 / 19,656 |
| Reference: the SSR `/` build of the React table, bun                    |     3 | 1.27 1.51 1.06           | 4,049 |     16.8 | 40,448 / 40,448 |
| Reference: the SSR `/` build of the React table, node                   |     3 | 1.23 1.49 1.06           | 2,181 |     38.4 | 21,768 / 21,768 |
| Defaults, a second build of the same app, bun                           |     3 | 1.20 1.48 1.06           | 4,214 |     15.9 | 42,104 / 42,104 |
| Defaults, a second build of the same app, node                          |     3 | 1.17 1.46 1.06           | 2,279 |     36.5 | 22,749 / 22,749 |
| `server.requestLog: true`, bun                                          |     3 | 1.14 1.45 1.06           | 3,929 |     17.8 | 39,250 / 39,250 |
| `server.requestLog: true`, node                                         |     3 | 1.27 1.46 1.07           | 2,222 |     36.2 | 22,175 / 22,175 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     3 | 1.55 1.52 1.09           | 3,956 |     17.5 | 39,523 / 39,523 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     3 | 1.62 1.53 1.10           | 2,119 |     39.2 | 21,144 / 21,144 |
| Reference: the SSR `/` build of the React table, bun                    |     4 | 1.57 1.52 1.10           | 4,249 |     17.1 | 42,450 / 42,450 |
| Reference: the SSR `/` build of the React table, node                   |     4 | 1.71 1.56 1.12           | 2,319 |     35.5 | 23,140 / 23,140 |
| Defaults, a second build of the same app, bun                           |     4 | 1.60 1.54 1.11           | 4,104 |     17.7 | 41,002 / 41,002 |
| Defaults, a second build of the same app, node                          |     4 | 1.51 1.52 1.11           | 2,291 |     36.0 | 22,870 / 22,870 |
| `server.requestLog: true`, bun                                          |     4 | 1.50 1.52 1.12           | 4,057 |     17.0 | 40,524 / 40,524 |
| `server.requestLog: true`, node                                         |     4 | 1.43 1.50 1.11           | 2,215 |     36.2 | 22,105 / 22,105 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     4 | 1.36 1.48 1.11           | 3,976 |     16.3 | 39,719 / 39,719 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     4 | 1.31 1.47 1.11           | 2,128 |     38.9 | 21,231 / 21,231 |
| Reference: the SSR `/` build of the React table, bun                    |     5 | 1.26 1.45 1.11           | 4,317 |     15.9 | 43,134 / 43,134 |
| Reference: the SSR `/` build of the React table, node                   |     5 | 1.37 1.47 1.12           | 2,312 |     35.8 | 23,072 / 23,072 |
| Defaults, a second build of the same app, bun                           |     5 | 1.31 1.45 1.12           | 4,224 |     17.4 | 42,192 / 42,192 |
| Defaults, a second build of the same app, node                          |     5 | 1.34 1.46 1.12           | 2,310 |     35.9 | 23,051 / 23,051 |
| `server.requestLog: true`, bun                                          |     5 | 1.29 1.44 1.12           | 4,034 |     17.0 | 40,298 / 40,298 |
| `server.requestLog: true`, node                                         |     5 | 1.25 1.43 1.12           | 2,217 |     36.5 | 22,125 / 22,125 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     5 | 1.21 1.41 1.11           | 3,609 |     27.1 | 36,046 / 36,046 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     5 | 1.18 1.40 1.11           | 2,011 |     40.5 | 20,063 / 20,063 |

<!-- observability:end -->

<!-- react-rounds:start -->

## React rounds

| Server                                  | SSR `/posts`, req/s, median of 5 | Lowest req/s | Highest req/s | p99 latency (ms), median |
| --------------------------------------- | -------------------------------: | -----------: | ------------: | -----------------------: |
| Astro, @astrojs/node standalone on Node |                            3,856 |        3,841 |         3,880 |                     18.1 |
| Hamur React, bun preset on Bun          |                            2,786 |        2,697 |         2,845 |                     23.3 |
| Hamur React, node preset on Node        |                            1,539 |        1,459 |         1,571 |                     60.5 |

|  Round | Astro req/s | Hamur bun req/s | Hamur node req/s | Hamur bun / Astro |
| -----: | ----------: | --------------: | ---------------: | ----------------: |
|      1 |       3,841 |           2,780 |            1,459 |             0.724 |
|      2 |       3,855 |           2,845 |            1,517 |             0.738 |
|      3 |       3,867 |           2,786 |            1,539 |             0.720 |
|      4 |       3,856 |           2,814 |            1,553 |             0.730 |
|      5 |       3,880 |           2,697 |            1,571 |             0.695 |
| Median |             |                 |                  |             0.724 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.15 1.38 1.11; at end: 1.78 1.50 1.19. Run on 2026-12-06. Bun 1.4.5, Node v22.23.4, Astro 7.3.8, Hamur at commit c1ffbeb (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Servers: the Astro app (`bench/astro-app`, `@astrojs/node` standalone on Node) and the Hamur React app (`bench/hamur-react-app`) built with `--preset bun` and `--preset node`, started the way the React table starts them. All 3 run at the same time.
- Throughput: each server is warmed for 3 s on `/posts`, then 5 rounds run one after another (every server once per round, in the order of the table), `-z 10s -c 50` with the oha above. The ratio is Hamur bun preset over Astro inside one round; the table shows the median of the 5 rounds and the lowest and highest values.
- Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise.

### Every react-rounds run

| Server                                  | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| --------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Astro, @astrojs/node standalone on Node |     1 | 1.13 1.37 1.11           | 3,841 |     18.0 | 38,364 / 38,364 |
| Hamur React, bun preset on Bun          |     1 | 1.19 1.38 1.11           | 2,780 |     24.5 | 27,753 / 27,753 |
| Hamur React, node preset on Node        |     1 | 1.23 1.38 1.12           | 1,459 |     63.1 | 14,544 / 14,544 |
| Astro, @astrojs/node standalone on Node |     2 | 1.35 1.40 1.13           | 3,855 |     20.5 | 38,510 / 38,510 |
| Hamur React, bun preset on Bun          |     2 | 1.30 1.39 1.12           | 2,845 |     22.4 | 28,399 / 28,399 |
| Hamur React, node preset on Node        |     2 | 1.33 1.39 1.13           | 1,517 |     60.5 | 15,123 / 15,123 |
| Astro, @astrojs/node standalone on Node |     3 | 1.28 1.38 1.13           | 3,867 |     18.3 | 38,630 / 38,630 |
| Hamur React, bun preset on Bun          |     3 | 1.22 1.36 1.12           | 2,786 |     23.3 | 27,816 / 27,816 |
| Hamur React, node preset on Node        |     3 | 1.26 1.36 1.13           | 1,539 |     63.8 | 15,347 / 15,347 |
| Astro, @astrojs/node standalone on Node |     4 | 1.22 1.35 1.12           | 3,856 |     18.1 | 38,523 / 38,523 |
| Hamur React, bun preset on Bun          |     4 | 1.19 1.34 1.12           | 2,814 |     23.1 | 28,094 / 28,094 |
| Hamur React, node preset on Node        |     4 | 1.60 1.43 1.15           | 1,553 |     57.9 | 15,480 / 15,480 |
| Astro, @astrojs/node standalone on Node |     5 | 1.80 1.48 1.17           | 3,880 |     17.2 | 38,763 / 38,763 |
| Hamur React, bun preset on Bun          |     5 | 1.68 1.46 1.17           | 2,697 |     23.7 | 26,923 / 26,923 |
| Hamur React, node preset on Node        |     5 | 1.58 1.45 1.17           | 1,571 |     56.1 | 15,663 / 15,663 |

<!-- react-rounds:end -->

<!-- i18n:start -->

## i18n overhead

_Failed in the run of 2026-12-06: the scenario threw before it had a table, so there are no figures. The error is in that run's log._

<!-- i18n:end -->

<!-- asynccontext:start -->

## Request context overhead

What the request context costs: the bun preset `GET /api/hello` of `bench/hamur-app` (a server route that returns `{ hello: "world" }`), built once with `server.asyncContext: true` and once with `false`. Regenerate this section alone with `bun bench/run.ts asynccontext --readme`.

|                                           | req/s, median of 7 | Lowest to highest req/s | p99 latency (ms), median | req/s against the off median |
| ----------------------------------------- | -----------------: | ----------------------: | -----------------------: | ---------------------------: |
| `server.asyncContext: true` (the default) |              6,271 |          6,009 to 6,317 |                     11.3 |                       +1.4 % |
| `server.asyncContext: false`              |              6,186 |          6,117 to 6,360 |                     11.4 |                            - |

- Verdict: the run-to-run spread is the off build's highest minus lowest run, 243 req/s; the on median is 85 req/s above the off median. The loss is inside the spread: the default stays `true`.
- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.78 1.50 1.19; at end: 3.33 2.11 1.45. Run on 2026-12-06. Bun 1.4.5, Hamur at commit c1ffbeb (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Method: both servers run at the same time (`bun .output/server/index.mjs`, `bun packages/hamur/bin/hamur.ts build . --preset bun`). Each is warmed for 3 s, then 7 rounds run one after another, each round running both builds once, `-z 10s -c 50`; odd rounds start with the on build and even rounds with the off build, so the two alternate and a load spike lands on both.

### Every request context run

| Build | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----- | ----: | ------------------------ | ----: | -------: | --------------: |
| on    |     1 | 1.96 1.54 1.20           | 6,285 |     11.4 | 62,820 / 62,820 |
| off   |     1 | 1.89 1.54 1.21           | 6,221 |     11.2 | 62,173 / 62,173 |
| on    |     2 | 1.73 1.53 1.21           | 6,271 |     11.2 | 62,682 / 62,682 |
| off   |     2 | 1.77 1.53 1.21           | 6,186 |     11.3 | 61,823 / 61,823 |
| on    |     3 | 1.76 1.54 1.22           | 6,189 |     11.2 | 61,857 / 61,857 |
| off   |     3 | 1.73 1.54 1.22           | 6,117 |     12.1 | 61,139 / 61,139 |
| on    |     4 | 1.73 1.55 1.23           | 6,009 |     12.7 | 60,055 / 60,055 |
| off   |     4 | 1.78 1.56 1.23           | 6,132 |     11.6 | 61,291 / 61,291 |
| on    |     5 | 1.77 1.57 1.24           | 6,235 |     11.7 | 62,313 / 62,313 |
| off   |     5 | 2.06 1.63 1.27           | 6,290 |     11.4 | 62,860 / 62,860 |
| on    |     6 | 2.75 1.83 1.34           | 6,294 |     11.1 | 62,903 / 62,903 |
| off   |     6 | 2.70 1.79 1.32           | 6,178 |     11.7 | 61,742 / 61,742 |
| on    |     7 | 3.97 2.13 1.45           | 6,317 |     11.3 | 63,132 / 63,132 |
| off   |     7 | 3.75 2.15 1.46           | 6,360 |     10.9 | 63,566 / 63,566 |

<!-- asynccontext:end -->

<!-- build-scale:start -->

## Build scale

What a Hamur build costs over the build floor: the same generated tree of N React components (a binary tree, every tenth with `useState` and a button) built by plain `Bun.build` and by Hamur. Regenerate this section alone with `bun bench/run.ts build-scale --readme`; `SIZES` and `RUNS` override the sizes and the number of cold runs.

| Components | Build                                                                | Cold, median of 3 (runs)  | Second run | Peak RSS | Client JS files | Client JS raw / gzip |
| ---------: | -------------------------------------------------------------------- | ------------------------- | ---------: | -------: | --------------: | -------------------- |
|      1,000 | Floor, client                                                        | 0.02 s (0.02, 0.02, 0.02) |     0.02 s |    66 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server                                             | 0.04 s (0.04, 0.04, 0.04) |     0.04 s |    83 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.04 s (0.04, 0.04, 0.04) |     0.04 s |    99 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.05 s (0.05, 0.05, 0.06) |     0.06 s |   108 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 0.35 s (0.38, 0.35, 0.35) |     0.35 s |   321 MB |               9 | 619 KB / 188 KB      |
|      1,000 | Hamur, `hamur build --preset bun`                                    | 0.45 s (0.46, 0.45, 0.45) |     0.44 s |   323 MB |               9 | 619 KB / 188 KB      |
|      1,000 | Vite 8, client (information only)                                    | 0.21 s (0.21, 0.18, 0.25) |     0.20 s |   307 MB |               1 | 363 KB / 82 KB       |
|      1,000 | Vite 8, client and `--ssr` (information only)                        | 0.32 s (0.31, 0.39, 0.32) |     0.32 s |   299 MB |               1 | 363 KB / 82 KB       |
|      5,000 | Floor, client                                                        | 0.09 s (0.09, 0.09, 0.09) |     0.09 s |   141 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server                                             | 0.16 s (0.17, 0.16, 0.16) |     0.16 s |   185 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.17 s (0.16, 0.17, 0.17) |     0.17 s |   212 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.22 s (0.22, 0.22, 0.21) |     0.22 s |   220 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 0.85 s (0.86, 0.82, 0.85) |     0.84 s |   418 MB |               9 | 1,123 KB / 245 KB    |
|      5,000 | Hamur, `hamur build --preset bun`                                    | 0.93 s (0.92, 0.93, 0.93) |     0.94 s |   422 MB |               9 | 1,123 KB / 245 KB    |
|      5,000 | Vite 8, client (information only)                                    | 0.35 s (0.47, 0.35, 0.34) |     0.35 s |   551 MB |               1 | 967 KB / 140 KB      |
|      5,000 | Vite 8, client and `--ssr` (information only)                        | 0.62 s (0.62, 0.63, 0.62) |     0.64 s |   542 MB |               1 | 967 KB / 140 KB      |
|     10,000 | Floor, client                                                        | 0.17 s (0.17, 0.17, 0.18) |     0.18 s |   238 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server                                             | 0.33 s (0.33, 0.34, 0.31) |     0.33 s |   279 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.33 s (0.35, 0.33, 0.33) |     0.33 s |   330 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.46 s (0.49, 0.43, 0.46) |     0.44 s |   331 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 1.44 s (1.47, 1.44, 1.40) |     1.43 s |   582 MB |               9 | 1,760 KB / 318 KB    |
|     10,000 | Hamur, `hamur build --preset bun`                                    | 1.55 s (1.55, 1.53, 1.55) |     1.54 s |   579 MB |               9 | 1,760 KB / 318 KB    |
|     10,000 | Vite 8, client (information only)                                    | 0.84 s (0.84, 0.67, 1.09) |     1.14 s |   857 MB |               1 | 1,729 KB / 215 KB    |
|     10,000 | Vite 8, client and `--ssr` (information only)                        | 1.98 s (1.98, 1.98, 1.10) |     1.02 s |   857 MB |               1 | 1,729 KB / 215 KB    |

### Hamur phases, in one process

The three phases of a build, timed inside one process (no prerender, no preset output).

| Components | createContext, median (runs) | buildClient, median (runs) | buildServer, median (runs) |
| ---------: | ---------------------------- | -------------------------- | -------------------------- |
|      1,000 | 0.03 s (0.03, 0.03, 0.03)    | 0.15 s (0.19, 0.15, 0.15)  | 0.17 s (0.16, 0.17, 0.17)  |
|      5,000 | 0.04 s (0.04, 0.03, 0.04)    | 0.44 s (0.46, 0.43, 0.44)  | 0.37 s (0.37, 0.36, 0.37)  |
|     10,000 | 0.04 s (0.04, 0.04, 0.04)    | 0.77 s (0.79, 0.76, 0.77)  | 0.64 s (0.64, 0.64, 0.60)  |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 3.33 2.11 1.45; at end: 2.98 2.23 1.53. Run on 2026-12-06. Bun 1.4.5, Node v22.23.4, React 19.3.1, Vite 8.3.5, Hamur at commit c1ffbeb (workspace, not published).
- Method: every cold run removes the output and cache directories first; "second run" is one more run with them left. The floor with 1 no-op `onLoad` is the reference: one plugin callback per `.tsx` file that reads the file and returns `undefined`. Peak RSS is `/usr/bin/time -f %M` where it exists (the largest of the build's processes). Client JS gzip sums each file gzipped alone. The Vite rows are information only.

over the floor at 10,000: 1.11 s (budget 1.0 s) over budget

<!-- build-scale:end -->

<!-- client-bytes:start -->

## Client bytes

Where the written client JS of a Hamur build comes from, by input. Information only: no row is a target. The floor is the same generated tree of React components built by plain `Bun.build` without Hamur. Each client is built twice, as `hamur build --preset bun` writes it and with `build.sourcemap: "external"`; each byte of a written file goes to the input whose source map segment covers it (a segment covers the bytes up to the next segment of its line), through the maps `stableChunks` composes after `minifyFile`. Glue is every byte no segment claims: the newlines, and what Bun writes between inputs (imports, exports, helpers). A row's gzip compresses that row's bytes concatenated, so the gzip rows do not add up to the gzip of the files. Each build is split in two: the entry closure, the files reached from the client entry and from the route chunk of `/` through `import-statement` edges of the client metafile (what a first load of `/` imports), and on demand, every other file (lazy route chunks, and the feature chunks a page asks for at run time). The written columns hold both; the Δ columns compare the entry closure with the floor. Regenerate this section alone with `bun bench/run.ts client-bytes --readme`; `SIZES` overrides the size of the scale app (default 1,000).

### The scale app at N = 1,000

Hamur wrote 9 client JS files (633,643 bytes raw), 4 of them in the entry closure (621,930 bytes); the floor wrote 1 (338,008 bytes), all of it its entry. The raw bytes of the rows add up to each total to the byte, for the written files and for the entry closure.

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
| Hamur runtime `src/app/link.ts`             |          3.9 |           1.6 |                  3.9 |                   1.6 |          0.0 |           0.0 |                    3.9 |                     1.6 |
| Hamur runtime `src/app/server-component.ts` |          3.7 |           1.7 |                  3.7 |                   1.7 |          0.0 |           0.0 |                    3.7 |                     1.7 |
| Hamur runtime `src/shared/route-rules.ts`   |          3.7 |           1.6 |                  3.7 |                   1.6 |          0.0 |           0.0 |                    3.7 |                     1.6 |
| Hamur runtime `src/app/router-api.ts`       |          3.2 |           1.5 |                  3.2 |                   1.5 |          0.0 |           0.0 |                    3.2 |                     1.5 |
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
| Hamur runtime `src/app/prefetch.ts`         |          2.1 |           1.1 |                  2.1 |                   1.1 |          0.0 |           0.0 |                    2.1 |                     1.1 |
| Hamur runtime `src/app/redirect.ts`         |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| Hamur runtime `src/app/search-codec.ts`     |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| Hamur runtime `src/app/url-reads.ts`        |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| other runtime modules (81)                  |         50.3 |          19.7 |                 48.0 |                  18.7 |          0.0 |           0.0 |                   48.0 |                    18.7 |
| adapter `src/boundary.ts`                   |          0.5 |           0.3 |                  0.5 |                   0.3 |          0.0 |           0.0 |                    0.5 |                     0.3 |
| adapter `src/client-component.ts`           |          5.6 |           2.5 |                  5.6 |                   2.5 |          0.0 |           0.0 |                    5.6 |                     2.5 |
| adapter `src/context.ts`                    |          3.1 |           1.4 |                  3.1 |                   1.4 |          0.0 |           0.0 |                    3.1 |                     1.4 |
| adapter `src/error-boundary.ts`             |          1.8 |           0.7 |                  1.8 |                   0.7 |          0.0 |           0.0 |                    1.8 |                     0.7 |
| adapter `src/index.ts`                      |          3.4 |           1.5 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| adapter `src/keepalive.ts`                  |          0.5 |           0.4 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| adapter `src/runtime/client.ts`             |          2.0 |           1.1 |                  2.0 |                   1.1 |          0.0 |           0.0 |                    2.0 |                     1.1 |
| adapter `src/runtime/hydration.ts`          |          0.0 |           0.0 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| app tree                                    |        125.9 |          16.0 |                125.9 |                  15.9 |        123.2 |          14.5 |                    2.7 |                     1.5 |
| glue                                        |          7.7 |           3.2 |                  7.0 |                   3.0 |          1.2 |           0.4 |                    5.8 |                     2.6 |
| **client JS, each file gzipped alone**      |    **618.8** |     **187.6** |            **607.4** |             **182.3** |    **330.1** |      **80.2** |              **277.3** |               **102.1** |

### The conformance fixtures

One row per fixture, each cell raw / gzip KB. Entry closure is the part of the written files a first load of `/` imports; the other columns split all written files. Libraries are the packages under `node_modules`; glue holds the bytes no input claims.

| Fixture            | Files |       Written | Entry closure |    Libraries | Hamur runtime |     Adapter |          App |        Glue |
| ------------------ | ----: | ------------: | ------------: | -----------: | ------------: | ----------: | -----------: | ----------: |
| conformance-html   |   251 | 515.5 / 199.6 | 410.7 / 137.7 |    0.0 / 0.0 | 319.5 / 116.6 |  23.5 / 9.0 | 119.1 / 23.7 |  53.3 / 7.7 |
| conformance-preact |   253 | 579.1 / 214.5 | 463.6 / 149.6 |   19.4 / 8.0 | 324.6 / 118.0 |  25.3 / 9.5 | 150.5 / 24.6 |  59.4 / 8.2 |
| conformance-react  |   257 | 777.2 / 276.8 | 657.9 / 209.6 | 209.7 / 66.3 | 324.8 / 118.2 | 26.4 / 10.1 | 152.7 / 24.8 |  63.6 / 9.0 |
| conformance-solid  |   254 | 664.5 / 253.9 | 529.8 / 174.7 |  87.3 / 33.0 | 324.3 / 118.0 |  26.6 / 9.9 | 159.9 / 30.6 |  66.5 / 9.9 |
| conformance-svelte |   255 | 674.2 / 257.9 | 516.7 / 168.3 |  63.3 / 23.8 | 323.8 / 118.1 | 35.0 / 13.0 | 168.9 / 33.2 | 83.1 / 12.9 |
| conformance-vue    |   258 | 709.9 / 278.7 | 541.1 / 180.6 |  87.6 / 34.1 | 327.5 / 119.1 | 35.8 / 12.7 | 187.1 / 34.3 | 72.0 / 10.7 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 2.98 2.23 1.53; at end: 3.68 2.45 1.62. Run on 2026-12-06. Bun 1.4.5, Node v22.23.4, React 19.3.1, Hamur at commit c1ffbeb (workspace, not published).

<!-- client-bytes:end -->

<!-- large-app-react:start -->

## Large app, React

_Failed in the run of 2026-12-06: the scenario threw before it had a table, so there are no figures. The error is in that run's log._

<!-- large-app-react:end -->

<!-- large-app-vue:start -->

## Large app, Vue

_Failed in the run of 2026-12-07: the scenario threw before it had a table, so there are no figures. The error is in that run's log._

<!-- large-app-vue:end -->
