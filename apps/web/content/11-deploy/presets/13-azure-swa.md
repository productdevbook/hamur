# Azure Static Web Apps

> **Warning.** This preset is refused until its platform offers Node 26. [Azure Static Web Apps runs Node 22 at most](https://learn.microsoft.com/en-us/azure/static-web-apps/languages-runtimes) and Hamur needs Node 26 or newer, so `hamur build` stops with [HAMUR_E2489](/errors/HAMUR_E2489), also when the preset was detected. Use [`azure-functions`](/deploy/presets/azure-functions) on Linux, or `hamur generate` for a site with no server.

`--preset azure-swa` is chosen when `INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN` is set, which the Static Web Apps deploy action passes to the build, or by name.

## Reference

|                      |                       |
| -------------------- | --------------------- |
| Preset               | `azure-swa`           |
| Runs on              | Azure Static Web Apps |
| `event.runtime.name` | `azure`               |
| Server target        | `node`                |
| Lifetime, startup    | `request`, `request`  |

### Output

```text
.output/
  hamur.json
  public/                    the static files and staticwebapp.config.json
  server/                    the API, an Azure Functions v4 app: host.json, package.json, functions.mjs, index.mjs
```

### Config keys

This preset has no key of its own.

### Detection

The build selects it when `INPUT_AZURE_STATIC_WEB_APPS_API_TOKEN` is set, unless `--preset`, `preset` or `HAMUR_PRESET` names another. It is a row of the one table of markers in [Choosing a preset](/deploy#choosing-a-preset).

### Deploy command

`hamur deploy` builds, then runs `swa deploy .output/public --api-location .output/server --env production`; with `--preview` it runs `swa deploy .output/public --api-location .output/server --env preview`. See [`hamur deploy`](/deploy/platforms/hamur-deploy). The preview command of the preset, which `hamur preview` runs or prints, is `npx @azure/static-web-apps-cli start .output/public --api-location .output/server`.

### Limits

- Runs: private `app/env.ts` entries read at run time.
- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, streamed answers, `server.metrics`, image transforms at run time, Durable Object classes.
- `tasks.runOnStart` fails the build and rate limits count per instance; `staticwebapp.config.json` is at most 20 KB.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

```
.output/public/                       the static files and staticwebapp.config.json
.output/server/                       the API: host.json, package.json, functions.mjs, index.mjs
```

The server is an Azure Functions v4 app: `functions.mjs` registers one anonymous function, `app.http("server", { route: "{*path}", ... })`, and `package.json` names it as `main` and depends on `@azure/functions`. Static Web Apps fixes the managed API at `/api`, so the function answers under `/api/`, and `staticwebapp.config.json` sends every request that matches no file to it with `navigationFallback: { "rewrite": "/api/server", "exclude": [] }`. Static Web Apps tells the function the path the browser asked for in the `x-ms-original-url` header, and the function serves that path; a direct `/api/...` call without the header is served as it is.

The build merges your own `staticwebapp.config.json` (from `public/` or the project root) with its keys. Everything in your file is kept and your `routes` come first, since Azure applies the first rule that matches. The build adds:

- `routes` for route rules: `redirect` (a literal target, with the rule's status, 307 by default), `headers` and `noindex`, and `/_hamur/*` with the immutable `Cache-Control`. A pattern whose `*` is not at the end of the path cannot be written; it is left out with a warning naming the rule, and so is a redirect whose target has a `**` or a `:param`. The function applies both of them to the requests it answers.
- `globalHeaders` with the default security headers (your entries win). Static Web Apps does not add them to API answers, which already carry them.
- `navigationFallback` unless your file has one, and `platform.apiRuntime: "node:26"` unless your file sets it.

The file may be at most 20 KB; a larger one fails the build. The function buffers each answer, so streaming is not available.

```
npx @azure/static-web-apps-cli start .output/public --api-location .output/server
swa deploy .output/public --api-location .output/server
```

`tasks.runOnStart` fails the build and rate limits count per instance.
