# Netlify

The build writes `dist/`, the folder to publish, with `_headers` and `_redirects`, and a self-contained function in `.netlify/v1/functions/server/`: `server.mjs` and `app/`, a copy of `.output/server/`, so the function needs nothing else from the project. Files win over the function. `_redirects` also answers the `rewrite` rules and the `proxy` rules with an absolute target that it answers as the function does, as `<from> <to> 200` lines, so Netlify serves `"/docs/**": { rewrite: "/**" }` from `dist/` and proxies without a function call; see [What each preset writes](/route-rules#what-each-preset-writes). Set the publish directory to `dist`. Hamur writes no `netlify.toml`, and removes the `.netlify/functions-internal/server.mjs` an older build left.

## Reference

|                      |                      |
| -------------------- | -------------------- |
| Preset               | `netlify`            |
| Runs on              | Netlify              |
| `event.runtime.name` | `netlify`            |
| Server target        | `node`               |
| Lifetime, startup    | `request`, `request` |

### Output

```text
dist/                       the publish directory
  _headers, _redirects       from your route rules
  ...                        the public files and /_hamur/, under app.baseURL
.netlify/v1/functions/server/
  server.mjs
  app/                       a copy of .output/server/
```

### Config keys

| Key                       | Default | What it does                                                                                                                 |
| ------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `netlify.edge`            | `false` | `true` is the same as `--preset netlify-edge`                                                                                |
| `netlify.functions`       | `{}`    | merged into the function's `config` in `server.mjs`: `region`, `memory`, `vcpu`; `path` and `preferStatic` stay the preset's |
| `server.cdnPurge.netlify` | unset   | purges tags and paths through Netlify; see [Caching and ISR](/caching-and-isr)                                               |

### Detection

The build selects it when `NETLIFY` is set, unless `--preset`, `preset` or `HAMUR_PRESET` names another. It is a row of the one table of markers in [Choosing a preset](/deploy#choosing-a-preset).

### Deploy command

`hamur deploy` builds, then runs `netlify deploy --no-build --dir dist --prod`; with `--preview` it runs `netlify deploy --no-build --dir dist`. See [`hamur deploy`](/deploy/platforms/hamur-deploy). The preview command of the preset, which `hamur preview` runs or prints, is `netlify dev --dir dist`.

### Source maps

Unset, the preset writes no server maps, and the function holds none. `build.sourcemap: { server: "linked" }` writes them into the function and the entry calls `process.setSourceMapsEnabled(true)`, so a logged stack names your files, at 17.5 to 35 MB more memory after the first logged stack. They add to the size of the function, and `serverSources: true` makes them about four times larger. The Netlify Edge preset (`netlify-edge`) writes none and strips the comment.

### Limits

- Runs: streamed answers, private `app/env.ts` entries read at run time.
- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, `server.metrics`, image transforms at run time, Durable Object classes.
- Platform image service: `netlify` (what `provider: "auto"` picks).
- `scheduledTasks` run as scheduled functions; `tasks.queue` and `tasks.runOnStart` do not apply. A scheduled function waits for `ctx.waitUntil` work, including work added while other promises settle. The request body limit is 6 MB.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

`netlify.functions` in the config is merged into the function's `config`, for example `netlify: { functions: { region: "fra", memory: "2gb" } }`. `path` and `preferStatic` stay Hamur's. Netlify takes only literal values there, so the build writes the merged object into `server.mjs` as JSON. A value that is not an object fails when the config loads. Hamur needs Node 26, so the build writes `nodeVersion: "26"` there; Netlify reads it from `netlify-cli` 27.32.1 on. An older CLI gives the function another Node, and one below 26 fails to load with [HAMUR_E2086](/errors/HAMUR_E2086). Synchronous execution stops at 60 seconds on Netlify, whatever the config says.

A page or route under a `basicAuth` or `ipRestriction` rule is cached by the app only: its answer has no `Netlify-CDN-Cache-Control`, with `isr` too, and the function checks the rule on each request before its own cache answers. Under `basicAuth` the page renders for each request ([ISR routes](/route-rules#isr-routes)).

In an app with tenants (`site.tenants` or a tenant source) the CDN keeps no answer of a `swr` or `cache` rule: every request reaches the function, whose own cache answers it, and an `isr` rule fails the build. A public cache header you set yourself is sent, and Netlify may then give one tenant's answer to another ([Caching and ISR](/caching-and-isr#revalidation-by-preset)).

`getRequestIP(event)` returns Netlify's `context.ip`.

A `function` route rule writes a function file for each distinct setting, `.netlify/v1/functions/hamur-fn-<hash>.mjs`, which serves the same app with `config.path` set to the rule's patterns (`/api/export/**` is `/api/export` and `/api/export/*`). `memory` is written as `memory` and the first of `regions` as `region`; `maxDuration` is not read, since Netlify's 60 seconds cannot be raised, and the build warns: `function.maxDuration is not read on the netlify preset (route rule "/api/export/**")`. See [Route rules](/route-rules#function-rule).

`netlify.config.images` in the config is written to `.netlify/v1/config.json` as `images`, for example `netlify: { config: { images: { remote_images: ["^https://cdn\\.example\\.com/.*$"] } } }`. `@hamur/image` writes `images.remote_images` there for its `netlify` provider and its keys win. The file is written only when `images` is not empty. `netlify.config` that is not an object fails when the config loads.

@include samples/deploy-netlify.sh
