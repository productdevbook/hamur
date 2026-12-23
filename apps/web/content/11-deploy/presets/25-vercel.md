# Vercel

The build writes `.vercel/output/`: `static/` for the files, one Node function for everything else, and `config.json` with routes. Immutable headers, `headers` and `noindex` rules become routes of `config.json`, and so do the 308s that [`app.trailingSlash`](/api-reference/routing-details#trailing-slashes-and-case) gives prerendered pages; the function applies every rule itself too. After the static files, `config.json` answers the `redirect`, `rewrite` and `proxy` rules that a route answers as the function does, so a site of prerendered pages calls no function for them: a redirect whose `**` or `:name` keeps the request query, such as `"/old/**": { redirect: "/new/**" }` (`/old/x?a=1` goes to `/new/x?a=1`), a rewrite such as `"/docs/**": { rewrite: "/**" }`, which serves each prerendered page under `/docs/` from `static/`, and a proxy to an `https:` URL. Vercel adds the request query to the `Location` of every redirect route, so a redirect that drops it stays in the function: a literal target such as `"/install.sh": { redirect: { to: "https://example.com/install.sh", status: 302 } }` (`/install.sh?a=1` goes to `https://example.com/install.sh`) and a target with a `?` of its own. [What each preset writes](/route-rules#what-each-preset-writes) lists what else keeps a rule in the function. Deploy the prebuilt output.

## Reference

|                      |                      |
| -------------------- | -------------------- |
| Preset               | `vercel`             |
| Runs on              | Vercel               |
| `event.runtime.name` | `vercel`             |
| Server target        | `node`               |
| Lifetime, startup    | `request`, `request` |

### Output

```text
.vercel/output/             Build Output API v3
  config.json                routes: immutable headers, headers and noindex rules, redirect, rewrite and proxy rules
  static/                    the public files, under app.baseURL
  functions/
    __hamur.func/            one function for everything else (.vc-config.json, index.mjs)
    __hamur-isr.func/        with an isr rule: the same function, behind every ISR path
```

### Config keys

| Key                      | Default  | What it does                                                                            |
| ------------------------ | -------- | --------------------------------------------------------------------------------------- |
| `vercel.runtime`         | `"node"` | `"node"`, `"bun"` (Bun's runtime on Vercel) or `"edge"` (an Edge Function)              |
| `vercel.functions`       | `{}`     | merged into the function's `.vc-config.json`: `maxDuration`, `memory`, `regions`        |
| `server.cdnPurge.vercel` | unset    | purges tags through Vercel for non-ISR answers; see [Caching and ISR](/caching-and-isr) |

### Skew protection

When the build runs with `VERCEL_SKEW_PROTECTION_ENABLED=1` and `VERCEL_DEPLOYMENT_ID` set (Vercel sets both once skew protection is on for the project), a page is pinned to its deploy. `?dpl=<id>` is added to the URLs of the import map, the entry script and the `modulepreload` and stylesheet links, in server-rendered and prerendered pages and in links the client adds on a navigation; `x-deployment-id: <id>` is sent on Hamur's own requests (server functions, islands, server components, payload files, route manifest and fixed-params files). The version file, document loads and `sw.js` carry neither, so they reach the newest deploy. A URL inside a CSS or JavaScript file and the public files are not pinned. Without the two variables the output is the same as without this feature. Hamur's own `409` compares build ids and never reads the deployment id.

### Detection

The build selects it when `VERCEL` is set, unless `--preset`, `preset` or `HAMUR_PRESET` names another. It is a row of the one table of markers in [Choosing a preset](/deploy#choosing-a-preset).

### Deploy command

`hamur deploy` builds, then runs `vercel deploy --prebuilt --prod`; with `--preview` it runs `vercel deploy --prebuilt`. See [`hamur deploy`](/deploy/platforms/hamur-deploy). The preview command of the preset, which `hamur preview` runs or prints, is `vercel deploy --prebuilt`. The functions run on `nodejs26.x`, which a prebuilt deploy takes from [Vercel CLI 65.8.0 on](https://vercel.com/changelog/node-js-26-lts-is-now-generally-available-on-vercel).

### Source maps

Unset, the preset writes no server maps. With `build.sourcemap: { server: "linked" }` on the Node and Bun runtimes the function is copied with them, so the `//# sourceMappingURL=` comment at the end of each file names a file that is there. On Node the entry calls `process.setSourceMapsEnabled(true)` and a logged stack names your files, at 17.5 to 35 MB more memory after the first logged stack; Bun reads linked maps itself. The maps count toward the 250 MiB of the function (`HAMUR_W2087`), and `serverSources: true` makes them about four times larger. With `vercel.runtime: "edge"` and in the Edge Function bundle of a `function: { runtime: "edge" }` rule no map is written: asked for, the build warns (`HAMUR_W2124`).

### Limits

- Runs: streamed answers, private `app/env.ts` entries read at run time.
- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, `server.metrics`, image transforms at run time, Durable Object classes.
- Platform image service: `vercel` (what `provider: "auto"` picks).
- `scheduledTasks` become Vercel Cron Jobs and need `CRON_SECRET`; `tasks.queue` uses Vercel Queues (beta); `tasks.runOnStart` does not run. The request body limit is 4.5 MB.
- With `vercel.runtime: "edge"`, private env entries are experimental and storage drivers that need Node or Bun fail the build; with `"bun"`, `server.pubsub` and `tasks.queue` are refused.
- The server output (`.output/server/`, for the Node and Bun runtimes) is at most 250 MiB uncompressed ([source](https://vercel.com/docs/functions/limitations)); `hamur build` warns above it (`HAMUR_W2087`).
- With `vercel.runtime: "edge"` the server output is an Edge Function: at most 1 MiB after gzip on the Hobby plan (2 MiB on Pro, 4 MiB on Enterprise; [source](https://vercel.com/docs/functions/runtimes/edge)). `hamur build` checks it against the Hobby limit and warns above it (`HAMUR_W2087`).

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

`vercel.functions` in the config is merged into the function's `.vc-config.json`, for example `vercel: { functions: { maxDuration: 800, regions: ["fra1"] } }`. `runtime`, `handler`, `launcherType`, `shouldAddHelpers` and `supportsResponseStreaming` stay Hamur's. A value that is not an object fails when the config loads. `getRequestIP(event)` returns the first `x-real-ip` value, which Vercel sets to the client address.

`vercel.runtime: "bun"` runs the function on Vercel's Bun runtime (Beta) instead of Node (the default, `"node"`). The server is built for the `bun` target, the function module calls `Bun.serve()` once when it loads, which is how Vercel detects a Bun function, and `.vc-config.json` gets `runtime: "bun1.x"` and `bunVersion: "1.x"`. The `redis` and `sqlite` storage drivers then run on the preset; `argon2id` stays refused. `server.pubsub` and `tasks.queue` fail the build: a function ends with its response, and the queue consumer is a Node function. The `vercel` workflow deploys a Bun fixture as a preview to check that Vercel accepts the output.

`vercel.runtime: "edge"` runs the whole app in a Vercel Edge Function. The server is built for the `browser` target (no `node:` module, as on `cloudflare`), `.vc-config.json` is `{ "runtime": "edge", "entrypoint": "index.mjs" }` (plus `regions` when `vercel.functions.regions` is set), and the function default-exports `(request, context) => Response`; `context.waitUntil` is Vercel's and `getRequestIP(event)` is the first `x-real-ip` value. Storage drivers that need Bun or Node (`fs`, `sqlite`, `redis`) fail the build: `Storage mount "data" uses the "sqlite" driver, which the "vercel-edge" preset cannot run (it runs on: bun, static)`; `tasks.queue` and `isr` rules fail it too. A `function` rule with `runtime: "edge"` runs only its paths in an Edge Function (a second bundle of the same app in `.output/server-edge/`, copied to `functions/__hamur-<hash>.func`) and leaves the rest on the Node function, so the storage check applies for both. The `vercel` workflow deploys an edge fixture as a preview.

A `function` route rule runs the paths of its pattern in a function of their own: `"/api/export/**": { function: { maxDuration: 300 } }` writes `functions/__hamur-<hash>.func`, a copy of `__hamur.func` whose `.vc-config.json` is the main one with `maxDuration: 300` over it (`vercel.functions` and `vercel.runtime` apply as they do there), and a `config.json` route `^/api/export(?:/(.*))?$` to it after the static files and the `isr` routes and before the catch-all. Rules with the same setting share one function; where patterns overlap, the most specific is routed first. See [Route rules](/route-rules#function-rule).

`vercel.config.images` in the config is merged into the `images` of `config.json`, for example `vercel: { config: { images: { minimumCacheTTL: 3600 } } }`. `@hamur/image` writes `images` there for its `vercel` provider and its keys win. `vercel.config` that is not an object fails when the config loads.

@include samples/deploy-vercel.sh

## ISR on Vercel

What `isr` and revalidation do on each preset is in [Caching and ISR](/caching-and-isr#isr).

Each [`isr` route rule](/route-rules#isr-routes) becomes a Vercel ISR function with its `prerender-config.json`. Vercel revalidates the page in the background after `isr` seconds, and on demand when a request carries the build's bypass token.

- Set `HAMUR_ISR_BYPASS_TOKEN` at build to a secret of at least 32 characters. A shorter one fails the build: `HAMUR_E2151 HAMUR_ISR_BYPASS_TOKEN must be at least 32 characters (got 12)`. Unset, the build makes one and warns: `HAMUR_ISR_BYPASS_TOKEN is not set; this build generated one, so only its own functions can revalidate its ISR pages`. The token goes into the server bundle, never into the client. Set at run time, `HAMUR_ISR_BYPASS_TOKEN` wins over the build's.
- `revalidatePath("/blog/hello")` and `invalidateRouteCache(url)` for a path under an `isr` rule also send `HEAD https://$VERCEL_URL/blog/hello` with `x-prerender-revalidate: <token>`, so Vercel renders the page again. A path under no `isr` rule sends nothing. A failed request is logged as a cache error. With Deployment Protection on, enable Protection Bypass for Automation: Vercel then sets `VERCEL_AUTOMATION_BYPASS_SECRET` and the request sends it as `x-vercel-protection-bypass`. Without it the request answers 401 and the function warns once, naming that variable.
- A query string is not part of the ISR cache key: `/blog/hello?ref=x` is the same page as `/blog/hello`, unless the rule lists names in `cache.allowQuery`. With `cache.allowQuery: true`, or a list with both `signature` and `expires`, a request that carries both (a link of [`signURL`](/api-reference/server#signurl-verifysignedurl)) is answered by the main function, since Vercel stores what an ISR function answers even when it is `private, no-store`.
- `revalidatePath("/blog/[slug]", "page")`, `"layout"` and `revalidateTag` reach Vercel's ISR cache only through the [tag purge](/api-reference/storage-details#cdn-tags-and-purge) of `server.cdnPurge.vercel` and the `HEAD` above. The first such `revalidatePath` call warns once: `revalidatePath("/blog/[slug]", "page") reaches Vercel's ISR cache only with server.cdnPurge.vercel`. Vercel reads no header of an ISR answer, so an `isr` answer carries no cache tags and the purge does not reach Vercel's ISR copies either; only a concrete path revalidates there, through the `HEAD` above.
- A path under a `basicAuth` or `ipRestriction` rule has no ISR function: `config.json` sends it to the main function before any ISR route, the function checks the rule and Vercel keeps no copy. The same holds for an `isr` path whose `rewrite` may lead to one, and for one that `basicAuth: false` opens inside the rule's pattern: Vercel's CDN keeps no copy of it, so `revalidatePath` reaches the only one there is. The page is cached by the app only, and under `basicAuth` it renders for each request.
- In an app with an access rule, the `cache-control` and CDN cache headers of route rules are `config.json` headers only for paths that no access rule covers and that are written without a percent-encoded character. For every other path the function sets them on its own answers.
- In an app with tenants an `isr` rule fails the build; use `swr` or `cache` ([Caching and ISR](/caching-and-isr#isr)).
- A pattern with a regex constraint, a method key or a condition cannot be routed by `config.json`, so its paths are answered by the main function without Vercel's ISR cache.
