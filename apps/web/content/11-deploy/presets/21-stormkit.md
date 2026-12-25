# Stormkit

> **Warning.** This preset is refused until its platform offers Node 26. [Stormkit runs Node 22 at most](https://github.com/stormkit-io/stormkit-io/blob/main/src/lib/config/config.go) and Hamur needs Node 26 or newer, so `hamur build` stops with [HAMUR_E2489](/errors/HAMUR_E2489), also when the preset was detected. Use the preset of another host, or `hamur generate` for a site with no server.

`--preset stormkit` writes the layout Stormkit reads by default. It is chosen when `STORMKIT` is set, or by name.

## Reference

|                      |                      |
| -------------------- | -------------------- |
| Preset               | `stormkit`           |
| Runs on              | Stormkit             |
| `event.runtime.name` | `stormkit`           |
| Server target        | `node`               |
| Lifetime, startup    | `request`, `request` |

### Output

```text
.stormkit/
  public/                              the public files and /_hamur/, under app.baseURL
  server/index.mjs                     export { handler }
```

### Config keys

This preset has no key of its own.

### Detection

The build selects it when `STORMKIT` is set, unless `--preset`, `preset` or `HAMUR_PRESET` names another. It is a row of the one table of markers in [Choosing a preset](/deploy#choosing-a-preset).

### Deploy command

No `hamur deploy` command: it exits 1 for this preset. Stormkit builds and deploys from the repository.

### Limits

- Experimental: private `app/env.ts` entries read at run time.
- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, streamed answers, `server.metrics`, image transforms at run time, Durable Object classes.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

```
.stormkit/
  public/                              the public files and /_hamur/, under app.baseURL
  server/index.mjs                     export { handler }
```

`handler(event, context)` is the function Stormkit's `@stormkit/serverless` wrapper produces: `event` is `{ url, path, method, body, headers }` and the answer is `{ statusCode, headers, body }`, or `buffer` (base64) for a binary body, so a streamed answer is read to its end and sent whole. Text responses keep a leading UTF-8 byte order mark. Invalid UTF-8 is sent as a base64 `buffer` to preserve the original bytes. A body over `server.maxRequestBodySize` is answered `413`. Do not set an output folder in Stormkit: it takes precedence over `.stormkit/`.
