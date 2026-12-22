# Zeabur

> **Warning.** This preset is refused until its platform offers Node 26. [Zeabur states no Node version for its functions](https://zeabur.com/docs/en-US/deploy/create-service) and Hamur needs Node 26 or newer, so `hamur build` stops with [HAMUR_E2489](/errors/HAMUR_E2489), also when the preset was detected. Deploy the image of [`hamur build --docker --preset node`](/deploy/platforms/docker) there instead: it runs the same server on Node 26.

`--preset zeabur` writes `.zeabur/output/`. It is chosen when `ZEABUR` is set, or by name.

## Reference

|                      |                      |
| -------------------- | -------------------- |
| Preset               | `zeabur`             |
| Runs on              | Zeabur               |
| `event.runtime.name` | `zeabur`             |
| Server target        | `node`               |
| Lifetime, startup    | `request`, `request` |

### Output

```text
.zeabur/output/
  config.json
  static/                              the public files and /_hamur/
  functions/__hamur.func/
    index.mjs
    package.json
```

### Config keys

This preset has no key of its own.

### Detection

The build selects it when `ZEABUR` is set, unless `--preset`, `preset` or `HAMUR_PRESET` names another. It is a row of the one table of markers in [Choosing a preset](/deploy#choosing-a-preset).

### Deploy command

No `hamur deploy` command: it exits 1 for this preset. Deploy `.zeabur/output/` as Zeabur's serverless output format describes.

### Limits

- Experimental: streamed answers, private `app/env.ts` entries read at run time.
- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, `server.metrics`, image transforms at run time, Durable Object classes.
- `rateLimit` counts per instance unless `storage.ratelimit` is on a shared driver.

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

```
.zeabur/output/
  config.json                          { "containerized": false, "routes": [{ "src": ".*", "dest": "/__hamur" }] }
  static/                              the public files and /_hamur/
  functions/__hamur.func/
    index.mjs                          export default (req, res) => ...
    package.json                       "type": "module"
```
