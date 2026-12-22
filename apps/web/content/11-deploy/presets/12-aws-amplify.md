# AWS Amplify Hosting

> **Warning.** This preset is refused until its platform offers Node 26. [Amplify runs Node 24 at most](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-supported-features.html) and Hamur needs Node 26 or newer, so `hamur build` stops with [HAMUR_E2489](/errors/HAMUR_E2489), also when the preset was detected. Use [`aws-lambda`](/deploy/presets/aws-lambda) on `nodejs26.x`, or `hamur generate` for a site with no server.

`--preset aws-amplify` writes the deployment bundle Amplify Hosting reads. It is chosen when `AWS_APP_ID` is set, which Amplify sets in its builds, or by name.

## Reference

|                      |                     |
| -------------------- | ------------------- |
| Preset               | `aws-amplify`       |
| Runs on              | AWS Amplify Hosting |
| `event.runtime.name` | `aws-amplify`       |
| Server target        | `node`              |
| Lifetime, startup    | `process`, `load`   |

### Output

```text
.amplify-hosting/
  deploy-manifest.json
  static/                    the public files and /_hamur/, under app.baseURL
  compute/default/index.mjs  a Node server on port 3000, with server/ and public/ beside it
```

### Config keys

This preset has no key of its own.

### Detection

The build selects it when `AWS_APP_ID` is set, unless `--preset`, `preset` or `HAMUR_PRESET` names another. It is a row of the one table of markers in [Choosing a preset](/deploy#choosing-a-preset).

### Deploy command

No `hamur deploy` command: it exits 1 for this preset. Amplify deploys `.amplify-hosting/` through its git integration.

### Source maps

Unset, the preset writes no server maps. `build.sourcemap: { server: "linked" }` puts them in the compute directory and the entry calls `process.setSourceMapsEnabled(true)`, so a logged stack names your files, at 17.5 to 35 MB more memory after the first logged stack. The maps count toward the 220 MiB of the deployment (`HAMUR_W2087`), and `serverSources: true` makes them about four times larger.

### Limits

- Runs: streamed answers, private `app/env.ts` entries read at run time.
- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, `server.metrics`, image transforms at run time, Durable Object classes.
- The server output (`.output/server/` and `.output/public/`, which sit in the compute directory) is at most 220 MiB uncompressed ([source](https://docs.aws.amazon.com/amplify/hosting/userguide/ssr-deployment-specification.html)); `hamur build` warns above it (`HAMUR_W2087`).
- A request takes at most 15 minutes; the only writable path is `/tmp`.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

```
.amplify-hosting/
  deploy-manifest.json
  static/                    the public files and /_hamur/, under app.baseURL
  compute/default/index.mjs  a Node server on port 3000, with server/ and public/ beside it
```

Set the Amplify build to run `hamur build` and the output directory to `.amplify-hosting`; Amplify deploys it through its git integration. The manifest names `nodejs26.x` as the runtime. It lists three routes, never the public files (Amplify allows 25): `/_hamur/*` as static with a one-year immutable `Cache-Control` and `/*.*` as static, both with the server as the fallback for a miss, and the catch-all `/*` to the server. A file without an extension is not matched by `/*.*`; it reaches the server, which has the files. With `app.baseURL: "/r/"` the files are written under `static/r/` and the first two paths start with `/r`; the catch-all does not.

Amplify limits the compute directory to 220 MiB uncompressed and a request to 15 minutes, and the only writable path is `/tmp`. The `fs` storage driver therefore has nothing to write to; use `s3` or another network driver.
