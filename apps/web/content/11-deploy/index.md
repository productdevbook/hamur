# Deploy

A preset shapes `.output/` for one platform. Each preset and each host alias has a page under [Presets](#presets) with its output tree, config keys, detection marker, deploy command and limits; the pages under [Platforms](#platforms) cover what several presets share, and [Recipes](#recipes) build Workers features end to end. Tabs that are open while you deploy are covered in [Deploys and version skew](/version-skew).

## Choosing a preset

Choose it with `--preset`, `preset` in the config or the `HAMUR_PRESET` variable. Without any of them the build reads the environment: the first row of this table whose variable is set (non-empty) wins, platform presets before host aliases, and with no match the preset is `bun`. A preset whose platform offers no stable Node 26 yet stops the build with [HAMUR_E2489](/errors/HAMUR_E2489), detected or named: `aws-amplify`, `azure-swa`, `edgeone-pages`, `zeabur`, `stormkit`, `koyeb`, `cleavr` and `flightcontrol`. A preset of your own is never detected; see [Write your own preset](/deploy/platforms/define-preset).

| Marker                                  | Preset                                                         |
| --------------------------------------- | -------------------------------------------------------------- |
| `VERCEL`                                | [`vercel`](/deploy/presets/vercel)                             |
| `NETLIFY`                               | [`netlify`](/deploy/presets/netlify)                           |
| `WORKERS_CI`                            | [`cloudflare`](/deploy/presets/cloudflare)                     |
| `CF_PAGES`                              | [`cloudflare-pages`](/deploy/presets/cloudflare-pages)         |
| `AWS_APP_ID`                            | [`aws-amplify`](/deploy/presets/aws-amplify)                   |
| `INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN` | [`azure-swa`](/deploy/presets/azure-swa)                       |
| `FIREBASE_APP_HOSTING`                  | [`firebase-app-hosting`](/deploy/presets/firebase-app-hosting) |
| `EO_PAGES_CI`                           | [`edgeone-pages`](/deploy/presets/edgeone-pages)               |
| `ZEABUR`                                | [`zeabur`](/deploy/presets/zeabur)                             |
| `STORMKIT`                              | [`stormkit`](/deploy/presets/stormkit)                         |
| a variable that starts with `ZEPHYR_`   | [`zephyr`](/deploy/presets/zephyr)                             |
| `GITHUB_PAGES` and `GITHUB_ACTIONS`     | [`github-pages`](/deploy/presets/github-pages)                 |
| `RENDER`                                | [`render`](/deploy/presets/render)                             |
| `KOYEB_APP_NAME`                        | [`koyeb`](/deploy/presets/koyeb)                               |
| `DYNO`                                  | [`heroku`](/deploy/presets/heroku)                             |
| `CLEAVR`                                | [`cleavr`](/deploy/presets/cleavr)                             |
| `FLIGHTCONTROL`                         | [`flightcontrol`](/deploy/presets/flightcontrol)               |
| `PLATFORM_APPLICATION_NAME`             | [`upsun`](/deploy/presets/upsun)                               |
| `ZEROPS_PROJECT_ID`                     | [`zerops`](/deploy/presets/zerops)                             |
| `ALWAYSDATA_HTTPD_PORT`                 | [`alwaysdata`](/deploy/presets/alwaysdata)                     |
| `APP_PLATFORM`                          | [`digitalocean`](/deploy/presets/digitalocean)                 |
| `K_SERVICE`                             | [`cloud-run`](/deploy/presets/cloud-run)                       |

`GITHUB_ACTIONS` alone selects nothing, because every GitHub Actions job sets it, and `gitlab-pages` has no marker for the same reason with `GITLAB_CI`. `hamur generate` builds the `-static` variant of the preset the build selects (`vercel-static`, `netlify-static`, `cloudflare-static`, `cloudflare-pages-static`, `zeabur-static`), else the selected preset when it prerenders (`github-pages`, `gitlab-pages`), else `static`; see [Static](/deploy/presets/static).

## Presets

The last column says what proves the preset in Hamur's CI: **deployed** presets are deployed to the platform every night from `main`, before every release and on every pull request that changes a preset, **run** presets pass the conformance suite, **built** presets have tests of the shape of their output. Each preset page lists the jobs behind its tier.

| Preset                                                               | Output                                                                                              | Runs on                                               | Tier and job                                                       |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------ |
| [`bun`](/deploy/presets/bun)                                         | `.output/server/index.mjs` and `.output/public/`                                                    | Bun                                                   | run: `check.yml#conformance`                                       |
| [`node`](/deploy/presets/node)                                       | the same layout                                                                                     | Node 26 (LTS) or newer                                | run: `check.yml#conformance`                                       |
| [`static`](/deploy/presets/static)                                   | `.output/public/`, every route prerendered                                                          | any static host                                       | run: `check.yml#conformance`                                       |
| [`cloudflare`](/deploy/presets/cloudflare)                           | a Workers module, `.output/wrangler.json`                                                           | Cloudflare Workers                                    | deployed: `cloudflare-smoke.yml#cloudflare-deploy`                 |
| [`cloudflare-static`](/deploy/presets/cloudflare-static)             | `.output/public/` and `.output/wrangler.json`, every route prerendered                              | Cloudflare Workers assets, static                     | built: `packages/hamur/src/presets/static-variants.test.ts`        |
| [`cloudflare-pages`](/deploy/presets/cloudflare-pages)               | `.output/public/` with `_worker.js/index.js` and `_routes.json`                                     | Cloudflare Pages                                      | built: `packages/hamur/src/presets/cloudflare-pages.test.ts`       |
| [`cloudflare-pages-static`](/deploy/presets/cloudflare-pages-static) | `.output/public/` with `_headers` and `_redirects`, every route prerendered                         | Cloudflare Pages, static                              | built: `packages/hamur/src/presets/static-variants.test.ts`        |
| [`vercel`](/deploy/presets/vercel)                                   | `.vercel/output/` (Build Output API v3)                                                             | Vercel                                                | deployed: `vercel.yml#vercel-deploy`                               |
| [`vercel-static`](/deploy/presets/vercel-static)                     | `.vercel/output/` (`config.json`, `static/`), every route prerendered                               | Vercel, static                                        | built: `packages/hamur/src/presets/static-variants.test.ts`        |
| [`netlify`](/deploy/presets/netlify)                                 | `.netlify/v1/functions/server/` and `dist/`                                                         | Netlify                                               | deployed: `netlify-smoke.yml#netlify-deploy`                       |
| [`netlify-static`](/deploy/presets/netlify-static)                   | `dist/` with `_headers` and `_redirects`, every route prerendered                                   | Netlify, static                                       | built: `packages/hamur/src/presets/static-variants.test.ts`        |
| [`netlify-edge`](/deploy/presets/netlify-edge)                       | `.netlify/v1/edge-functions/server/server.mjs` and `dist/`                                          | Netlify Edge Functions                                | deployed: `netlify-smoke.yml#netlify-deploy`                       |
| [`standard`](/deploy/presets/standard)                               | `.output/server/index.mjs` with `export default { fetch(request, ctx?) }`, and `.output/public/`    | any host that calls a `fetch` export                  | run: `check.yml#conformance`                                       |
| [`node-middleware`](/deploy/presets/node-middleware)                 | `.output/server/index.mjs` with `export { handler, fetch, close, middleware }`                      | a Node server that hosts Hamur next to its own routes | built: `packages/hamur/src/presets/node-middleware.test.ts`        |
| [`aws-lambda`](/deploy/presets/aws-lambda)                           | `.output/server/index.mjs` with `export { handler }`, and `.output/public/`                         | AWS Lambda behind API Gateway or a function URL       | run: `check.yml#conformance`                                       |
| [`lambda-edge`](/deploy/presets/lambda-edge)                         | `.output/server/index.mjs` with `export { handler }`, and `.output/public/`                         | a Lambda@Edge origin-request trigger of CloudFront    | built: `packages/hamur/src/presets/lambda-edge.test.ts`            |
| [`aws-amplify`](/deploy/presets/aws-amplify)                         | `.amplify-hosting/` (`deploy-manifest.json`, `static/`, `compute/default/`)                         | AWS Amplify Hosting                                   | built: `packages/hamur/src/presets/aws-amplify.test.ts`            |
| [`azure-swa`](/deploy/presets/azure-swa)                             | `.output/server/` (an Azure Functions v4 app) and `.output/public/` with `staticwebapp.config.json` | Azure Static Web Apps                                 | built: `packages/hamur/src/presets/azure.test.ts`                  |
| [`azure-functions`](/deploy/presets/azure-functions)                 | `.output/server/` (an Azure Functions v4 app)                                                       | Azure Functions                                       | built: `packages/hamur/src/presets/azure.test.ts`                  |
| [`edgeone-pages`](/deploy/presets/edgeone-pages)                     | `.edgeone/` (`assets/`, `cloud-functions/ssr-node/handler.js` and `config.json`)                    | Tencent EdgeOne Pages                                 | built: `packages/hamur/src/presets/edgeone.test.ts`                |
| [`zeabur`](/deploy/presets/zeabur)                                   | `.zeabur/output/` (`config.json`, `functions/__hamur.func/`, `static/`)                             | Zeabur                                                | built: `packages/hamur/src/presets/zeabur-stormkit-zephyr.test.ts` |
| [`zeabur-static`](/deploy/presets/zeabur-static)                     | `.zeabur/output/` (`config.json`, `static/`), every route prerendered                               | Zeabur, static                                        | built: `packages/hamur/src/presets/static-variants.test.ts`        |
| [`stormkit`](/deploy/presets/stormkit)                               | `.stormkit/` (`public/`, `server/index.mjs` with `export { handler }`)                              | Stormkit                                              | built: `packages/hamur/src/presets/zeabur-stormkit-zephyr.test.ts` |
| [`zephyr`](/deploy/presets/zephyr)                                   | `.output/server/index.mjs` with `export default { fetch(request, ctx?) }`, and `.output/public/`    | Zephyr Cloud                                          | built: `packages/hamur/src/presets/zeabur-stormkit-zephyr.test.ts` |
| [`firebase-app-hosting`](/deploy/presets/firebase-app-hosting)       | the `node` layout and `.apphosting/bundle.yaml`                                                     | Firebase App Hosting                                  | built: `packages/hamur/src/presets/firebase.test.ts`               |
| [`iis-node`](/deploy/presets/iis-node)                               | the `node` layout, `.output/web.config` and `.output/server/index.cjs`                              | IIS with the iisnode module                           | built: `packages/hamur/src/presets/iis.test.ts`                    |
| [`iis-handler`](/deploy/presets/iis-handler)                         | the `node` layout and `.output/web.config`                                                          | IIS with HttpPlatformHandler                          | built: `packages/hamur/src/presets/iis.test.ts`                    |
| [`github-pages`](/deploy/presets/github-pages)                       | `.output/public/` with `.nojekyll` and `404.html`                                                   | GitHub Pages                                          | built: `packages/hamur/src/presets/static-variants.test.ts`        |
| [`gitlab-pages`](/deploy/presets/gitlab-pages)                       | `.output/public/`, and `public/` at the app root with `gitlabPages.publicDir`                       | GitLab Pages                                          | built: `packages/hamur/src/presets/static-variants.test.ts`        |
| [`bun-compile`](/deploy/presets/bun-compile)                         | `.output/<name>`, one executable, and `.output/public/`                                             | any host that runs a binary                           | built: `packages/hamur/src/presets/bun-compile.test.ts`            |
| [`render`](/deploy/presets/render)                                   | the `node` layout                                                                                   | Render (a host alias of `node`)                       | run: `check.yml#conformance`                                       |
| [`koyeb`](/deploy/presets/koyeb)                                     | the `node` layout                                                                                   | Koyeb (a host alias of `node`)                        | run: `check.yml#conformance`                                       |
| [`heroku`](/deploy/presets/heroku)                                   | the `node` layout                                                                                   | Heroku (a host alias of `node`)                       | run: `check.yml#conformance`                                       |
| [`cleavr`](/deploy/presets/cleavr)                                   | the `node` layout                                                                                   | Cleavr (a host alias of `node`)                       | run: `check.yml#conformance`                                       |
| [`flightcontrol`](/deploy/presets/flightcontrol)                     | the `node` layout                                                                                   | Flightcontrol (a host alias of `node`)                | run: `check.yml#conformance`                                       |
| [`upsun`](/deploy/presets/upsun)                                     | the `node` layout                                                                                   | Upsun (a host alias of `node`)                        | run: `check.yml#conformance`                                       |
| [`zerops`](/deploy/presets/zerops)                                   | the `node` layout                                                                                   | Zerops (a host alias of `node`)                       | run: `check.yml#conformance`                                       |
| [`alwaysdata`](/deploy/presets/alwaysdata)                           | the `node` layout                                                                                   | Alwaysdata (a host alias of `node`)                   | run: `check.yml#conformance`                                       |
| [`digitalocean`](/deploy/presets/digitalocean)                       | the `node` layout                                                                                   | DigitalOcean App Platform (a host alias of `node`)    | run: `check.yml#conformance`                                       |
| [`cloud-run`](/deploy/presets/cloud-run)                             | the `node` layout                                                                                   | Cloud Run (a host alias of `node`)                    | run: `check.yml#conformance`                                       |

Every build also writes `.output/hamur.json`, which records the preset (and the host alias) that was built, for `hamur preview` and `hamur deploy --prebuilt`.

Files under `/_hamur/` are sent with `Cache-Control: public, max-age=31536000, immutable`; on `vercel`, `vercel-static` and `edgeone-pages` only those whose name holds a hash, and an answer of the function, such as `/_hamur/openapi.json`, keeps its own header. Files from `public/` get `max-age=0, must-revalidate` and an `ETag`. On the `bun` and `node` presets the build writes `.output/server/public-assets.json` with the size and a SHA-256 based strong `ETag` of every file, so an unchanged file answers `304` after a new deploy and on every instance. With `build.compressPublic: true` the build also writes `.br`, `.zst` and `.gz` copies of text, JSON, SVG, font and WASM files of 1 KiB or more (an object such as `{ brotli: true }` turns on only the codings set to `true`), and the presets serve them by `Accept-Encoding`, `br` first. A file with a precompressed copy is always answered with `Vary: Accept-Encoding`.

## Preset features

Each preset says whether it runs seven features: `stable`, `experimental` or `unsupported`. `hamur build` compares that with what the app uses and prints one line per conflict: an error for WebSockets, `server.pubsub` and Durable Object classes on a preset that does not run them, a warning for `server.metrics` and private env entries, and for any of these marked `experimental`. `streaming` and `imageTransforms` print no line. Pages are streamed by default, so the build cannot tell an app that needs it: where `streaming` is unsupported, a page is sent whole once it is complete, and an endless answer such as an open event stream never arrives. Where `imageTransforms` is unsupported, [`@hamur/image`](/image) makes its variants during the build or uses the platform's service. The table is read from the presets in the code (S stable, E experimental, – unsupported); `vercel` and `aws-lambda` are rows that an option moves, shown with their defaults.

| Preset                                                                                                                                                      | websockets | pubsub | streaming | metrics | imageTransforms | envSecrets | durableObjects |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------ | --------- | ------- | --------------- | ---------- | -------------- |
| `bun`, `bun-compile`                                                                                                                                        | S          | S      | S         | S       | S               | S          | –              |
| `node`, `render`, `koyeb`, `heroku`, `cleavr`, `flightcontrol`, `upsun`, `zerops`, `alwaysdata`, `digitalocean`                                             | S          | –      | S         | S       | –               | S          | –              |
| `static`, `vercel-static`, `netlify-static`, `cloudflare-pages-static`, `cloudflare-static`, `lambda-edge`, `zeabur-static`, `github-pages`, `gitlab-pages` | –          | –      | –         | –       | –               | –          | –              |
| `vercel`                                                                                                                                                    | –          | –      | S         | –       | –               | S          | –              |
| `netlify`                                                                                                                                                   | –          | –      | S         | –       | –               | S          | –              |
| `netlify-edge`                                                                                                                                              | –          | –      | S         | –       | –               | E          | –              |
| `cloudflare`                                                                                                                                                | S          | –      | S         | –       | –               | S          | S              |
| `cloudflare-pages`, `aws-amplify`, `firebase-app-hosting`                                                                                                   | –          | –      | S         | –       | –               | S          | –              |
| `standard`, `node-middleware`                                                                                                                               | –          | –      | S         | –       | –               | E          | –              |
| `aws-lambda`, `azure-swa`, `azure-functions`                                                                                                                | –          | –      | –         | –       | –               | S          | –              |
| `stormkit`                                                                                                                                                  | –          | –      | –         | –       | –               | E          | –              |
| `edgeone-pages`, `zeabur`, `zephyr`                                                                                                                         | –          | –      | E         | –       | –               | E          | –              |
| `iis-node`, `iis-handler`                                                                                                                                   | –          | –      | S         | S       | –               | S          | –              |
| `cloud-run`                                                                                                                                                 | S          | –      | S         | –       | –               | S          | –              |

The Limits section of each preset page lists the same levels in words, with the schedule, queue and body limits the platform sets.

## Platforms

On Cloudflare, Vercel, Netlify and the other platforms, HTTP/2 and HTTP/3 are the platform's; `server.http2` and `server.http3` are read by `bun` only ([HTTP/2 and HTTP/3](/deploy/presets/bun#http2-and-http3)).

- [Workers events](/deploy/platforms/workers-events): `scheduled`, `queue`, `email` and `tail` on the `cloudflare` preset.
- [Dev bindings and typed env](/deploy/platforms/dev-bindings): the Cloudflare bindings in `hamur dev`, `event.runtime.env` types and `useRuntimeEnv()`.
- [Server entry exports and pipeline](/deploy/platforms/server-entry): `fetch`, `listen` and `renderPage` of the built entry, and `defineServer` `fetch` with `hamur/pipeline`.
- [`renderPage`](/deploy/platforms/render-page): render a page from a `Request`.
- [Mounting apps](/deploy/platforms/mounting): `fromWebHandler`, `fromNodeHandler` and `server.fallbackProxy`.
- [Service bindings](/deploy/platforms/service-bindings): one Worker calls another with `createFetch({ binding })`.
- [Traced externals](/deploy/platforms/traced-externals): packages that stay outside the bundle.
- [Docker](/deploy/platforms/docker): `hamur build --docker`.
- [`hamur deploy`](/deploy/platforms/hamur-deploy) and [`hamur preview --check`](/deploy/platforms/preview-check).
- [Write your own preset](/deploy/platforms/define-preset): `definePreset`.
- [Capacitor and Tauri](/deploy/platforms/native-shells): the `static` preset inside a native shell.

## Recipes

- [Workers AI](/deploy/recipes/workers-ai): `event.runtime.env.AI.run`.
- [Vectorize](/deploy/recipes/vectorize): `env.VECTORIZE.query`.
- [Browser Rendering](/deploy/recipes/browser-rendering): `env.BROWSER`.
- [An AI answer as a stream](/deploy/recipes/ai-stream): Workers AI with `createEventStream`.

## Caching per preset

| Preset                           | `isr`                             | Revalidation                                                                                        | CDN tag header                             |
| -------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `bun`, `node`                    | the server's page cache           | `revalidateTag`, `revalidatePath` and the endpoint reach the mounts                                 | none                                       |
| `vercel`                         | a Vercel ISR function per pattern | a concrete path through the bypass token; tags through `server.cdnPurge.vercel` for non-ISR answers | `Vercel-Cache-Tag`, not on an `isr` answer |
| `netlify`                        | Netlify's durable cache           | tags and paths through `server.cdnPurge.netlify`                                                    | `Netlify-Cache-Tag`                        |
| `cloudflare`, `cloudflare-pages` | the Worker's `swr` cache          | the mounts you configure; `server.cdnPurge.cloudflare` for the zone's own cache                     | none                                       |
| `static`                         | a file, with a warning            | none: no server                                                                                     | none                                       |

The reasons, the limits and the several-instance case are in [Caching and ISR](/caching-and-isr#revalidation-by-preset).

## Tasks, queues and request limits per preset

Schedules, queues and body limits differ by platform; each is described where you use it.

| Preset             | `scheduledTasks`             | `tasks.queue`                          | `tasks.runOnStart` | Request body limit                      |
| ------------------ | ---------------------------- | -------------------------------------- | ------------------ | --------------------------------------- |
| `bun`, `node`      | in process, UTC              | no (in-process `enqueue`, not durable) | yes                | `server.maxRequestBodySize`, 128 MiB    |
| `cloudflare`       | `triggers.crons`             | Cloudflare Queues                      | no                 | 100 MB (Free, Pro) to 5 GB (Enterprise) |
| `cloudflare-pages` | no                           | no                                     | no                 | 100 MB (Free, Pro) to 5 GB (Enterprise) |
| `standard`         | no                           | no                                     | no                 | the host's                              |
| `vercel`           | `crons`, needs `CRON_SECRET` | Vercel Queues (beta)                   | no                 | 4.5 MB                                  |
| `netlify`          | scheduled functions          | no                                     | no                 | 6 MB                                    |
| `static`           | no                           | no                                     | in the build       | not a server                            |

See [Tasks](/tasks) for the weekday rule of cron expressions, and [Blob](/blob#one-request) for uploads under these limits. Files a browser uploads to storage directly (`direct: true`, presigned URLs) do not pass the function.

## Route rules

`routeRules` keys are path patterns: `/about`, `/api/*` for one segment, `/blog/**` for `/blog` and everything below. Rules from several matching patterns merge, and the most specific one wins.

@include samples/route-rules-config.ts

| Rule           | Effect                                                                                                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `prerender`    | render the route at build time                                                                                                                                                                                   |
| `ssr: false`   | send the single-page shell for the route                                                                                                                                                                         |
| `swr`, `cache` | cache the render; see [Storage and cache](/storage-and-cache). A cached answer also gets a `Cache-Control: public, s-maxage=…` header for the CDN, see [CDN headers](/api-reference/storage-details#cdn-headers) |
| `headers`      | add response headers                                                                                                                                                                                             |
| `redirect`     | `Location` with status 307, or the `status` you give; `**` in `to` is what `**` matched                                                                                                                          |
| `rewrite`      | answer with another app path while the URL stays; see [Rewrites](/route-rules#rewrites)                                                                                                                          |
| `cors`         | see [Sessions and security](/sessions-and-security)                                                                                                                                                              |
| `proxy`        | forward the request with `fetch`; `**` works as in `redirect`; see [Proxy](/deploy#proxy)                                                                                                                        |
| `noindex`      | `X-Robots-Tag: noindex`                                                                                                                                                                                          |

Set `cache`, `swr`, `prerender`, `ssr`, `cors` or `noindex` to `false` to turn a broader rule off; `redirect`, `proxy` and `headers` do not take `false`. Rules run after static files and before server middleware, in the order redirect, rewrite, proxy, middleware. On every server preset Hamur applies the rules itself. Vercel gets `headers` rules in `config.json`, and Netlify, Cloudflare and `static` get `headers` and `redirect` rules in `_headers` and `_redirects`; these apply to static files. Vercel's `config.json` and Netlify's and Cloudflare's `_redirects` also answer the `redirect`, `rewrite` and `proxy` rules they can answer as the function does, without calling it; [What each preset writes](/route-rules#what-each-preset-writes) says which. Each path appears once in those files: for a path with several redirects the most specific wins, and the `headers` of several rules for one path are merged, the more specific value replacing a header of the same name. `cors`, `swr` and `cache` always run in the function, and so does `proxy` except as [Proxy](/deploy#proxy) says for Vercel and Netlify.

Keys with a method (`GET /feed`), `:name` params, conditions, the `redirects` file and what each preset writes for them are on [Route rules and prerender](/route-rules). So are the prerender reports, `entries`, `prerender.errorPages` and `app/redirect`.

### Proxy

A `proxy` rule sends the request to the target with `fetch` and streams the upstream answer back. The details:

- The upstream sees its own `host`, not the visitor's.
- The request's query is added to the target unless the target has a `?` of its own.
- Hop-by-hop headers (`connection`, `keep-alive`, `te`, `upgrade` and the others, and every header named in `connection`) are dropped in both directions. `accept-encoding` is dropped from the request, and `content-encoding` and `content-length` from the answer, because `fetch` has already decoded the body.
- A redirect from the upstream is passed to the visitor as it is, with its `Location` and `Set-Cookie` headers; it is not followed.
- An upstream that cannot be reached answers 502, as JSON or as the error page, with the rule's CORS headers.
- The `static` build drops `proxy` rules and warns about it; every server preset runs them.
- On `vercel`, a rule with an absolute `https:` target, such as `"/docs/**": { proxy: "https://docs.example.com/docs/**" }`, is written into `config.json` as a rewrite, its path, `**` and `:name` filled from the request, and Vercel's CDN proxies it without a function call. On `netlify` an absolute `http:` or `https:` target is a `_redirects` line `/docs/* https://docs.example.com/docs/:splat 200`, which Netlify proxies. A static file or page at the same path is served first, as it is when the function proxies. The platform does not drop hop-by-hop headers, and the rule runs before the function's `request` hook, so such a rule stays in the function when it or any rule that can match the same paths sets `headers`, `noindex`, `cors`, `basicAuth`, `ipRestriction`, `rateLimit`, `bodyLimit`, `timeout` or `originCheck`, or a `redirect` or `rewrite` that stays in the function. It also stays in the function for a relative target, a target with a `?`, a method key, a regex constraint and, on `vercel`, an `http:` target. A value that would leave the target's path (a `..` segment, an encoded `/`) matches no Vercel route, so the function answers it with 400. A target can start with an env entry; see [A target from the environment](/route-rules#a-target-from-the-environment).
