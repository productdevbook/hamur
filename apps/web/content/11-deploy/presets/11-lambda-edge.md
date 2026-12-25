# Lambda@Edge

`--preset lambda-edge` builds a function for a CloudFront origin-request trigger. It is chosen by name only. The bundle imports no `node:` module.

## Reference

|                      |                                                    |
| -------------------- | -------------------------------------------------- |
| Preset               | `lambda-edge`                                      |
| Runs on              | a Lambda@Edge origin-request trigger of CloudFront |
| `event.runtime.name` | `lambda-edge`                                      |
| Server target        | `browser`                                          |
| Lifetime, startup    | `request`, `request`                               |

### Output

```text
.output/
  hamur.json
  server/index.mjs           export { handler }   handler(event)
  public/                    for the origin (S3 or a custom origin)
```

### Config keys

This preset has no key of its own.

### Detection

None. Name it with `--preset`, `preset` in the config or `HAMUR_PRESET`; no environment variable selects it.

### Deploy command

No `hamur deploy` command: it exits 1 for this preset. Zip `.output/server/`, publish a numbered version in `us-east-1` and attach it to the cache behavior.

### Source maps

Unset, the preset writes no server maps, and with the 50 MiB limit it is the preset that can least afford them. `build.sourcemap: { server: "linked" }` puts them in the package, where the build counts their gzip size (`HAMUR_W2087`); the Lambda@Edge runtime is a browser-target bundle, so nothing reads them there and they are only dead weight. Do not write them with `serverSources: true`.

### Limits

- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, streamed answers, `server.metrics`, image transforms at run time, private `app/env.ts` entries read at run time, Durable Object classes.
- CloudFront takes at most 1 MB, headers and body together, from an origin-request function; a larger answer becomes a 502.
- The server output (`.output/server/`, counted by the gzip size of each file) is at most 50 MiB compressed ([source](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/cloudfront-limits.html)); `hamur build` warns above it (`HAMUR_W2087`).

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

```
.output/server/index.mjs   export { handler }   handler(event)
.output/public/            for the origin (S3 or a custom origin)
```

`handler` reads `Records[0].cf.request` (`uri`, `querystring`, `method`, `clientIp` and `headers`, whose keys are lower case and whose values are `[{ key, value }]` arrays) and answers CloudFront's shape: `status` as a string, `statusDescription`, `headers` in the same array form, `body` and `bodyEncoding` (`text`, or `base64` for an answer that is not text, JSON, XML or JavaScript). Text responses keep a leading UTF-8 byte order mark. Invalid UTF-8 is sent as base64 to preserve the original bytes. The request has a body only when the trigger has **Include Body** on; a body CloudFront cut short (`inputTruncated`) is answered `413`. Headers CloudFront does not allow in a generated response (`Connection`, `Upgrade`, `Transfer-Encoding`, `X-Amz-Cf-*`, `X-Edge-*` and the others on [the restrictions page](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/edge-function-restrictions-all.html)) are dropped, and `Content-Length` and `Via` are left to CloudFront. A 204 answer carries no body.

CloudFront accepts at most 1 MB, headers and body together, from an origin-request function (40 KB from a viewer-request one). A larger answer is replaced by `502` with `Response too large for Lambda@Edge`, so the failure is yours to read rather than CloudFront's. The `Host` header the function sees is the one CloudFront sends to the origin; forward the viewer's host with an origin request policy if the app builds absolute URLs.

Zip `.output/server/` as a function on the `nodejs26.x` runtime or a newer one in `us-east-1`, publish a numbered version (not `$LATEST` or an alias) and attach it to the cache behavior as an origin-request trigger. CloudFront takes [the Node.js runtimes Lambda supports](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/lambda-at-edge-function-restrictions.html); its guide does not name `nodejs26.x` itself. On an older Node the function fails to load with [HAMUR_E2086](/errors/HAMUR_E2086). Lambda@Edge has no environment variables,, so runtime config is not overridden through `HAMUR_*` variables there. The function serves no public file, does not stream, and `tasks.runOnStart` fails the build; rate limits count per instance.
