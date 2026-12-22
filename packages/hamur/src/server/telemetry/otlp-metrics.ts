import type { Logger } from "../../log/index.ts"
import type { MetricExporter, MetricPoint, MetricsSnapshot } from "./metrics.ts"
import {
  createOtlpPost,
  keyValues,
  otlpEndpoint,
  timesItself,
  unixNano,
  type OtlpEnv,
  type OtlpOptions,
  type OtlpSignal,
} from "./otlp.ts"
import type { SpanAttributes } from "./trace.ts"

/** OTLP `AggregationTemporality`: a delta point covers the time since the last export, a cumulative one the time since start. */
export type Temporality = "cumulative" | "delta"

const TEMPORALITY = { delta: 1, cumulative: 2 } as const
const METRICS: OtlpSignal = {
  label: "metrics",
  noun: "metrics",
  rejectedKey: "rejectedDataPoints",
  rejectedNoun: "data points",
  headersEnv: "OTEL_EXPORTER_OTLP_METRICS_HEADERS",
}

const numberValue = (value: number) => (Number.isSafeInteger(value) ? { asInt: String(value) } : { asDouble: value })

function numberPoint(point: MetricPoint, start: string | undefined, time: string) {
  return {
    attributes: keyValues(point.attributes),
    ...(start === undefined ? {} : { startTimeUnixNano: start }),
    timeUnixNano: time,
    ...numberValue(point.value ?? 0),
  }
}

function histogramPoint(point: MetricPoint, start: string, time: string) {
  return {
    attributes: keyValues(point.attributes),
    startTimeUnixNano: start,
    timeUnixNano: time,
    count: String(point.count ?? 0),
    sum: point.sum ?? 0,
    bucketCounts: (point.buckets ?? []).map(String),
    explicitBounds: point.bounds ?? [],
  }
}

/** An `ExportMetricsServiceRequest` in the OTLP JSON mapping (enums as numbers, int64 and fixed64 as decimal strings). */
export function encodeMetrics(snapshot: MetricsSnapshot, resource: SpanAttributes, temporality: Temporality) {
  const version = resource["telemetry.sdk.version"]
  const start = unixNano(snapshot.start)
  const time = unixNano(snapshot.time)
  const aggregationTemporality = TEMPORALITY[temporality]
  const metrics = snapshot.metrics.map((metric) => {
    const head = {
      name: metric.name,
      ...(metric.description ? { description: metric.description } : {}),
      ...(metric.unit ? { unit: metric.unit } : {}),
    }
    if (metric.type === "counter")
      return {
        ...head,
        sum: {
          dataPoints: metric.points.map((point) => numberPoint(point, start, time)),
          aggregationTemporality,
          isMonotonic: true,
        },
      }
    if (metric.type === "gauge")
      return { ...head, gauge: { dataPoints: metric.points.map((point) => numberPoint(point, undefined, time)) } }
    return {
      ...head,
      histogram: {
        dataPoints: metric.points.map((point) => histogramPoint(point, start, time)),
        aggregationTemporality,
      },
    }
  })
  return {
    resourceMetrics: [
      {
        resource: { attributes: keyValues(resource) },
        scopeMetrics: [{ scope: { name: "hamur", ...(typeof version === "string" ? { version } : {}) }, metrics }],
      },
    ],
  }
}

/** The metrics exporter, or `undefined` when `otlp` is `false` or no endpoint is known. */
export function createOtlpMetricExporter(
  config: false | OtlpOptions | undefined,
  env: OtlpEnv,
  log: Logger,
  resource: SpanAttributes,
  temporality: Temporality,
): MetricExporter | undefined {
  if (config === false) return undefined
  const options = config ?? {}
  const endpoint = otlpEndpoint(options, env, "metrics")
  if (!endpoint) return undefined
  const post = createOtlpPost(METRICS, options, endpoint, env, log)
  return timesItself<MetricExporter>({
    async export(snapshot) {
      const count = snapshot.metrics.length
      if (count) await post(JSON.stringify(encodeMetrics(snapshot, resource, temporality)), count)
    },
  })
}
