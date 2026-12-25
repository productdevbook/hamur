# AWS Lambda

`--preset aws-lambda` builds a Lambda function. It is chosen by name only.

## Reference

|                      |                                                 |
| -------------------- | ----------------------------------------------- |
| Preset               | `aws-lambda`                                    |
| Runs on              | AWS Lambda behind API Gateway or a function URL |
| `event.runtime.name` | `aws-lambda`                                    |
| Server target        | `node`                                          |
| Lifetime, startup    | `request`, `request`                            |

### Output

```text
.output/
  hamur.json
  server/index.mjs           export { handler }   handler(event, context)
  public/                    for S3 or CloudFront
```

### Config keys

| Key                   | Default | What it does                                                                          |
| --------------------- | ------- | ------------------------------------------------------------------------------------- |
| `awsLambda.streaming` | `false` | `true` exports the handler through `awslambda.streamifyResponse` and streams the body |

### Detection

None. Name it with `--preset`, `preset` in the config or `HAMUR_PRESET`; no environment variable selects it.

### Deploy command

No `hamur deploy` command: it exits 1 for this preset. Zip or upload `.output/server/` as the function, and put `.output/public/` in S3 behind CloudFront.

### Source maps

Unset, the preset writes no server maps. `build.sourcemap: { server: "linked" }` puts them in the zip and the entry calls `process.setSourceMapsEnabled(true)`, so a stack in CloudWatch names your files, at 17.5 to 35 MB more memory after the first logged stack. The maps count toward the 250 MiB of the function: the build adds them to the size it checks (`HAMUR_W2087`), and `serverSources: true` makes them about four times larger (on `apps/ui`, 67 MiB of JavaScript and 119 MiB of maps).

### Limits

- Runs: private `app/env.ts` entries read at run time.
- Does not run: WebSockets and `server.syncedState`, `server.pubsub`, streamed answers, `server.metrics`, image transforms at run time, Durable Object classes.
- `tasks.runOnStart` fails the build; rate limits count per instance.
- With `awsLambda.streaming: true`, streamed answers run (stable).
- The server output (`.output/server/`) is at most 250 MiB uncompressed ([source](https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html)); `hamur build` warns above it (`HAMUR_W2087`).

The levels are the `features` of the preset: `hamur build` warns or fails when the app uses a feature the preset does not run (see [Preset features](/deploy#preset-features)).

```
.output/server/index.mjs   export { handler }   handler(event, context)
.output/public/            for S3 or CloudFront
```

`handler` reads an API Gateway REST event (payload 1.0), an API Gateway HTTP API event (payload 2.0) or a function URL event, and answers in the same shape. Repeated headers, the `cookies` array of a 2.0 request and the `set-cookie` lines of the answer are handled for you: a 2.0 answer returns them in `cookies`, a REST answer in `multiValueHeaders`. An answer whose type is not text, JSON, XML or JavaScript is returned base64 with `isBase64Encoded: true`; a request body that arrives base64 is decoded. Text responses keep a leading UTF-8 byte order mark. Invalid UTF-8 is sent as base64 to preserve the original bytes. Zip `.output/server/` as the function and set its handler to `index.handler` on the `nodejs26.x` runtime or a newer one; Hamur needs Node 26. On an older Node the function fails to load with [HAMUR_E2086](/errors/HAMUR_E2086). Work the app hands to `waitUntil` finishes before the answer is returned, since Lambda freezes the function after it. This includes work registered by another `waitUntil` callback. If the answer fails, the function waits for that work before propagating the original error.

The function does not serve `.output/public/`. Upload it to S3 and put it behind CloudFront (route the paths of the files to the bucket and the rest to the function); the build log says so. `tasks.runOnStart` fails the build and rate limits count per instance.

## Response streaming

```ts
export default defineConfig(() => ({ preset: "aws-lambda", awsLambda: { streaming: true } }))
```

With `awsLambda.streaming: true` the handler is wrapped in `awslambda.streamifyResponse`, which Lambda's Node.js runtime provides. It writes the status and headers (and `cookies`) first and then the body as the app produces it, so streamed pages reach the client early. Streaming needs a function URL with invoke mode `RESPONSE_STREAM` or the API Gateway proxy integration with response streaming, and is not available through a function URL inside a VPC. Streamed answers may be up to 200 MB, against 6 MB buffered.
