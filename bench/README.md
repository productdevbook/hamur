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

`all` runs every scenario, the large app in React and then in Vue, and takes hours. The workflow `bench-readme` runs it on one machine and opens a pull request with the file; `large-app` runs the large app alone every Sunday and keeps the file as an artifact. `bench-daily` runs `frameworks` every night, commits its tables to `main` and adds the run to [hamur.dev/benchmarks](https://hamur.dev/benchmarks) (`bench/history.ts`).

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

**`bench/brotli.ts`** is a stand-alone script, not a scenario of `run.ts`: it measures `brotliCompressSync` (the call `encode.ts` makes) for HTML and JSON bodies of 10, 50 and 200 KB at brotli qualities 3 to 9 and `BROTLI_PARAM_LGWIN` 16 to 22, one child process per row, and prints CPU time per call, peak RSS and output bytes. Command: `bun bench/brotli.ts`. Run it alone on an otherwise idle machine.

<!-- frameworks:start -->

## Frameworks

Hamur is measured against Nuxt with a small Vue app and against Next.js, vinext, TanStack Start and Astro with the same small app in React. Each app has an index page with a counter, a `/posts` page that renders 20 posts from a server route, and a default layout with navigation. Regenerate this section alone with `bun bench/run.ts frameworks --readme`.

Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise. Nothing here is copied from another project's announcements; every figure comes from `bench/run.ts`.

### Results

#### Vue: Hamur and Nuxt

|                                                                              | Nuxt 4.7.1 (node) |   Hamur, bun preset, on Bun | Hamur, node preset, on Node |
| ---------------------------------------------------------------------------- | ----------------: | --------------------------: | --------------------------: |
| Install size, `node_modules` (MB)                                            |             237.8 | 18.4 (+ 30.4 linked source) | 18.4 (+ 30.4 linked source) |
| Production build, median of 3 (s)                                            |              2.40 |                        0.47 |                        0.45 |
| Cold start to first 200 on `/`, median of 3 (ms)                             |                88 |                          66 |                          86 |
| SSR `/`, req/s, median of 3                                                  |             2,901 |                       5,619 |                       3,184 |
| SSR `/`, p99 latency (ms), median of 3                                       |              33.1 |                        17.5 |                        30.6 |
| SSR `/posts`, req/s, median of 3                                             |             2,389 |                       3,977 |                       2,220 |
| SSR `/posts`, p99 latency (ms), median of 3                                  |              32.7 |                        24.6 |                        42.6 |
| Navigation to `/posts`, first visit, median of 11 (ms)                       |               192 |                         213 |                         213 |
| Navigation to `/posts`, first visit after 400 ms of hover, median of 11 (ms) |               217 |                          47 |                          47 |
| Navigation to `/posts`, second visit, median of 11 (ms)                      |               183 |                          18 |                          16 |
| Client JS for `/`, gzip (KB)                                                 |    62.2 (3 files) |            150.2 (11 files) |            150.2 (11 files) |
| Client JS for `/`, raw (KB)                                                  |             168.8 |                       399.2 |                       399.2 |

#### React: Hamur, Next.js, vinext, TanStack Start and Astro

|                                                                              | Next.js 16.5.3 (node) | vinext 1.4.9 (node) | TanStack Start 1.170.1 (node) | Astro 7.5.2 (node) |  Hamur, bun preset, on Bun | Hamur, node preset, on Node |
| ---------------------------------------------------------------------------- | --------------------: | ------------------: | ----------------------------: | -----------------: | -------------------------: | --------------------------: |
| Install size, `node_modules` (MB)                                            |                 359.0 |               149.5 |                         115.3 |              186.3 | 8.2 (+ 30.3 linked source) |  8.2 (+ 30.3 linked source) |
| Production build, median of 3 (s)                                            |                  1.25 |                2.05 |                          0.67 |               0.62 |                       0.33 |                        0.32 |
| Cold start to first 200 on `/`, median of 3 (ms)                             |                   217 |                 188 |                            68 |                 85 |                         65 |                          82 |
| SSR `/`, req/s, median of 3                                                  |                 1,081 |                 823 |                         4,975 |              4,371 |                      6,172 |                       4,013 |
| SSR `/`, p99 latency (ms), median of 3                                       |                  59.1 |               102.2 |                          13.8 |               18.0 |                       12.1 |                        27.6 |
| SSR `/posts`, req/s, median of 3                                             |                   931 |                 752 |                         3,869 |              4,893 |                      4,182 |                       2,691 |
| SSR `/posts`, p99 latency (ms), median of 3                                  |                  64.4 |               110.2 |                          18.3 |               15.8 |                       16.7 |                        37.2 |
| Navigation to `/posts`, first visit, median of 11 (ms)                       |                   190 |                 190 |                           212 |                185 |                        214 |                         213 |
| Navigation to `/posts`, first visit after 400 ms of hover, median of 11 (ms) |                   186 |                 192 |                            24 |                185 |                         46 |                          44 |
| Navigation to `/posts`, second visit, median of 11 (ms)                      |                   171 |                 180 |                            12 |                175 |                         24 |                          22 |
| Client JS for `/`, gzip (KB)                                                 |       137.1 (7 files) |     151.7 (8 files) |               108.4 (2 files) |     67.5 (3 files) |            170.1 (9 files) |             170.1 (9 files) |
| Client JS for `/`, raw (KB)                                                  |                 456.3 |               494.8 |                         338.2 |              215.3 |                      488.1 |                       488.1 |

### What ran

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.55 0.34 0.11; at end: 0.93 0.98 0.93. Run on 2026-12-22. Bun 1.5.0, Node v26.15.1, Hamur at commit 68615ace (workspace, not published).
- Versions: Nuxt 4.7.1, Vue 3.5.44, Next.js 16.5.3, vinext 1.4.9, TanStack Start 1.170.1 (with @tanstack/react-router 1.171.0, Nitro 3.0.260903-beta and Vite 8.3.5), Astro 7.5.2 (with @astrojs/node 11.2.1 and @astrojs/react 7.1.10), Vite 8.3.5 (vinext), React 19.3.1. Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`. Exact versions of every opponent package are pinned in `bench/package.json`.
- Every app is installed with `bun install` into a fresh copy under `bench/.work/` (the copy gets a `package.json` built from `bench/package.json`). Nuxt depends on `nuxt` and `vue`; Next.js on `next`, `react` and `react-dom`; vinext on `vinext`, `vite`, `@vitejs/plugin-react`, `@vitejs/plugin-rsc`, `react-server-dom-webpack`, `react` and `react-dom` (the packages vinext's README lists for the App Router; `next` is not installed); TanStack Start on `@tanstack/react-start`, `@tanstack/react-router`, `nitro`, `vite`, `@vitejs/plugin-react`, `react` and `react-dom` (the packages its Vite setup and its deployment guide list for a Node server); Astro on `astro`, `@astrojs/node`, `@astrojs/react`, `react` and `react-dom`. The Hamur Vue app depends on `vue`, the Hamur React app on `react` and `react-dom`; both get `hamur` and the adapters symlinked from the workspace with `linkPackages` (`tests/utils/app.ts`), so their source size is listed next to the install size instead of inside it.
- The Hamur React copy is installed with `react` and `react-dom` so the install size counts them, and then those two folders are replaced by the workspace's copies, so the adapter and the app share one React instance at run time.
- Install size is `du -sk node_modules` straight after the install (symlinks not followed).
- Build: Nuxt `node node_modules/nuxt/bin/nuxt.mjs build` (node preset, telemetry off); Next.js `node node_modules/next/dist/bin/next build` (Turbopack, the default of this version; telemetry off); vinext `node node_modules/vite/bin/vite.js build` (what `vinext build` aliases); TanStack Start the same `vite build` with `tanstackStart()`, `nitro()` and `viteReact()` in `vite.config.mjs`, which writes `.output/`; Astro `node node_modules/astro/bin/astro.mjs build` (telemetry off through `ASTRO_TELEMETRY_DISABLED`), which writes `dist/`; Hamur `bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`. Each build starts from a clean tree (no `.nuxt`, `.next`, `dist`, `.hamur`, `.output`). Median of 3.
- Cold start: wall time from spawning the production server until the first `GET /` returns 200 (polled every 2 ms, full body read). Median of 3 fresh processes. Nuxt runs `node .output/server/index.mjs`, Hamur's bun preset `bun .output-bun/server/index.mjs` and its node preset `node .output-node/server/index.mjs`, Next.js `node node_modules/next/dist/bin/next start -p <port> -H 127.0.0.1`, vinext `node node_modules/vinext/dist/cli.js start --port <port> --hostname 127.0.0.1`, TanStack Start `node .output/server/index.mjs` (the Nitro server its deployment guide gives for Node), Astro `node dist/server/entry.mjs` (the standalone server of `@astrojs/node`, host and port from `HOST` and `PORT`).
- Next.js and vinext pages carry `export const dynamic = "force-dynamic"`: without it Next.js prerenders both pages at build time and the benchmark would measure static files, not SSR. `/posts` calls the `GET` handler of the app's own `app/api/posts/route.js` in process, the way `useFetch` in Nuxt reaches its server route and a `read` in Hamur calls its handler, without leaving the process. Next.js and vinext are server components; only the counter and the layout header are client components.
- TanStack Start renders every request on the server (its default `ssr: true`; nothing is prerendered and no route sets `ssr: false`); the harness checks that `/posts` answers with `Post 20` in the HTML. `/posts` has a route loader that calls a `createServerFn` whose handler calls the `GET` handler in `src/posts.js`; the same handler also backs the server route `/api/posts` (`createFileRoute` with `server.handlers`). TanStack Start's own build has no production server: its deployment guide uses Nitro for Node, so the app runs on the Nitro node server (`nitro` with the `nitro/vite` plugin), the server Nuxt also builds on. All components are client-hydrated React (no server components), so its client JS includes React, TanStack Router and the Start client; the `/posts` data is also serialised into the HTML for hydration. `nitro` is pinned to its newest `latest` release, a beta older than two weeks; the guide names a nightly build.
- Astro runs with `output: "server"` and `@astrojs/node` in `standalone` mode, so every request is rendered on the server (nothing is prerendered); the harness checks that `/posts` answers with `<h2>Post 20</h2>` in the HTML. `src/pages/posts.astro` calls the `GET` handler of the app's own endpoint `src/pages/api/posts.js` in process. The layout and the navigation are plain `.astro` markup and send no JavaScript. Client JS counts the island's `component-url` and `renderer-url` from the `<astro-island>` tag and the modules they import statically; Astro's own island bootstrap is an inline `<script>`, which the rule leaves out (about 2 KB gzipped). **Astro hydrates islands only**: the counter on `/` is the one React island (`client:load`), so its client JS is React plus that counter and is not comparable one to one with the full-hydration frameworks above, which also ship their router and hydrate the layout header; the other React apps additionally hydrate a layout counter that the Astro app does not have.
- Navigation: Chrome (`BUN_CHROME_PATH`) driven over the DevTools protocol with the repository's own browser driver, on a phone profile only: CPU throttled 4x, 150 ms latency, 204800 B/s down and 96000 B/s up. The figure is the time from the click on the `Posts` link in the layout's navigation to the painted `/posts`: a `MutationObserver` is armed before the click and waits for the heading and all 20 posts, then `requestAnimationFrame` and a `MessageChannel` task close the interval. Three figures, each the median of 11 rounds: the first visit by a click without hover (the click is made in script, so no pointer ever rests on the link), the first visit after the pointer rested 400 ms on the link, and the second visit by a click after going back home. Every server has a browser context of its own in every round (nothing cached or shared between rounds), rounds visit the servers in turn, and one warm-up round is dropped. All servers run during this part and no `oha` does. **Astro loads a new document on every click**, so its figures are a full page load, measured across the two documents on the wall clock (`performance.timeOrigin + performance.now()`) and comparable with the others, which swap the page inside one document. **Prefetch is as each framework's own project starter sets it**: TanStack Start loads the page when the pointer rests on a link (`defaultPreload: "intent"`, `defaultPreloadStaleTime: 0`, from its project generator), Hamur does so by default, and Astro's prefetch is off until a project turns it on. Limits: one small app, the server on `localhost` (the throttle adds the latency and the bandwidth), and no server compresses unless it does by itself.
- Throughput: `docker run --rm --network host ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f -z 10s -c 50 --no-tui` against `127.0.0.1`, after a 3 s warm-up on the same route and the same process. Three runs per route and server; the table shows the median req/s and the median p99. The last table lists how many responses were 200. oha sends no `Accept-Encoding`, so no server compresses. oha runs on the same host as the server, so both compete for CPU.
- Client JS: the `src` of every `<script>` (except `nomodule` ones, which modern browsers skip) and the `href` of every `<link rel="modulepreload">` and `<link rel="preload" as="script">` in the HTML served for `/`, each fetched once and gzipped at level 6. Inline scripts, JSON and flight payload scripts and `prefetch` links are not counted.

### Every throughput run

| Server                                  | Route    | Run | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| --------------------------------------- | -------- | --: | ------------------------ | ----: | -------: | --------------: |
| Nuxt, node (default preset)             | `/`      |   1 | 1.40 0.45 0.16           | 2,877 |     33.1 | 28,726 / 28,726 |
| Nuxt, node (default preset)             | `/`      |   2 | 1.42 0.49 0.18           | 2,901 |     33.1 | 28,968 / 28,968 |
| Nuxt, node (default preset)             | `/`      |   3 | 1.51 0.54 0.20           | 3,065 |     31.2 | 30,606 / 30,606 |
| Nuxt, node (default preset)             | `/posts` |   1 | 1.54 0.59 0.22           | 2,204 |     39.2 | 22,000 / 22,000 |
| Nuxt, node (default preset)             | `/posts` |   2 | 1.46 0.61 0.23           | 2,389 |     32.3 | 23,846 / 23,846 |
| Nuxt, node (default preset)             | `/posts` |   3 | 1.55 0.65 0.25           | 2,389 |     32.7 | 23,841 / 23,841 |
| Hamur, bun preset on Bun                | `/`      |   1 | 1.43 0.67 0.26           | 5,686 |     17.3 | 56,825 / 56,825 |
| Hamur, bun preset on Bun                | `/`      |   2 | 1.36 0.68 0.27           | 5,594 |     17.6 | 55,901 / 55,901 |
| Hamur, bun preset on Bun                | `/`      |   3 | 1.31 0.69 0.28           | 5,619 |     17.5 | 56,148 / 56,148 |
| Hamur, bun preset on Bun                | `/posts` |   1 | 1.34 0.72 0.29           | 4,000 |     24.3 | 39,955 / 39,955 |
| Hamur, bun preset on Bun                | `/posts` |   2 | 1.53 0.78 0.32           | 3,977 |     24.6 | 39,729 / 39,729 |
| Hamur, bun preset on Bun                | `/posts` |   3 | 1.96 0.90 0.36           | 3,949 |     24.7 | 39,451 / 39,451 |
| Hamur, node preset on Node              | `/`      |   1 | 1.89 0.94 0.38           | 3,035 |     32.1 | 30,304 / 30,304 |
| Hamur, node preset on Node              | `/`      |   2 | 1.75 0.94 0.39           | 3,189 |     30.6 | 31,845 / 31,845 |
| Hamur, node preset on Node              | `/`      |   3 | 1.72 0.96 0.40           | 3,184 |     30.2 | 31,796 / 31,796 |
| Hamur, node preset on Node              | `/posts` |   1 | 1.56 0.97 0.41           | 2,081 |     45.5 | 20,760 / 20,760 |
| Hamur, node preset on Node              | `/posts` |   2 | 1.47 0.97 0.42           | 2,220 |     42.6 | 22,148 / 22,148 |
| Hamur, node preset on Node              | `/posts` |   3 | 1.40 0.97 0.43           | 2,239 |     41.9 | 22,347 / 22,347 |
| Next.js, next start on Node             | `/`      |   1 | 1.31 0.97 0.44           | 1,028 |     64.3 | 10,229 / 10,229 |
| Next.js, next start on Node             | `/`      |   2 | 1.26 0.97 0.44           | 1,081 |     56.6 | 10,765 / 10,765 |
| Next.js, next start on Node             | `/`      |   3 | 1.30 0.99 0.46           | 1,103 |     59.1 | 10,985 / 10,985 |
| Next.js, next start on Node             | `/posts` |   1 | 1.30 1.01 0.47           |   757 |    137.8 |   7,519 / 7,519 |
| Next.js, next start on Node             | `/posts` |   2 | 1.33 1.03 0.48           |   931 |     64.4 |   9,266 / 9,266 |
| Next.js, next start on Node             | `/posts` |   3 | 1.28 1.02 0.49           |   947 |     63.6 |   9,421 / 9,421 |
| vinext, vinext start on Node            | `/`      |   1 | 1.22 1.02 0.50           |   795 |    106.8 |   7,899 / 7,899 |
| vinext, vinext start on Node            | `/`      |   2 | 1.33 1.05 0.51           |   823 |    102.2 |   8,184 / 8,184 |
| vinext, vinext start on Node            | `/`      |   3 | 1.36 1.07 0.52           |   860 |     96.8 |   8,555 / 8,555 |
| vinext, vinext start on Node            | `/posts` |   1 | 1.55 1.13 0.55           |   752 |    108.6 |   7,474 / 7,474 |
| vinext, vinext start on Node            | `/posts` |   2 | 1.84 1.21 0.59           |   752 |    112.1 |   7,470 / 7,470 |
| vinext, vinext start on Node            | `/posts` |   3 | 1.71 1.20 0.59           |   748 |    110.2 |   7,431 / 7,431 |
| TanStack Start, Nitro server on Node    | `/`      |   1 | 2.14 1.32 0.64           | 4,771 |     14.8 | 47,666 / 47,666 |
| TanStack Start, Nitro server on Node    | `/`      |   2 | 1.96 1.31 0.65           | 4,975 |     13.8 | 49,712 / 49,712 |
| TanStack Start, Nitro server on Node    | `/`      |   3 | 1.97 1.34 0.66           | 4,980 |     13.6 | 49,757 / 49,757 |
| TanStack Start, Nitro server on Node    | `/posts` |   1 | 1.82 1.32 0.66           | 3,831 |     18.3 | 38,269 / 38,269 |
| TanStack Start, Nitro server on Node    | `/posts` |   2 | 2.14 1.41 0.70           | 3,869 |     17.8 | 38,647 / 38,647 |
| TanStack Start, Nitro server on Node    | `/posts` |   3 | 2.09 1.44 0.72           | 3,877 |     18.4 | 38,724 / 38,724 |
| Astro, @astrojs/node standalone on Node | `/`      |   1 | 1.93 1.43 0.73           | 4,320 |     18.5 | 43,158 / 43,158 |
| Astro, @astrojs/node standalone on Node | `/`      |   2 | 1.78 1.41 0.73           | 4,371 |     18.0 | 43,671 / 43,671 |
| Astro, @astrojs/node standalone on Node | `/`      |   3 | 1.61 1.39 0.74           | 4,397 |     16.9 | 43,932 / 43,932 |
| Astro, @astrojs/node standalone on Node | `/posts` |   1 | 1.89 1.46 0.77           | 4,869 |     16.4 | 48,657 / 48,657 |
| Astro, @astrojs/node standalone on Node | `/posts` |   2 | 1.82 1.46 0.77           | 5,015 |     15.2 | 50,113 / 50,113 |
| Astro, @astrojs/node standalone on Node | `/posts` |   3 | 1.70 1.44 0.78           | 4,893 |     15.8 | 48,891 / 48,891 |
| Hamur React, bun preset on Bun          | `/`      |   1 | 1.46 1.41 0.78           | 6,267 |     12.0 | 62,636 / 62,636 |
| Hamur React, bun preset on Bun          | `/`      |   2 | 1.39 1.39 0.78           | 6,172 |     14.1 | 61,679 / 61,679 |
| Hamur React, bun preset on Bun          | `/`      |   3 | 1.33 1.38 0.78           | 6,130 |     12.1 | 61,263 / 61,263 |
| Hamur React, bun preset on Bun          | `/posts` |   1 | 1.26 1.36 0.79           | 4,182 |     15.9 | 41,774 / 41,774 |
| Hamur React, bun preset on Bun          | `/posts` |   2 | 1.22 1.35 0.79           | 4,192 |     16.7 | 41,876 / 41,876 |
| Hamur React, bun preset on Bun          | `/posts` |   3 | 1.19 1.34 0.79           | 4,145 |     17.2 | 41,419 / 41,419 |
| Hamur React, node preset on Node        | `/`      |   1 | 1.29 1.35 0.81           | 3,844 |     28.8 | 38,396 / 38,396 |
| Hamur React, node preset on Node        | `/`      |   2 | 1.57 1.41 0.83           | 4,013 |     27.6 | 40,083 / 40,083 |
| Hamur React, node preset on Node        | `/`      |   3 | 1.80 1.46 0.85           | 4,084 |     27.2 | 40,800 / 40,800 |
| Hamur React, node preset on Node        | `/posts` |   1 | 1.63 1.44 0.86           | 2,539 |     39.1 | 25,351 / 25,351 |
| Hamur React, node preset on Node        | `/posts` |   2 | 1.61 1.44 0.86           | 2,704 |     37.1 | 26,994 / 26,994 |
| Hamur React, node preset on Node        | `/posts` |   3 | 1.84 1.49 0.89           | 2,691 |     37.2 | 26,863 / 26,863 |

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
| Cached query, req/s against `/api/posts`                                            |   ≥ 85 % | 214.4 % (rounds: 188.2, 224.4, 214.4) | within     |
| Cache miss of the 3 KB document (parse, validate, limits), median of 1000 on Bun    | ≤ 0.3 ms |                              0.307 ms | **missed** |
| First GraphQL request after start, over the cold start without GraphQL, median of 7 |  ≤ 15 ms |                               -3.0 ms | within     |

### Cached query: Hamur and graphql-yoga

|                                                             | Hamur `/api/posts` | Hamur GraphQL | graphql-yoga GraphQL |
| ----------------------------------------------------------- | -----------------: | ------------: | -------------------: |
| req/s, median of 3                                          |              5,979 |        11,868 |                7,842 |
| p99 latency (ms), median of 3                               |               12.2 |           9.4 |                 12.3 |
| req/s as % of `/api/posts` (median of the per-round ratios) |                100 |         214.4 |                130.9 |

### Server size and start

|                                                                                         | `.output/server` gzip, without source maps (KB) | Raw (KB) | Files | Over the app without GraphQL, gzip (KB) | Same, source maps counted (KB) |
| --------------------------------------------------------------------------------------- | ----------------------------------------------: | -------: | ----: | --------------------------------------: | -----------------------------: |
| Without GraphQL (`server.graphql: false`, `server/graphql/` and `app/graphql/` removed) |                                           230.0 |    743.5 |     6 |                                       - |                              - |
| `documents: "any"`, introspection off                                                   |                                           257.2 |    854.2 |     8 |                                    27.2 |                           95.3 |
| `documents: "any"`, introspection on                                                    |                                           259.7 |    863.6 |     8 |                                    29.8 |                          103.0 |
| `documents: "trusted"`, introspection off                                               |                                           243.1 |    791.5 |     8 |                                    13.2 |                           57.1 |
| `documents: "trusted"`, introspection on                                                |                                           245.8 |    800.9 |     8 |                                    15.8 |                           64.6 |

|                                                                       | Median of 7 (ms) | Runs (ms)                         |
| --------------------------------------------------------------------- | ---------------: | --------------------------------- |
| Cold start without GraphQL, spawn to first 200 on `/`                 |               50 | 50, 53, 53, 49, 50, 50, 51        |
| Cold start with GraphQL, spawn to first 200 from the GraphQL endpoint |               47 | 44, 48, 47, 48, 49, 46, 46        |
| First GraphQL request alone, after `/` already answered               |              5.4 | 6.0, 5.3, 5.3, 5.4, 5.5, 5.4, 5.4 |

### How the GraphQL numbers were taken

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.43 1.50 0.90; at end: 1.52 1.54 0.99. Run on 2026-12-07. Bun 1.4.5, graphql-yoga 6.0.1, graphql 17.0.2, Hamur at commit f4dcc26 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Size: each variant is a copy of `bench/hamur-graphql-app` built with `bun packages/hamur/bin/hamur.ts build . --preset bun`; the number is the sum of every file under `.output/server` except the `.map` source maps (they are not code that runs), each gzipped alone at level 6 (the rule the client JS numbers use), minus the same sum for the app built with `server.graphql: false` and `server/graphql/` and `app/graphql/` removed. The last column of the size table counts the source maps as well, for the reading of the rule that includes them; a run of this step after the `bun` preset began writing them without sources (the default of `build.sourcemap`) holds the mappings only in that column. A KB is 1024 bytes. `server/api/posts.get.ts` and `server/utils/data.ts` stay in all builds.
- Throughput: the Hamur app (bun preset, `documents: "any"`, introspection off) and graphql-yoga (`bun server.ts`, `createYoga` with `graphiql: false` and `logging: false`, endpoint `/api/graphql`) run on Bun at the same time; both are warmed for 3 s. Then, 3 rounds, each round runs `/api/posts`, the Hamur GraphQL POST and the yoga GraphQL POST one after another with the settings of the tables above (`-z 10s -c 50`; the POST adds `-m POST -T application/json -d '{"query":"query Posts {\n  posts(first: 20) {\n    id\n    title\n    author {\n      name\n    }\n  }\n}"}'`), so the three members of a round share one load window. The ratio is taken inside each round and the table shows the median of the 3 ratios. The query is sent as a `query` string, so after the first request it is served from the document cache.
- Cache miss: in one Bun process, `parse` (with `limits.tokens`), `validate` (suggestions off, introspection off), `checkStaticLimits` (depth, aliases) and `checkCost` of the default limits, on the schema loaded with `loadSchema` from the compact schema `buildSchema` returns, for `bench/graphql-miss.graphql` (3,002 bytes, 29 aliases, 2 fragments). 200 runs warm up, then 1000 are timed one by one with `performance.now()`; the median is shown, the 95th percentile was 0.568 ms and the slowest 8.213 ms.
- First request: the cold start with GraphQL is the wall time from spawning `bun .output/server/index.mjs` until the first `POST /api/graphql` answers 200 with the posts (polled every 2 ms); the one without GraphQL is the time until the first `GET /` answers 200, as in the cold start rows above. The difference of the two medians is the budget figure. The last row is the latency of the first GraphQL POST on a server that already answered `GET /`.
- Every figure here moves with machine load, the cache-miss time and the req/s ratio most. Read a result within 10 % of its budget as undecided until it is repeated on a quiet machine; a result far past a budget is a miss at any load.
- graphql-yoga runs on Bun through `Bun.serve({ fetch: yoga })`, as its documentation recommends for Bun. It keeps its defaults (parser and validation caches, introspection allowed); only the GraphiQL page and its logger are off.

### Every GraphQL throughput run

| Server           | Round | Load before (1/5/15 min) |  req/s | p99 (ms) |       200 / total |
| ---------------- | ----: | ------------------------ | -----: | -------: | ----------------: |
| hamur /api/posts |     1 | 1.49 1.51 0.91           |  6,305 |     11.2 |   63,014 / 63,014 |
| hamur graphql    |     1 | 1.42 1.49 0.91           | 11,868 |     12.1 | 118,656 / 118,656 |
| yoga graphql     |     1 | 1.51 1.51 0.93           |  8,252 |     11.8 |   82,491 / 82,491 |
| hamur /api/posts |     2 | 1.51 1.51 0.93           |  5,979 |     12.2 |   59,755 / 59,755 |
| hamur graphql    |     2 | 1.81 1.57 0.96           | 13,419 |      7.2 | 134,164 / 134,164 |
| yoga graphql     |     2 | 1.71 1.56 0.97           |  7,842 |     12.3 |   78,382 / 78,382 |
| hamur /api/posts |     3 | 1.68 1.56 0.97           |  4,864 |     18.8 |   48,596 / 48,596 |
| hamur graphql    |     3 | 1.72 1.57 0.98           | 10,425 |      9.4 | 104,231 / 104,231 |
| yoga graphql     |     3 | 1.61 1.55 0.99           |  5,278 |     18.1 |   52,812 / 52,812 |

<!-- graphql:end -->

<!-- observability:start -->

## Observability overhead

What the observability features cost on the React app of the tables above (`bench/hamur-react-app`), `GET /` rendered on the server. The defaults row is the build with no `server` key: the logger is on and the rest is off. It is a second build of the same app next to the reference row, which is the same app again, so the gap between those two rows is the run-to-run noise of this run. Regenerate this section alone with `bun bench/run.ts observability --readme`.

### Hamur, bun preset, on Bun

|                                                                   | SSR `/`, req/s, median of 5 | Lowest to highest req/s | SSR `/`, p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------------------- | --------------------------: | ----------------------: | --------------------------------: | ---------------------------------: |
| Reference: the SSR `/` build of the React table                   |                       4,013 |          3,594 to 4,189 |                              17.4 |                                  - |
| Defaults, a second build of the same app                          |                       3,952 |          3,610 to 4,087 |                              19.3 |                             -1.5 % |
| `server.requestLog: true`                                         |                       3,987 |          3,779 to 4,058 |                              17.7 |                             -0.6 % |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter |                       3,782 |          3,570 to 3,934 |                              17.7 |                             -5.7 % |

### Hamur, node preset, on Node

|                                                                   | SSR `/`, req/s, median of 5 | Lowest to highest req/s | SSR `/`, p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------------------- | --------------------------: | ----------------------: | --------------------------------: | ---------------------------------: |
| Reference: the SSR `/` build of the React table                   |                       2,071 |          1,810 to 2,250 |                              40.6 |                                  - |
| Defaults, a second build of the same app                          |                       2,164 |          1,898 to 2,308 |                              39.5 |                             +4.5 % |
| `server.requestLog: true`                                         |                       2,048 |          2,020 to 2,150 |                              40.3 |                             -1.1 % |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter |                       2,012 |          1,774 to 2,075 |                              40.3 |                             -2.8 % |

- Acceptance: the median of the defaults row sits inside the lowest to highest range of the reference row of the same run. bun preset, on Bun: defaults 3,952 req/s, reference range 3,594 to 4,189 req/s, inside; node preset, on Node: defaults 2,164 req/s, reference range 1,810 to 2,250 req/s, inside.
- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.52 1.54 0.99; at end: 1.45 1.52 1.19. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, Hamur at commit f4dcc26 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Variants: four builds of `bench/hamur-react-app` per preset (`bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`), each with its own `hamur.config.ts`: `export default { framework: "react" }` for the reference and the defaults, with `server: { requestLog: true }` for the request log, and with `server: { tracing: { sample: 1, otlp: false } }` plus a server plugin that calls `server.addSpanExporter({ export: async () => {} })` for tracing. With `sample: 1` every request makes a request span and its child spans, and each ended span goes to the exporter's queue. The request log writes one line per request to the server's standard output, which the harness sends to `/dev/null`.
- Throughput: all 8 servers run at the same time. Each is warmed for 3 s on `/`, then 5 rounds run one after another (every server once per round, in a fixed order), `-z 10s -c 50` with the oha image above. Every round visits every variant, so a load spike of the host lands on all of them; the table shows the median of the 5 rounds and the lowest and highest values.
- Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise.

### Every observability run

| Server                                                                  | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----------------------------------------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Reference: the SSR `/` build of the React table, bun                    |     1 | 2.01 1.65 1.04           | 3,702 |     17.9 | 36,977 / 36,977 |
| Reference: the SSR `/` build of the React table, node                   |     1 | 1.85 1.62 1.04           | 1,810 |     46.9 | 18,055 / 18,055 |
| Defaults, a second build of the same app, bun                           |     1 | 1.72 1.60 1.04           | 3,652 |     20.3 | 36,478 / 36,478 |
| Defaults, a second build of the same app, node                          |     1 | 1.61 1.58 1.04           | 1,898 |     43.5 | 18,937 / 18,937 |
| `server.requestLog: true`, bun                                          |     1 | 1.52 1.56 1.04           | 3,987 |     16.4 | 39,830 / 39,830 |
| `server.requestLog: true`, node                                         |     1 | 1.51 1.56 1.04           | 2,070 |     38.2 | 20,658 / 20,658 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     1 | 1.43 1.54 1.04           | 3,934 |     16.6 | 39,291 / 39,291 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     1 | 1.44 1.54 1.05           | 1,987 |     40.3 | 19,818 / 19,818 |
| Reference: the SSR `/` build of the React table, bun                    |     2 | 1.37 1.52 1.05           | 4,168 |     16.6 | 41,643 / 41,643 |
| Reference: the SSR `/` build of the React table, node                   |     2 | 1.39 1.52 1.05           | 2,246 |     37.7 | 22,416 / 22,416 |
| Defaults, a second build of the same app, bun                           |     2 | 1.33 1.51 1.05           | 4,087 |     16.4 | 40,836 / 40,836 |
| Defaults, a second build of the same app, node                          |     2 | 1.36 1.50 1.05           | 2,308 |     36.0 | 23,034 / 23,034 |
| `server.requestLog: true`, bun                                          |     2 | 1.30 1.49 1.05           | 4,058 |     16.8 | 40,542 / 40,542 |
| `server.requestLog: true`, node                                         |     2 | 1.42 1.51 1.06           | 2,150 |     37.3 | 21,453 / 21,453 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     2 | 1.65 1.55 1.09           | 3,881 |     17.7 | 38,775 / 38,775 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     2 | 1.55 1.54 1.08           | 2,075 |     39.7 | 20,705 / 20,705 |
| Reference: the SSR `/` build of the React table, bun                    |     3 | 1.76 1.58 1.10           | 4,189 |     17.2 | 41,846 / 41,846 |
| Reference: the SSR `/` build of the React table, node                   |     3 | 1.86 1.61 1.12           | 2,250 |     37.3 | 22,452 / 22,452 |
| Defaults, a second build of the same app, bun                           |     3 | 1.75 1.60 1.12           | 4,061 |     18.1 | 40,574 / 40,574 |
| Defaults, a second build of the same app, node                          |     3 | 1.63 1.58 1.12           | 2,164 |     39.5 | 21,593 / 21,593 |
| `server.requestLog: true`, bun                                          |     3 | 1.54 1.56 1.12           | 3,838 |     19.6 | 38,337 / 38,337 |
| `server.requestLog: true`, node                                         |     3 | 1.60 1.57 1.13           | 2,020 |     40.3 | 20,148 / 20,148 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     3 | 1.58 1.57 1.13           | 3,570 |     19.9 | 35,657 / 35,657 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     3 | 1.57 1.57 1.14           | 1,774 |     48.1 | 17,697 / 17,697 |
| Reference: the SSR `/` build of the React table, bun                    |     4 | 1.49 1.55 1.13           | 3,594 |     20.3 | 35,904 / 35,904 |
| Reference: the SSR `/` build of the React table, node                   |     4 | 1.73 1.60 1.15           | 1,845 |     50.5 | 18,402 / 18,402 |
| Defaults, a second build of the same app, bun                           |     4 | 1.62 1.58 1.15           | 3,610 |     19.4 | 36,062 / 36,062 |
| Defaults, a second build of the same app, node                          |     4 | 1.52 1.56 1.15           | 1,939 |     43.4 | 19,348 / 19,348 |
| `server.requestLog: true`, bun                                          |     4 | 1.44 1.54 1.15           | 3,779 |     20.9 | 37,751 / 37,751 |
| `server.requestLog: true`, node                                         |     4 | 1.37 1.52 1.15           | 2,047 |     40.4 | 20,429 / 20,429 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     4 | 1.61 1.57 1.17           | 3,769 |     18.9 | 37,645 / 37,645 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     4 | 1.60 1.57 1.17           | 2,044 |     39.2 | 20,399 / 20,399 |
| Reference: the SSR `/` build of the React table, bun                    |     5 | 1.51 1.55 1.17           | 4,013 |     17.4 | 40,085 / 40,085 |
| Reference: the SSR `/` build of the React table, node                   |     5 | 1.50 1.55 1.17           | 2,071 |     40.6 | 20,663 / 20,663 |
| Defaults, a second build of the same app, bun                           |     5 | 1.50 1.55 1.18           | 3,952 |     19.3 | 39,475 / 39,475 |
| Defaults, a second build of the same app, node                          |     5 | 1.50 1.55 1.18           | 2,289 |     36.8 | 22,841 / 22,841 |
| `server.requestLog: true`, bun                                          |     5 | 1.51 1.55 1.18           | 3,995 |     17.7 | 39,909 / 39,909 |
| `server.requestLog: true`, node                                         |     5 | 1.51 1.54 1.19           | 2,048 |     42.2 | 20,433 / 20,433 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, bun  |     5 | 1.43 1.53 1.19           | 3,782 |     17.6 | 37,779 / 37,779 |
| `server.tracing: { sample: 1, otlp: false }` and a no-op exporter, node |     5 | 1.44 1.53 1.19           | 2,012 |     40.8 | 20,074 / 20,074 |

<!-- observability:end -->

<!-- react-rounds:start -->

## React rounds

| Server                                  | SSR `/posts`, req/s, median of 5 | Lowest req/s | Highest req/s | p99 latency (ms), median |
| --------------------------------------- | -------------------------------: | -----------: | ------------: | -----------------------: |
| Astro, @astrojs/node standalone on Node |                            3,705 |        3,536 |         3,811 |                     19.8 |
| Hamur React, bun preset on Bun          |                            2,584 |        1,991 |         2,713 |                     25.9 |
| Hamur React, node preset on Node        |                            1,488 |        1,328 |         1,530 |                     56.9 |

|  Round | Astro req/s | Hamur bun req/s | Hamur node req/s | Hamur bun / Astro |
| -----: | ----------: | --------------: | ---------------: | ----------------: |
|      1 |       3,786 |           2,584 |            1,328 |             0.682 |
|      2 |       3,536 |           2,608 |            1,453 |             0.737 |
|      3 |       3,692 |           1,991 |            1,488 |             0.539 |
|      4 |       3,811 |           2,713 |            1,530 |             0.712 |
|      5 |       3,705 |           2,571 |            1,530 |             0.694 |
| Median |             |                 |                  |             0.694 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.45 1.52 1.19; at end: 1.11 1.34 1.17. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, Astro 7.3.8, Hamur at commit f4dcc26 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Servers: the Astro app (`bench/astro-app`, `@astrojs/node` standalone on Node) and the Hamur React app (`bench/hamur-react-app`) built with `--preset bun` and `--preset node`, started the way the React table starts them. All 3 run at the same time.
- Throughput: each server is warmed for 3 s on `/posts`, then 5 rounds run one after another (every server once per round, in the order of the table), `-z 10s -c 50` with the oha above. The ratio is Hamur bun preset over Astro inside one round; the table shows the median of the 5 rounds and the lowest and highest values.
- Read the figures as relative: `oha` and the server share one machine, a figure moves with its load (recorded before every run), and a difference inside a row's own range is noise.

### Every react-rounds run

| Server                                  | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| --------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Astro, @astrojs/node standalone on Node |     1 | 1.35 1.50 1.19           | 3,786 |     17.6 | 37,824 / 37,824 |
| Hamur React, bun preset on Bun          |     1 | 1.30 1.48 1.18           | 2,584 |     25.9 | 25,794 / 25,794 |
| Hamur React, node preset on Node        |     1 | 1.25 1.47 1.18           | 1,328 |     67.5 | 13,233 / 13,233 |
| Astro, @astrojs/node standalone on Node |     2 | 1.21 1.45 1.18           | 3,536 |     20.9 | 35,314 / 35,314 |
| Hamur React, bun preset on Bun          |     2 | 1.18 1.43 1.18           | 2,608 |     25.1 | 26,032 / 26,032 |
| Hamur React, node preset on Node        |     2 | 1.15 1.42 1.18           | 1,453 |     63.6 | 14,482 / 14,482 |
| Astro, @astrojs/node standalone on Node |     3 | 1.21 1.42 1.18           | 3,692 |     21.0 | 36,878 / 36,878 |
| Hamur React, bun preset on Bun          |     3 | 1.18 1.41 1.18           | 1,991 |     43.4 | 19,860 / 19,860 |
| Hamur React, node preset on Node        |     3 | 1.15 1.40 1.18           | 1,488 |     56.9 | 14,828 / 14,828 |
| Astro, @astrojs/node standalone on Node |     4 | 1.20 1.40 1.18           | 3,811 |     18.4 | 38,061 / 38,061 |
| Hamur React, bun preset on Bun          |     4 | 1.25 1.40 1.18           | 2,713 |     24.0 | 27,088 / 27,088 |
| Hamur React, node preset on Node        |     4 | 1.21 1.39 1.18           | 1,530 |     56.4 | 15,256 / 15,256 |
| Astro, @astrojs/node standalone on Node |     5 | 1.18 1.38 1.18           | 3,705 |     19.8 | 37,010 / 37,010 |
| Hamur React, bun preset on Bun          |     5 | 1.15 1.36 1.18           | 2,571 |     27.6 | 25,667 / 25,667 |
| Hamur React, node preset on Node        |     5 | 1.13 1.35 1.18           | 1,530 |     56.7 | 15,255 / 15,255 |

<!-- react-rounds:end -->

<!-- i18n:start -->

## i18n overhead

What `@hamur/i18n` costs on the React app of the tables above (`bench/hamur-react-app`): `/posts` without the module against `/fr/posts` with it, both rendered on the server, and the client bytes of the localized page with 2 and with 6 locales. The numbers are information only; no target is set and nothing in the code was changed for them. A difference beyond the lowest to highest range is explained under "Where the difference comes from" after this section. Regenerate this section alone with `bun bench/run.ts i18n --readme`.

### Hamur, bun preset, on Bun

|                                                       | SSR, req/s, median of 5 | Lowest to highest req/s | p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------- | ----------------------: | ----------------------: | -----------------------: | ---------------------------------: |
| Without the module, `/posts`                          |                   2,544 |          2,026 to 2,652 |                     27.3 |                                  - |
| With the module, 2 locales, `/posts` (default locale) |                   1,948 |          1,647 to 2,084 |                     37.2 |                            -23.4 % |
| With the module, 2 locales, `/fr/posts`               |                   1,938 |          1,711 to 2,125 |                     38.6 |                            -23.8 % |

### Hamur, node preset, on Node

|                                                       | SSR, req/s, median of 5 | Lowest to highest req/s | p99 latency (ms), median | req/s against the reference median |
| ----------------------------------------------------- | ----------------------: | ----------------------: | -----------------------: | ---------------------------------: |
| Without the module, `/posts`                          |                   1,361 |            896 to 1,490 |                     62.4 |                                  - |
| With the module, 2 locales, `/posts` (default locale) |                   1,117 |            962 to 1,264 |                     78.7 |                            -17.9 % |
| With the module, 2 locales, `/fr/posts`               |                   1,120 |            973 to 1,266 |                     75.8 |                            -17.7 % |

### Client bytes

|                                         | Client JS, gzip (KB) | Client JS, raw (KB) | Files |
| --------------------------------------- | -------------------: | ------------------: | ----: |
| Without the module, `/posts`            |               170.93 |              491.38 |     8 |
| With the module, 2 locales, `/fr/posts` |               181.29 |              517.94 |    11 |
| With the module, 6 locales, `/fr/posts` |               181.58 |              520.48 |    11 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.11 1.34 1.17; at end: 1.33 1.35 1.22. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, Hamur at commit f4dcc26 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Apps: `bench/hamur-react-app` three times. The plain copy is untouched. The i18n copies add `modules: [i18n]` (imported from `@hamur/i18n`), `site: { url: "https://bench.example" }`, `i18n: { locales: [...], defaultLocale: "en" }` (the first 2 of `en, fr, de, es, ar, ja`, or all 6), a `locales/<code>.json` of 26 messages per locale (a plural, a date argument and 20 plain sentences) and a `posts.tsx` that renders its heading with `useI18n().t("posts.title")`. Built with `bun packages/hamur/bin/hamur.ts build . --preset bun` and `--preset node`; the 6-locale build is for the byte count only.
- Throughput: the 6 servers of the table run at the same time; each is warmed for 3 s, then 5 rounds run one after another (every row once per round), `-z 10s -c 50` with the oha above. Every response was checked to contain `<h2>Post 20</h2>` before the runs. A difference between rows that lies inside the reference row's lowest to highest range is noise.
- Client bytes: the `src` of every `<script>` and the `href` of every `modulepreload` link in the HTML of the page, each fetched once and gzipped at level 6, as in the tables above. The server writes a `modulepreload` for the page's locale chunk, so that chunk is counted; the chunks of the other locales are not fetched.

### Every i18n run

| Server                                                      | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----------------------------------------------------------- | ----: | ------------------------ | ----: | -------: | --------------: |
| Without the module, `/posts`, bun                           |     1 | 1.66 1.45 1.21           | 2,599 |     25.9 | 25,943 / 25,943 |
| With the module, 2 locales, `/posts` (default locale), bun  |     1 | 1.56 1.43 1.21           | 1,948 |     45.5 | 19,432 / 19,432 |
| With the module, 2 locales, `/fr/posts`, bun                |     1 | 1.47 1.42 1.21           | 2,125 |     34.0 | 21,207 / 21,207 |
| Without the module, `/posts`, node                          |     1 | 1.40 1.40 1.21           | 1,361 |     65.5 | 13,561 / 13,561 |
| With the module, 2 locales, `/posts` (default locale), node |     1 | 1.32 1.38 1.20           | 1,093 |     82.0 | 10,888 / 10,888 |
| With the module, 2 locales, `/fr/posts`, node               |     1 | 1.27 1.37 1.20           |   973 |     96.4 |   9,678 / 9,678 |
| Without the module, `/posts`, bun                           |     2 | 1.23 1.36 1.20           | 2,026 |     37.5 | 20,218 / 20,218 |
| With the module, 2 locales, `/posts` (default locale), bun  |     2 | 1.20 1.35 1.19           | 1,647 |     51.9 | 16,429 / 16,429 |
| With the module, 2 locales, `/fr/posts`, bun                |     2 | 1.17 1.33 1.19           | 1,711 |     52.5 | 17,068 / 17,068 |
| Without the module, `/posts`, node                          |     2 | 1.14 1.32 1.19           | 1,446 |     62.4 | 14,418 / 14,418 |
| With the module, 2 locales, `/posts` (default locale), node |     2 | 1.19 1.33 1.19           |   962 |    121.2 |   9,568 / 9,568 |
| With the module, 2 locales, `/fr/posts`, node               |     2 | 1.16 1.32 1.19           |   989 |     91.5 |   9,840 / 9,840 |
| Without the module, `/posts`, bun                           |     3 | 1.14 1.31 1.18           | 2,444 |     34.1 | 24,390 / 24,390 |
| With the module, 2 locales, `/posts` (default locale), bun  |     3 | 1.19 1.31 1.19           | 2,006 |     37.2 | 20,015 / 20,015 |
| With the module, 2 locales, `/fr/posts`, bun                |     3 | 1.16 1.30 1.19           | 1,938 |     49.6 | 19,335 / 19,335 |
| Without the module, `/posts`, node                          |     3 | 1.21 1.31 1.19           |   896 |    140.8 |   8,917 / 8,917 |
| With the module, 2 locales, `/posts` (default locale), node |     3 | 1.18 1.30 1.19           | 1,132 |     72.2 | 11,270 / 11,270 |
| With the module, 2 locales, `/fr/posts`, node               |     3 | 1.15 1.29 1.18           | 1,266 |     70.7 | 12,616 / 12,616 |
| Without the module, `/posts`, bun                           |     4 | 1.13 1.28 1.18           | 2,652 |     24.6 | 26,472 / 26,472 |
| With the module, 2 locales, `/posts` (default locale), bun  |     4 | 1.26 1.30 1.19           | 2,084 |     33.8 | 20,798 / 20,798 |
| With the module, 2 locales, `/fr/posts`, bun                |     4 | 1.22 1.29 1.19           | 2,072 |     38.3 | 20,670 / 20,670 |
| Without the module, `/posts`, node                          |     4 | 1.18 1.28 1.19           | 1,490 |     60.6 | 14,857 / 14,857 |
| With the module, 2 locales, `/posts` (default locale), node |     4 | 1.23 1.29 1.19           | 1,264 |     70.6 | 12,596 / 12,596 |
| With the module, 2 locales, `/fr/posts`, node               |     4 | 1.81 1.41 1.23           | 1,252 |     75.4 | 12,470 / 12,470 |
| Without the module, `/posts`, bun                           |     5 | 1.76 1.42 1.23           | 2,544 |     27.3 | 25,398 / 25,398 |
| With the module, 2 locales, `/posts` (default locale), bun  |     5 | 1.64 1.40 1.23           | 1,895 |     36.6 | 18,909 / 18,909 |
| With the module, 2 locales, `/fr/posts`, bun                |     5 | 1.55 1.39 1.23           | 1,837 |     38.6 | 18,329 / 18,329 |
| Without the module, `/posts`, node                          |     5 | 1.46 1.37 1.22           | 1,337 |     59.1 | 13,319 / 13,319 |
| With the module, 2 locales, `/posts` (default locale), node |     5 | 1.47 1.38 1.23           | 1,117 |     78.7 | 11,122 / 11,122 |
| With the module, 2 locales, `/fr/posts`, node               |     5 | 1.39 1.37 1.22           | 1,120 |     75.8 | 11,152 / 11,152 |

<!-- i18n:end -->

<!-- asynccontext:start -->

## Request context overhead

What the request context costs: the bun preset `GET /api/hello` of `bench/hamur-app` (a server route that returns `{ hello: "world" }`), built once with `server.asyncContext: true` and once with `false`. Regenerate this section alone with `bun bench/run.ts asynccontext --readme`.

|                                           | req/s, median of 7 | Lowest to highest req/s | p99 latency (ms), median | req/s against the off median |
| ----------------------------------------- | -----------------: | ----------------------: | -----------------------: | ---------------------------: |
| `server.asyncContext: true` (the default) |              6,306 |          5,970 to 6,492 |                     11.7 |                       +0.4 % |
| `server.asyncContext: false`              |              6,281 |          6,199 to 6,420 |                     11.9 |                            - |

- Verdict: the run-to-run spread is the off build's highest minus lowest run, 220 req/s; the on median is 25 req/s above the off median. The loss is inside the spread: the default stays `true`.
- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 1.33 1.35 1.22; at end: 2.12 1.85 1.45. Run on 2026-12-07. Bun 1.4.5, Hamur at commit f4dcc26 (workspace, not published). Load generator: oha image `ghcr.io/hatoo/oha@sha256:3ec3dbf549ea197793482d47a6324797411406bbf438c2fe8b91f244ec641a2f`.
- Method: both servers run at the same time (`bun .output/server/index.mjs`, `bun packages/hamur/bin/hamur.ts build . --preset bun`). Each is warmed for 3 s, then 7 rounds run one after another, each round running both builds once, `-z 10s -c 50`; odd rounds start with the on build and even rounds with the off build, so the two alternate and a load spike lands on both.

### Every request context run

| Build | Round | Load before (1/5/15 min) | req/s | p99 (ms) |     200 / total |
| ----- | ----: | ------------------------ | ----: | -------: | --------------: |
| on    |     1 | 1.44 1.38 1.23           | 5,970 |     14.6 | 59,664 / 59,664 |
| off   |     1 | 2.05 1.51 1.28           | 6,211 |     13.2 | 62,080 / 62,080 |
| on    |     2 | 2.70 1.69 1.34           | 6,492 |     11.1 | 64,889 / 64,889 |
| off   |     2 | 2.20 1.56 1.30           | 6,281 |     11.9 | 62,771 / 62,771 |
| on    |     3 | 3.32 1.86 1.40           | 6,306 |     10.9 | 63,020 / 63,020 |
| off   |     3 | 3.05 1.85 1.40           | 6,420 |     11.8 | 64,155 / 64,155 |
| on    |     4 | 2.75 1.86 1.41           | 6,371 |     11.7 | 63,673 / 63,673 |
| off   |     4 | 2.81 1.84 1.40           | 6,410 |     11.6 | 64,057 / 64,057 |
| on    |     5 | 2.48 1.83 1.41           | 6,444 |     11.3 | 64,409 / 64,409 |
| off   |     5 | 2.41 1.84 1.42           | 6,290 |     11.6 | 62,867 / 62,867 |
| on    |     6 | 2.28 1.85 1.43           | 6,214 |     11.8 | 62,105 / 62,105 |
| off   |     6 | 2.43 1.86 1.43           | 6,250 |     13.0 | 62,468 / 62,468 |
| on    |     7 | 2.17 1.84 1.43           | 6,269 |     11.9 | 62,651 / 62,651 |
| off   |     7 | 2.08 1.83 1.43           | 6,199 |     13.0 | 61,961 / 61,961 |

<!-- asynccontext:end -->

<!-- build-scale:start -->

## Build scale

What a Hamur build costs over the build floor: the same generated tree of N React components (a binary tree, every tenth with `useState` and a button) built by plain `Bun.build` and by Hamur. Regenerate this section alone with `bun bench/run.ts build-scale --readme`; `SIZES` and `RUNS` override the sizes and the number of cold runs.

| Components | Build                                                                | Cold, median of 3 (runs)  | Second run | Peak RSS | Client JS files | Client JS raw / gzip |
| ---------: | -------------------------------------------------------------------- | ------------------------- | ---------: | -------: | --------------: | -------------------- |
|      1,000 | Floor, client                                                        | 0.02 s (0.03, 0.02, 0.02) |     0.02 s |    66 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server                                             | 0.04 s (0.04, 0.04, 0.04) |     0.04 s |    83 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.04 s (0.04, 0.04, 0.04) |     0.04 s |    98 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.06 s (0.05, 0.06, 0.06) |     0.05 s |   108 MB |               1 | 330 KB / 80 KB       |
|      1,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 0.48 s (0.42, 0.48, 0.50) |     0.42 s |   303 MB |               9 | 620 KB / 188 KB      |
|      1,000 | Hamur, `hamur build --preset bun`                                    | 0.52 s (0.49, 0.52, 0.57) |     0.52 s |   316 MB |               9 | 620 KB / 188 KB      |
|      1,000 | Vite 8, client (information only)                                    | 0.19 s (0.24, 0.19, 0.18) |     0.20 s |   297 MB |               1 | 363 KB / 82 KB       |
|      1,000 | Vite 8, client and `--ssr` (information only)                        | 0.33 s (0.32, 0.33, 0.34) |     0.35 s |   297 MB |               1 | 363 KB / 82 KB       |
|      5,000 | Floor, client                                                        | 0.08 s (0.08, 0.09, 0.07) |     0.09 s |   141 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server                                             | 0.14 s (0.13, 0.14, 0.15) |     0.15 s |   183 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.22 s (0.22, 0.22, 0.20) |     0.20 s |   218 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.22 s (0.22, 0.21, 0.26) |     0.25 s |   217 MB |               1 | 837 KB / 138 KB      |
|      5,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 1.02 s (1.04, 1.02, 0.97) |     1.02 s |   409 MB |               9 | 1,125 KB / 246 KB    |
|      5,000 | Hamur, `hamur build --preset bun`                                    | 1.01 s (1.09, 1.01, 1.00) |     1.06 s |   423 MB |               9 | 1,125 KB / 246 KB    |
|      5,000 | Vite 8, client (information only)                                    | 0.43 s (0.43, 0.46, 0.40) |     0.35 s |   547 MB |               1 | 967 KB / 140 KB      |
|      5,000 | Vite 8, client and `--ssr` (information only)                        | 0.68 s (0.70, 0.65, 0.68) |     0.64 s |   548 MB |               1 | 967 KB / 140 KB      |
|     10,000 | Floor, client                                                        | 0.17 s (0.16, 0.18, 0.17) |     0.17 s |   233 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server                                             | 0.34 s (0.34, 0.35, 0.34) |     0.35 s |   272 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server, 1 no-op `onLoad` on `.tsx`                 | 0.38 s (0.38, 0.38, 0.39) |     0.33 s |   339 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Floor, client and server, 6 no-op `onLoad` on `.tsx`                 | 0.43 s (0.48, 0.42, 0.43) |     0.46 s |   329 MB |               1 | 1,473 KB / 211 KB    |
|     10,000 | Hamur, `createContext` + `buildClient` + `buildServer` (one process) | 1.68 s (1.74, 1.68, 1.63) |     1.57 s |   587 MB |               9 | 1,761 KB / 319 KB    |
|     10,000 | Hamur, `hamur build --preset bun`                                    | 1.91 s (1.71, 1.91, 1.93) |     1.72 s |   584 MB |               9 | 1,761 KB / 319 KB    |
|     10,000 | Vite 8, client (information only)                                    | 0.69 s (0.98, 0.58, 0.69) |     0.60 s |   851 MB |               1 | 1,729 KB / 215 KB    |
|     10,000 | Vite 8, client and `--ssr` (information only)                        | 1.08 s (1.11, 1.08, 1.04) |     1.05 s |   857 MB |               1 | 1,729 KB / 215 KB    |

### Hamur phases, in one process

The three phases of a build, timed inside one process (no prerender, no preset output).

| Components | createContext, median (runs) | buildClient, median (runs) | buildServer, median (runs) |
| ---------: | ---------------------------- | -------------------------- | -------------------------- |
|      1,000 | 0.04 s (0.04, 0.04, 0.06)    | 0.20 s (0.20, 0.20, 0.24)  | 0.20 s (0.18, 0.25, 0.20)  |
|      5,000 | 0.05 s (0.05, 0.06, 0.04)    | 0.52 s (0.52, 0.52, 0.48)  | 0.45 s (0.48, 0.44, 0.45)  |
|     10,000 | 0.04 s (0.04, 0.04, 0.04)    | 0.91 s (0.96, 0.89, 0.91)  | 0.74 s (0.74, 0.75, 0.68)  |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 2.12 1.85 1.45; at end: 3.27 2.19 1.58. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, React 19.3.1, Vite 8.3.5, Hamur at commit f4dcc26 (workspace, not published).
- Method: every cold run removes the output and cache directories first; "second run" is one more run with them left. The floor with 1 no-op `onLoad` is the reference: one plugin callback per `.tsx` file that reads the file and returns `undefined`. Peak RSS is `/usr/bin/time -f %M` where it exists (the largest of the build's processes). Client JS gzip sums each file gzipped alone. The Vite rows are information only.

over the floor at 10,000: 1.30 s (budget 1.0 s) over budget

<!-- build-scale:end -->

<!-- client-bytes:start -->

## Client bytes

Where the written client JS of a Hamur build comes from, by input. Information only: no row is a target. The floor is the same generated tree of React components built by plain `Bun.build` without Hamur. Each client is built twice, as `hamur build --preset bun` writes it and with `build.sourcemap: "external"`; each byte of a written file goes to the input whose source map segment covers it (a segment covers the bytes up to the next segment of its line), through the maps `stableChunks` composes after `minifyFile`. Glue is every byte no segment claims: the newlines, and what Bun writes between inputs (imports, exports, helpers). A row's gzip compresses that row's bytes concatenated, so the gzip rows do not add up to the gzip of the files. Each build is split in two: the entry closure, the files reached from the client entry and from the route chunk of `/` through `import-statement` edges of the client metafile (what a first load of `/` imports), and on demand, every other file (lazy route chunks, and the feature chunks a page asks for at run time). The written columns hold both; the Δ columns compare the entry closure with the floor. Regenerate this section alone with `bun bench/run.ts client-bytes --readme`; `SIZES` overrides the size of the scale app (default 1,000).

### The scale app at N = 1,000

Hamur wrote 9 client JS files (634,926 bytes raw), 4 of them in the entry closure (623,213 bytes); the floor wrote 1 (338,008 bytes), all of it its entry. The raw bytes of the rows add up to each total to the byte, for the written files and for the entry closure.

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
| Hamur runtime `src/app/prefetch.ts`         |          2.1 |           1.1 |                  2.1 |                   1.1 |          0.0 |           0.0 |                    2.1 |                     1.1 |
| Hamur runtime `src/app/redirect.ts`         |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| Hamur runtime `src/app/search-codec.ts`     |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| Hamur runtime `src/app/url-reads.ts`        |          2.1 |           1.0 |                  2.1 |                   1.0 |          0.0 |           0.0 |                    2.1 |                     1.0 |
| other runtime modules (83)                  |         51.4 |          20.2 |                 49.2 |                  19.3 |          0.0 |           0.0 |                   49.2 |                    19.3 |
| adapter `src/boundary.ts`                   |          0.5 |           0.3 |                  0.5 |                   0.3 |          0.0 |           0.0 |                    0.5 |                     0.3 |
| adapter `src/client-component.ts`           |          5.7 |           2.5 |                  5.7 |                   2.5 |          0.0 |           0.0 |                    5.7 |                     2.5 |
| adapter `src/context.ts`                    |          3.2 |           1.4 |                  3.2 |                   1.4 |          0.0 |           0.0 |                    3.2 |                     1.4 |
| adapter `src/error-boundary.ts`             |          1.8 |           0.7 |                  1.8 |                   0.7 |          0.0 |           0.0 |                    1.8 |                     0.7 |
| adapter `src/index.ts`                      |          3.4 |           1.5 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| adapter `src/keepalive.ts`                  |          0.5 |           0.4 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| adapter `src/runtime/client.ts`             |          2.0 |           1.1 |                  2.0 |                   1.1 |          0.0 |           0.0 |                    2.0 |                     1.1 |
| adapter `src/runtime/hydration.ts`          |          0.0 |           0.0 |                  0.0 |                   0.0 |          0.0 |           0.0 |                    0.0 |                     0.0 |
| app tree                                    |        125.9 |          16.0 |                125.9 |                  15.9 |        123.2 |          14.5 |                    2.7 |                     1.5 |
| glue                                        |          7.7 |           3.2 |                  7.0 |                   3.0 |          1.2 |           0.4 |                    5.8 |                     2.6 |
| **client JS, each file gzipped alone**      |    **620.0** |     **188.2** |            **608.6** |             **182.9** |    **330.1** |      **80.2** |              **278.5** |               **102.7** |

### The conformance fixtures

One row per fixture, each cell raw / gzip KB. Entry closure is the part of the written files a first load of `/` imports; the other columns split all written files. Libraries are the packages under `node_modules`; glue holds the bytes no input claims.

| Fixture            | Files |       Written | Entry closure |    Libraries | Hamur runtime |     Adapter |          App |        Glue |
| ------------------ | ----: | ------------: | ------------: | -----------: | ------------: | ----------: | -----------: | ----------: |
| conformance-html   |   254 | 521.1 / 202.0 | 413.2 / 138.4 |    0.0 / 0.0 | 320.8 / 117.1 |  23.6 / 9.0 | 122.5 / 23.8 |  54.2 / 7.8 |
| conformance-preact |   256 | 586.1 / 216.8 | 466.7 / 150.3 |   19.4 / 8.0 | 325.8 / 118.5 |  25.5 / 9.5 | 155.1 / 26.0 |  60.3 / 8.1 |
| conformance-react  |   260 | 784.3 / 279.4 | 661.0 / 210.4 | 209.7 / 66.3 | 326.0 / 118.7 | 26.6 / 10.1 | 157.3 / 25.9 |  64.6 / 9.1 |
| conformance-solid  |   257 | 672.1 / 256.6 | 532.8 / 175.4 |  87.3 / 33.0 | 325.5 / 118.8 |  26.6 / 9.9 | 165.1 / 31.0 |  67.5 / 9.7 |
| conformance-svelte |   258 | 680.8 / 260.2 | 519.6 / 169.0 |  63.3 / 23.8 | 325.0 / 118.6 | 35.1 / 13.0 | 173.0 / 35.1 | 84.3 / 13.1 |
| conformance-vue    |   262 | 717.8 / 281.7 | 544.0 / 181.3 |  87.6 / 34.1 | 328.7 / 119.7 | 36.1 / 12.8 | 192.1 / 35.2 | 73.2 / 10.9 |

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 3.27 2.19 1.58; at end: 2.56 2.11 1.57. Run on 2026-12-07. Bun 1.4.5, Node v22.23.4, React 19.3.1, Hamur at commit f4dcc26 (workspace, not published).

<!-- client-bytes:end -->

<!-- large-app-react:start -->

## Large app, React: 45,000 files

Size 45,000, seed 1, React, plan version 1. Information only: no row is a target. Regenerate this section alone with `bun bench/run.ts large-app --framework react --readme`.

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 2.56 2.11 1.57; at end: 3.57 2.51 2.23. Run on 2026-12-07. Bun 1.4.5, react 19.3.1, Hamur at commit f4dcc26 (workspace, not published).
- Plan: 1 config, 1 package, 1 index, 2 locale, 3 layout, 225 parent, 1,799 page, 675 load, 1,125 handler, 720 serverUtil, 180 data, 884 primitive, 11,493 feature, 14,735 section, 2,358 lazy, 675 barrel, 4,972 util, 877 composable, 675 shared, 1,574 css, 675 cssModule, 1,350 message; 207,540 import edges, fan-in median 2, p99 59, maximum 1,107, fan-out mean 5.3, maximum 1,125; 4,504 planned routes.
- Modules in the build: 40,905 in the client, 43,078 in the server (`hamur build --analyze=json`, untimed; packages and Hamur's own included).
- Build command: `hamur build --preset bun --format text --trace --debug` under `NODE_ENV=production` and `SOURCE_DATE_EPOCH=1767225600`, 3 runs per row; the edit rows build with `--set build.cache=true` and restore the file after each run; `cold, other directory` builds the same plan written to `bench/.work/large-app-elsewhere/react-45000-1`.
- 3 runs per row.

### Build rows

| Row                   | Wall s (median) | Runs, s                | User + system s | Peak RSS MB | Build cache                                                                                                          | .output                  | Client JS                                    | Server bundle KB |
| --------------------- | --------------: | ---------------------- | --------------: | ----------: | -------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------- | ---------------: |
| cold, cache off       |          129.54 | 127.73, 129.54, 137.92 |           229.9 |       9,121 | off                                                                                                                  | 2,961.3 MB, 72,870 files | 19,593 files, 344,413 KB raw, 65,623 KB gzip |          872,834 |
| cold, other directory |          144.82 | 146.33, 144.82, 118.18 |           249.1 |       9,487 | off                                                                                                                  | 2,961.3 MB, 72,870 files | 19,593 files, 344,413 KB raw, 65,623 KB gzip |          872,834 |
| cold, cache on        |          132.26 | 132.26, 134.95, 125.38 |           230.8 |       9,288 | miss (no archive has this key)                                                                                       | 2,961.3 MB, 72,870 files | 19,593 files, 344,413 KB raw, 65,623 KB gzip |          872,834 |
| warm                  |           26.06 | 24.42, 26.06, 28.48    |            41.3 |       6,998 | hit                                                                                                                  | 2,961.3 MB, 72,870 files | 19,593 files, 344,413 KB raw, 65,623 KB gzip |          872,834 |
| edit leaf             |          121.89 | 113.81, 125.60, 121.89 |           211.3 |       9,235 | miss (the input app/components/d16/g472/S0.tsx changed)                                                              | 2,961.3 MB, 72,870 files | 19,593 files, 344,413 KB raw, 65,623 KB gzip |          872,834 |
| edit util             |          118.50 | 128.11, 118.50, 109.04 |           202.2 |       9,292 | miss (the key part config.debug differs from the newest archive's), miss (the input app/utils/d21/u1989.ts changed)  | 2,961.3 MB, 72,870 files | 19,593 files, 344,413 KB raw, 65,623 KB gzip |          872,834 |
| edit layout           |          124.75 | 112.56, 124.75, 127.91 |           214.1 |       9,268 | miss (the key part config.debug differs from the newest archive's), miss (the input app/layouts/default.tsx changed) | 2,961.3 MB, 72,870 files | 19,593 files, 344,413 KB raw, 65,623 KB gzip |          872,834 |

Phases, median seconds (`hamur build --json`, `phases` of `report.json`):

| Phase     | cold, cache off | cold, other directory | cold, cache on |  warm | edit leaf | edit util | edit layout |
| --------- | --------------: | --------------------: | -------------: | ----: | --------: | --------: | ----------: |
| scan      |            2.48 |                  2.68 |           2.45 |  2.81 |      2.58 |      2.59 |        2.46 |
| checks    |            0.73 |                  0.78 |           0.70 |  1.61 |      1.56 |      1.65 |        1.53 |
| cache     |            0.00 |                  0.00 |           0.28 |  3.63 |      1.63 |      1.51 |        1.58 |
| client    |           69.71 |                 69.70 |          64.14 |  0.00 |     54.67 |     56.62 |       54.58 |
| server    |           34.60 |                 39.27 |          32.83 |  0.00 |     32.33 |     30.45 |       34.01 |
| store     |            0.00 |                  0.00 |           6.41 |  0.00 |      7.18 |      6.78 |        6.78 |
| prerender |           12.01 |                 11.19 |          11.84 | 11.81 |     12.05 |     11.40 |       11.87 |
| output    |            1.66 |                  1.49 |           1.66 |  1.56 |      1.72 |      1.63 |        1.62 |
| total     |          121.19 |                125.10 |         120.30 | 21.42 |    113.71 |    112.64 |      114.44 |

Steps of at least 1 % of a row's median wall time, median seconds (`hamur build --trace`, `trace.json`; the plugin lines sum their callbacks):

| Step                                                | cold, cache off | cold, other directory | cold, cache on |  warm | edit leaf | edit util | edit layout |
| --------------------------------------------------- | --------------: | --------------------: | -------------: | ----: | --------: | --------: | ----------: |
| scan/pages                                          |            0.92 |                  1.01 |           0.90 |  1.01 |      0.99 |      0.97 |        0.95 |
| scan/types                                          |            1.03 |                  1.06 |           0.99 |  1.14 |      1.02 |      1.01 |        0.97 |
| client/bun-build                                    |           38.46 |                 37.25 |          36.64 |     - |     40.25 |     43.61 |       39.92 |
| client/bun-build: hamur-virtual-client onLoad       |            3.96 |                  4.20 |           4.11 |     - |      3.76 |      4.56 |        4.30 |
| client/bun-build: hamur-transforms onLoad           |       33,448.11 |             32,671.04 |      34,714.54 |     - | 34,914.72 | 33,144.42 |   34,699.50 |
| client/bun-build: hamur-css-modules onLoad          |          726.06 |                778.36 |         682.06 |     - |    710.81 |    741.31 |      724.85 |
| client/bun-build: plugin callbacks                  |       34,173.20 |             33,451.76 |      35,413.07 |     - | 35,568.28 | 33,817.88 |   35,462.71 |
| client/stable-chunks                                |           27.15 |                 27.27 |          23.25 |     - |      8.76 |      8.43 |        9.53 |
| client/stable-chunks/minify                         |           19.01 |                 19.07 |          16.26 |     - |      0.93 |      0.92 |        0.89 |
| client-sizes                                        |            3.01 |                  2.90 |           2.67 |  1.04 |      1.80 |      1.55 |        1.69 |
| server/bun-build                                    |           32.30 |                 36.87 |          30.56 |     - |     30.15 |     28.32 |       31.78 |
| server/bun-build: hamur-server-only-guard onResolve |            3.51 |                  3.64 |           3.36 |     - |      3.39 |      3.31 |        3.66 |
| server/bun-build: hamur-virtual-server onLoad       |           15.10 |                 15.25 |          14.74 |     - |     12.40 |     11.64 |       12.51 |
| server/bun-build: hamur-transforms onLoad           |       22,932.33 |             23,999.58 |      21,498.79 |     - | 23,696.66 | 22,717.24 |   23,819.36 |
| server/bun-build: hamur-css-modules onLoad          |          777.97 |                800.27 |         715.03 |     - |    720.63 |    725.15 |      810.75 |
| server/bun-build: plugin callbacks                  |       23,719.99 |             24,818.75 |      22,232.90 |     - | 24,430.53 | 23,457.13 |   24,647.15 |
| prerender/pages                                     |           11.40 |                 10.52 |          11.21 | 11.15 |     11.36 |     10.77 |       11.21 |
| output/version-file                                 |            0.63 |                  0.57 |           0.64 |  0.60 |      0.67 |      0.60 |        0.60 |
| output/public-assets                                |            1.07 |                  0.95 |           1.07 |  1.00 |      1.08 |      0.98 |        1.07 |
| report                                              |            1.50 |                  1.41 |           1.42 |  1.25 |      1.50 |      1.45 |        1.41 |
| report-json                                         |            1.34 |                  1.93 |           1.80 |  0.80 |      0.67 |      0.69 |        0.64 |
| size-table                                          |            1.16 |                  1.14 |           1.13 |  0.41 |      1.16 |      1.11 |        1.08 |
| cache/inputs                                        |               - |                     - |           0.27 |  0.26 |      0.26 |      0.28 |        0.27 |
| store/archive                                       |               - |                     - |           5.98 |     - |      6.66 |      6.27 |        6.38 |
| cache/extract                                       |               - |                     - |              - |  1.93 |         - |         - |           - |

same output in another directory: 72,870 files, identical except report.json and trace.json

memo output: identical to a --force build (72,870 files)

memo output: identical to a --force build (72,870 files)

memo output: identical to a --force build (72,870 files)

### Dev rows

A fresh copy of the app and a fresh `hamur dev` per run.

| Row                      | Median ms | Runs, ms               |
| ------------------------ | --------: | ---------------------- |
| dev cold start           |    59,875 | 66,993, 59,875, 49,899 |
| first request, deep page |       151 | 151, 167, 123          |
| second request           |       103 | 103, 87, 115           |
| HMR leaf                 |       463 | 430, 534, 463          |
| HMR util                 |        29 | 29, 27, 40             |
| HMR layout               |    > 30 s | > 30 s, > 30 s, > 30 s |

Peak RSS of the dev process and its children (`VmHWM` summed over the process group, read at the end of a run): median 7,039 MB, runs 7,039, 6,981, 7,068.

### SSR rows

routes: 4,504 of 4,504 answered 200 with their marker

| Row                    |  Median | Runs                   |
| ---------------------- | ------: | ---------------------- |
| cold start, ms         |  11,403 | 10,969, 11,620, 11,403 |
| idle RSS after 1 s, MB |     974 | 980, 974, 974          |
| .output/server, MB     | 1,333.3 |                        |

| Page | Path             | Req/s | p50 ms | p99 ms | CPU µs per request | Peak RSS MB | 200 of all         |
| ---- | ---------------- | ----: | -----: | -----: | -----------------: | ----------: | ------------------ |
| deep | `/s12/g2/p563`   |   140 | 353.06 | 585.71 |             23,143 |       2,608 | 4,037 of 4,037     |
| data | `/s01/g1/q1/548` |   141 | 352.57 | 585.21 |             23,755 |       2,374 | 4,149 of 4,149     |
| api  | `/api/s01/h3`    | 5,509 |   8.59 |  16.76 |                342 |       1,907 | 166,290 of 166,290 |

`oha` at 50 connections for 10 s after 3 s of warm-up per page, 3 rounds, each round all three pages in a rotated order; medians. CPU is user plus system time of the server process (`/proc/<pid>/stat`) over the run divided by the requests answered; peak RSS is `VmHWM` after resetting it before each run.

<!-- large-app-react:end -->

<!-- large-app-vue:start -->

## Large app, Vue: 45,000 files

Size 45,000, seed 1, Vue, plan version 1. Information only: no row is a target. Regenerate this section alone with `bun bench/run.ts large-app --framework vue --readme`.

- Machine: Namespace 16 vCPU / 32 GB, Linux x64. Load average (1, 5, 15 min) at start of this scenario: 3.57 2.51 2.23; at end: 1.72 1.90 1.98. Run on 2026-12-07. Bun 1.4.5, vue 3.5.44, Hamur at commit f4dcc26 (workspace, not published).
- Plan: 1 config, 1 package, 1 index, 2 locale, 3 layout, 225 parent, 1,799 page, 675 load, 1,125 handler, 720 serverUtil, 180 data, 884 primitive, 11,493 feature, 14,735 section, 2,358 lazy, 675 barrel, 4,972 util, 877 composable, 675 shared, 1,574 css, 675 cssModule, 1,350 message; 207,540 import edges, fan-in median 2, p99 59, maximum 1,107, fan-out mean 5.3, maximum 1,125; 4,504 planned routes.
- Modules in the build: 40,928 in the client, 43,104 in the server (`hamur build --analyze=json`, untimed; packages and Hamur's own included).
- Build command: `hamur build --preset bun --format text --trace --debug` under `NODE_ENV=production` and `SOURCE_DATE_EPOCH=1767225600`, 3 runs per row; the edit rows build with `--set build.cache=true` and restore the file after each run; `cold, other directory` builds the same plan written to `bench/.work/large-app-elsewhere/vue-45000-1`.
- 3 runs per row.

### Build rows

| Row                   | Wall s (median) | Runs, s               | User + system s | Peak RSS MB | Build cache                                                                                                          | .output                  | Client JS                                   | Server bundle KB |
| --------------------- | --------------: | --------------------- | --------------: | ----------: | -------------------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------- | ---------------: |
| cold, cache off       |           90.33 | 90.33, 91.13, 89.35   |           185.8 |       6,788 | off                                                                                                                  | 1,303.3 MB, 73,980 files | 21,439 files, 66,941 KB raw, 16,204 KB gzip |          181,640 |
| cold, other directory |           98.61 | 99.06, 98.61, 96.91   |           202.7 |       6,684 | off                                                                                                                  | 1,303.3 MB, 73,980 files | 21,439 files, 66,941 KB raw, 16,204 KB gzip |          181,640 |
| cold, cache on        |          138.94 | 97.42, 171.32, 138.94 |           263.5 |       6,744 | miss (no archive has this key)                                                                                       | 1,303.3 MB, 73,980 files | 21,439 files, 66,941 KB raw, 16,204 KB gzip |          181,640 |
| warm                  |           14.16 | 14.73, 14.16, 13.97   |            23.4 |       1,953 | hit                                                                                                                  | 1,303.3 MB, 73,980 files | 21,439 files, 66,941 KB raw, 16,204 KB gzip |          181,640 |
| edit leaf             |           94.22 | 94.22, 100.48, 86.52  |           191.1 |       7,104 | miss (the input app/components/d16/g472/S0.vue changed)                                                              | 1,303.3 MB, 73,980 files | 21,439 files, 66,941 KB raw, 16,204 KB gzip |          181,640 |
| edit util             |           84.05 | 91.64, 84.05, 81.51   |           170.7 |       6,717 | miss (the key part config.debug differs from the newest archive's), miss (the input app/utils/d21/u1989.ts changed)  | 1,303.3 MB, 73,980 files | 21,439 files, 66,941 KB raw, 16,204 KB gzip |          181,640 |
| edit layout           |           78.75 | 78.84, 78.12, 78.75   |           159.1 |       6,773 | miss (the key part config.debug differs from the newest archive's), miss (the input app/layouts/default.vue changed) | 1,303.3 MB, 73,980 files | 21,439 files, 66,941 KB raw, 16,204 KB gzip |          181,640 |

Phases, median seconds (`hamur build --json`, `phases` of `report.json`):

| Phase     | cold, cache off | cold, other directory | cold, cache on |  warm | edit leaf | edit util | edit layout |
| --------- | --------------: | --------------------: | -------------: | ----: | --------: | --------: | ----------: |
| scan      |            2.33 |                  2.67 |           2.98 |  2.35 |      2.58 |      2.57 |        2.31 |
| checks    |            0.77 |                  0.78 |           0.76 |  1.20 |      1.64 |      1.62 |        1.48 |
| cache     |            0.00 |                  0.00 |           0.27 |  2.50 |      1.62 |      1.62 |        1.44 |
| client    |           48.75 |                 52.67 |          54.26 |  0.00 |     37.72 |     33.99 |       31.88 |
| server    |           27.59 |                 30.81 |          31.30 |  0.00 |     33.52 |     29.33 |       27.23 |
| store     |            0.00 |                  0.00 |           5.13 |  0.00 |      5.36 |      5.19 |        4.70 |
| prerender |            6.90 |                  7.26 |           6.61 |  5.58 |      7.96 |      6.59 |        6.04 |
| output    |            0.83 |                  0.95 |           0.90 |  0.77 |      0.94 |      0.84 |        0.77 |
| total     |           87.16 |                 95.14 |         102.20 | 12.41 |     91.35 |     81.75 |       75.86 |

Steps of at least 1 % of a row's median wall time, median seconds (`hamur build --trace`, `trace.json`; the plugin lines sum their callbacks):

| Step                                                | cold, cache off | cold, other directory | cold, cache on | warm |  edit leaf |  edit util | edit layout |
| --------------------------------------------------- | --------------: | --------------------: | -------------: | ---: | ---------: | ---------: | ----------: |
| scan/config                                         |            0.15 |                  0.17 |           0.17 | 0.15 |       0.16 |       0.18 |        0.14 |
| scan/pages                                          |            0.78 |                  0.91 |           0.92 | 0.79 |       0.86 |       0.84 |        0.78 |
| scan/components                                     |            0.19 |                  0.22 |           0.24 | 0.18 |       0.24 |       0.22 |        0.19 |
| scan/server                                         |            0.17 |                  0.18 |           0.30 | 0.17 |       0.19 |       0.18 |        0.17 |
| scan/types                                          |            0.98 |                  1.10 |           1.29 | 0.99 |       1.10 |       1.08 |        0.97 |
| client/bun-build                                    |           26.56 |                 27.64 |          28.78 |    - |      29.44 |      26.57 |       25.31 |
| client/bun-build: hamur-virtual-client onLoad       |           12.44 |                 13.36 |          13.14 |    - |       7.97 |       7.27 |        7.23 |
| client/bun-build: hamur-transforms onLoad           |       15,520.69 |             16,042.29 |      17,295.53 |    - |  16,833.04 |  15,971.65 |   15,418.25 |
| client/bun-build: hamur-vue-client onLoad           |      188,839.08 |            198,008.10 |     197,950.94 |    - | 203,127.73 | 191,073.88 |  187,009.51 |
| client/bun-build: hamur-css-modules onLoad          |          598.73 |                659.35 |         674.89 |    - |     662.26 |     609.15 |      580.46 |
| client/bun-build: plugin callbacks                  |      205,185.95 |            215,222.39 |     214,865.53 |    - | 220,589.31 | 207,662.55 |  203,007.62 |
| client/env-reads                                    |            1.01 |                  1.08 |           1.14 |    - |       1.17 |       1.02 |        0.99 |
| client/stable-chunks                                |           19.80 |                 21.39 |          22.30 |    - |       5.18 |       4.64 |        4.03 |
| client/stable-chunks/minify                         |           16.08 |                 17.55 |          18.15 |    - |       0.69 |       0.65 |        0.62 |
| client-sizes                                        |            0.55 |                  0.57 |           0.59 | 0.34 |       0.58 |       0.52 |        0.48 |
| server/bun-build                                    |           26.50 |                 29.71 |          30.02 |    - |      31.95 |      28.28 |       26.18 |
| server/bun-build: hamur-server-only-guard onResolve |            3.39 |                  3.70 |           3.77 |    - |       4.00 |       3.57 |        3.31 |
| server/bun-build: hamur-virtual-server onLoad       |           13.92 |                 14.46 |          14.94 |    - |      14.87 |      14.54 |       12.90 |
| server/bun-build: hamur-transforms onLoad           |       14,955.25 |             15,690.84 |      16,618.63 |    - |  16,979.02 |  15,381.02 |   14,400.53 |
| server/bun-build: hamur-vue-server onLoad           |      160,327.98 |            167,973.21 |     176,532.05 |    - | 186,944.08 | 173,701.57 |  157,208.15 |
| server/bun-build: hamur-css-modules onLoad          |          693.67 |                748.61 |         766.71 |    - |     799.41 |     703.11 |      678.97 |
| server/bun-build: plugin callbacks                  |      175,740.44 |            184,425.36 |     193,936.13 |    - | 205,211.13 | 189,803.94 |  172,396.96 |
| prerender/pages                                     |            6.76 |                  7.11 |           6.45 | 5.46 |       7.78 |       6.43 |        5.89 |
| output/public-assets                                |            0.75 |                  0.85 |           0.80 | 0.70 |       0.83 |       0.74 |        0.68 |
| report                                              |            0.46 |                  0.50 |           0.52 | 0.41 |       0.51 |       0.47 |        0.42 |
| size-table                                          |            1.09 |                  1.13 |           1.12 | 0.35 |       1.14 |       1.12 |        1.06 |
| cache/inputs                                        |               - |                     - |           0.27 | 0.26 |       0.32 |       0.28 |        0.25 |
| store/archive                                       |               - |                     - |           4.68 |    - |       4.94 |       4.75 |        4.30 |
| cache/extract                                       |               - |                     - |              - | 1.08 |          - |          - |           - |

same output in another directory: 73,980 files, identical except report.json and trace.json

memo output: identical to a --force build (73,980 files)

memo output: identical to a --force build (73,980 files)

memo output: identical to a --force build (73,980 files)

### Dev rows

A fresh copy of the app and a fresh `hamur dev` per run.

| Row                      | Median ms | Runs, ms               |
| ------------------------ | --------: | ---------------------- |
| dev cold start           |    70,204 | 70,653, 60,529, 70,204 |
| first request, deep page |       164 | 221, 164, 148          |
| second request           |        86 | 83, 86, 91             |
| HMR leaf                 |       714 | 663, 732, 714          |
| HMR util                 |       224 | 260, 224, 218          |
| HMR layout               |     2,358 | > 30 s, 2,355, 2,358   |

Peak RSS of the dev process and its children (`VmHWM` summed over the process group, read at the end of a run): median 8,282 MB, runs 8,186, 8,670, 8,282.

### SSR rows

routes: 4,504 of 4,504 answered 200 with their marker

| Row                    | Median | Runs                   |
| ---------------------- | -----: | ---------------------- |
| cold start, ms         | 36,220 | 45,954, 36,220, 35,369 |
| idle RSS after 1 s, MB |    396 | 393, 397, 396          |
| .output/server, MB     |  421.5 |                        |

| Page | Path             | Req/s | p50 ms | p99 ms | CPU µs per request | Peak RSS MB | 200 of all         |
| ---- | ---------------- | ----: | -----: | -----: | -----------------: | ----------: | ------------------ |
| deep | `/s12/g2/p563`   |   139 | 359.23 | 580.44 |             22,984 |       1,548 | 4,028 of 4,028     |
| data | `/s01/g1/q1/548` |   152 | 322.24 | 557.13 |             21,289 |       1,567 | 4,461 of 4,461     |
| api  | `/api/s01/h3`    | 5,902 |   8.24 |  14.44 |                314 |       1,251 | 177,637 of 177,637 |

`oha` at 50 connections for 10 s after 3 s of warm-up per page, 3 rounds, each round all three pages in a rotated order; medians. CPU is user plus system time of the server process (`/proc/<pid>/stat`) over the run divided by the requests answered; peak RSS is `VmHWM` after resetting it before each run.

<!-- large-app-vue:end -->
