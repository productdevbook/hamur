# observability

A small Hamur app on html (`@hamur/adapter-html`) that sends its traces and logs to an OpenTelemetry collector over OTLP/HTTP (JSON). The guide is [Observability](https://github.com/productdevbook/hamur/blob/main/apps/web/content/10.7-observability.md).

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/observability).

| URL          | What                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| `/`          | the home page                                                                                             |
| `/hello/Ada` | `hello/[name]`: a page that escapes the route parameter; its span is named `GET /hello/:name`             |
| `/api/work`  | `server/work.ts`: a handler that writes a log record and makes its own span, `sum items`, with `withSpan` |

`hamur.config.ts` turns on `server.tracing` (service name `observability`) and `server.logOtlp`. It names no endpoint: the exporters read it from the environment, so the same build runs against any collector. A collector that is down never changes an answer; the batch is dropped and one warning is logged.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```

Run a local collector that prints what it receives (needs Docker), with this `collector.yaml`:

```yaml
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318
exporters:
  debug:
    verbosity: detailed
service:
  pipelines:
    traces: { receivers: [otlp], exporters: [debug] }
    logs: { receivers: [otlp], exporters: [debug] }
```

```sh
docker run --rm -p 4318:4318 -v "$PWD/collector.yaml:/etc/otelcol/config.yaml" otel/opentelemetry-collector:0.115.1
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 bun run preview
```

Open `/hello/Ada` and `/api/work`. Within five seconds the collector prints the spans, with `service.name` and the trace id, and the log records. Without the variable the server logs one warning that `server.logOtlp` has no endpoint and sends nothing.
