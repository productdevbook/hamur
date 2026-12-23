# Vercel, static

`hamur generate` on a Vercel build (or `--preset vercel-static`) writes `.vercel/output/` with `static/` and `config.json` (`version: 3`) and no `functions/`. `headers` and `noindex` rules, your `redirect` rules and the 308s of [`app.trailingSlash`](/api-reference/routing-details#trailing-slashes-and-case) are routes of `config.json`, because no function answers them. Vercel adds the request query to the `Location` of every redirect route, so `/old?a=1` under `"/old": { redirect: "/about" }` goes to `/about?a=1`, where a server preset drops the query of a literal target. `rewrite` rules and `proxy` rules with an absolute `https:` target are routes after the files, as on [`vercel`](/deploy/presets/vercel), so `"/docs/**": { rewrite: "/**" }` serves each page under `/docs/` too. A `redirect` target with a `:param`, a `rewrite` that a route cannot carry and the `redirects` file are not written, with a warning. Deploy it with `vercel deploy --prebuilt`.

## Reference

|                      |                   |
| -------------------- | ----------------- |
| Preset               | `vercel-static`   |
| Runs on              | Vercel, static    |
| `event.runtime.name` | `static`          |
| Server target        | `bun`             |
| Lifetime, startup    | `process`, `load` |

### Output

```text
.vercel/output/
  config.json                version 3; headers, noindex, redirect, rewrite and proxy rules as routes
  static/                    the prerendered pages, under app.baseURL
```

### Config keys

This preset has no key of its own.

### Skew protection

With `VERCEL_SKEW_PROTECTION_ENABLED=1` and `VERCEL_DEPLOYMENT_ID` set at build, the prerendered pages and the client pin their asset URLs and Hamur's own requests to the deployment, as on [`vercel`](/deploy/presets/vercel#skew-protection).

### Detection

None. `hamur generate` picks it when the build selects `vercel` (`VERCEL` is set); `--preset vercel-static` names it.

### Deploy command

`hamur deploy` builds, then runs `vercel deploy --prebuilt --prod`; with `--preview` it runs `vercel deploy --prebuilt`. See [`hamur deploy`](/deploy/platforms/hamur-deploy). The preview command of the preset, which `hamur preview` runs or prints, is `vercel deploy --prebuilt`.

### Limits

- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, streamed answers, `server.metrics`, image transforms at run time, private `app/env.ts` entries read at run time, Durable Object classes.
- It is the `static` output: server routes, the `proxy` rules no route carries, `cors`, `swr` and `cache` rules and `server.fallbackProxy` are dropped with a warning.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).
