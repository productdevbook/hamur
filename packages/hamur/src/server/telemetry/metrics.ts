import {
  HAMUR_E2418,
  HAMUR_E2419,
  HAMUR_E2420,
  HAMUR_W2040,
  HAMUR_W2492,
} from "../../shared/diagnostics/texts/server.ts"
import type { Logger } from "../../log/index.ts"
import { timingSafeEqual } from "../crypto/timing-safe-equal.ts"
import { createOtlpMetricExporter } from "./otlp-metrics.ts"
import { isSelfTimed, type OtlpOptions } from "./otlp.ts"
import { renderPrometheus } from "./prometheus.ts"
import type { SpanAttributes } from "./trace.ts"
import { DiagnosticError, diagnostic } from "../../shared/diagnostic-link.ts"

export type MetricAttributes = Record<string, string | number | boolean>
export type MetricType = "counter" | "gauge" | "histogram"

export interface Counter {
  add(value: number, attributes?: MetricAttributes): void
}
export interface Histogram {
  record(value: number, attributes?: MetricAttributes): void
}
export interface Gauge {
  set(value: number, attributes?: MetricAttributes): void
}

export interface Metrics {
  counter(name: string, options?: { description?: string; unit?: string }): Counter
  histogram(name: string, options?: { description?: string; unit?: string; buckets?: number[] }): Histogram
  gauge(name: string, options?: { description?: string; unit?: string }): Gauge
}

export interface MetricPoint {
  attributes: MetricAttributes
  value?: number
  sum?: number
  count?: number
  bounds?: number[]
  /** Per bucket, not cumulative: `buckets[i]` counts values in `(bounds[i - 1], bounds[i]]`, the last one those above every bound. */
  buckets?: number[]
}

export interface MetricsSnapshot {
  start: number
  time: number
  metrics: Array<{ name: string; description: string; unit: string; type: MetricType; points: MetricPoint[] }>
}

export interface MetricExporter {
  export(snapshot: MetricsSnapshot): Promise<void>
  shutdown?(): Promise<void>
}

/** `server.metrics` as config or resolved. */
export type MetricsSetting =
  | boolean
  | { interval?: number; prometheus?: boolean | { path?: string; token?: string | false }; otlp?: false | OtlpOptions }

export const MAX_ATTRIBUTE_SETS = 2000
export const DEFAULT_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1, 2.5, 5, 7.5, 10]
export const METRICS_INTERVAL = 60_000
export const PROMETHEUS_PATH = "/_hamur/metrics"
export const PROMETHEUS_TYPE = "text/plain; version=0.0.4; charset=utf-8"
const EXPORT_TIMEOUT = 10_000
const WARN_EVERY = 60_000
const NAME = /^[A-Za-z][A-Za-z0-9_./-]{0,254}$/
const OVERFLOW_KEY = "otel.metric.overflow"

const NOOP_COUNTER: Counter = Object.freeze({ add() {} })
const NOOP_HISTOGRAM: Histogram = Object.freeze({ record() {} })
const NOOP_GAUGE: Gauge = Object.freeze({ set() {} })
export const NOOP_METRICS: Metrics = Object.freeze({
  counter: () => NOOP_COUNTER,
  histogram: () => NOOP_HISTOGRAM,
  gauge: () => NOOP_GAUGE,
})

let active: Metrics | undefined

/** The instruments of the server's registry; no-ops while metrics are off. */
export function useMetrics(): Metrics {
  return active ?? NOOP_METRICS
}

interface Point {
  attributes: MetricAttributes
  value: number
  sum: number
  count: number
  buckets?: number[]
}

interface Instrument {
  name: string
  description: string
  unit: string
  type: MetricType
  points(): MetricPoint[]
}

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value)

function attributeKey(attributes: MetricAttributes | undefined): string {
  if (!attributes) return ""
  const keys = Object.keys(attributes)
  if (!keys.length) return ""
  keys.sort()
  let key = ""
  for (const name of keys) {
    const value = attributes[name]
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
      key += `${JSON.stringify(name)}:${typeof value === "string" ? JSON.stringify(value) : String(value)},`
  }
  return key
}

function copyAttributes(attributes: MetricAttributes | undefined): MetricAttributes {
  const copy: MetricAttributes = {}
  for (const [name, value] of Object.entries(attributes ?? {}))
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") copy[name] = value
  return copy
}

function bucketIndex(bounds: number[], value: number): number {
  let index = 0
  while (index < bounds.length && value > bounds[index]!) index++
  return index
}

/** Points by attribute set; past `MAX_ATTRIBUTE_SETS` sets, new ones fold into one `otel.metric.overflow: true` point. */
class PointMap {
  private map = new Map<string, Point>()
  private overflow?: Point
  constructor(private make: (attributes: MetricAttributes) => Point) {}

  get(attributes: MetricAttributes | undefined): Point {
    const key = attributeKey(attributes)
    const found = this.map.get(key)
    if (found) return found
    if (this.map.size >= MAX_ATTRIBUTE_SETS) return (this.overflow ??= this.make({ [OVERFLOW_KEY]: true }))
    const point = this.make(copyAttributes(attributes))
    this.map.set(key, point)
    return point
  }

  all(): Point[] {
    return this.overflow ? [...this.map.values(), this.overflow] : [...this.map.values()]
  }
}

const plain = (attributes: MetricAttributes): Point => ({ attributes, value: 0, sum: 0, count: 0 })

class CounterInstrument implements Instrument, Counter {
  type = "counter" as const
  private data = new PointMap(plain)
  constructor(
    readonly name: string,
    readonly description: string,
    readonly unit: string,
  ) {}
  add(value: number, attributes?: MetricAttributes): void {
    if (!finite(value) || value < 0) return
    this.data.get(attributes).value += value
  }
  points(): MetricPoint[] {
    return this.data.all().map((point) => ({ attributes: { ...point.attributes }, value: point.value }))
  }
}

class GaugeInstrument implements Instrument, Gauge {
  type = "gauge" as const
  private data = new PointMap(plain)
  constructor(
    readonly name: string,
    readonly description: string,
    readonly unit: string,
  ) {}
  set(value: number, attributes?: MetricAttributes): void {
    if (!finite(value)) return
    this.data.get(attributes).value = value
  }
  points(): MetricPoint[] {
    return this.data.all().map((point) => ({ attributes: { ...point.attributes }, value: point.value }))
  }
}

const histogramPoint = (point: Point, bounds: number[]): MetricPoint => ({
  attributes: { ...point.attributes },
  sum: point.sum,
  count: point.count,
  bounds: [...bounds],
  buckets: [...point.buckets!],
})

class HistogramInstrument implements Instrument, Histogram {
  type = "histogram" as const
  private data: PointMap
  constructor(
    readonly name: string,
    readonly description: string,
    readonly unit: string,
    readonly bounds: number[],
  ) {
    this.data = new PointMap((attributes) => ({
      attributes,
      value: 0,
      sum: 0,
      count: 0,
      buckets: new Array<number>(bounds.length + 1).fill(0),
    }))
  }
  record(value: number, attributes?: MetricAttributes): void {
    if (!finite(value)) return
    const point = this.data.get(attributes)
    point.buckets![bucketIndex(this.bounds, value)]!++
    point.sum += value
    point.count++
  }
  points(): MetricPoint[] {
    return this.data.all().map((point) => histogramPoint(point, this.bounds))
  }
}

function checkBuckets(buckets: number[] | undefined, name: string): number[] {
  if (buckets === undefined) return DEFAULT_BUCKETS
  const valid =
    Array.isArray(buckets) &&
    buckets.length > 0 &&
    buckets.every((bound, i) => finite(bound) && (i === 0 || bound > buckets[i - 1]!))
  if (!valid) throw new DiagnosticError(HAMUR_E2418, { name })
  return [...buckets]
}

export interface MetricRegistry extends Metrics {
  snapshot(): MetricsSnapshot
  /** Adds an instrument Hamur records itself; its name is then taken. */
  register<T extends Instrument>(instrument: T): T
}

/** One registry per server; instruments are made on first ask and live as long as it. */
export function createMetricRegistry(now: () => number = Date.now): MetricRegistry {
  const start = now()
  const instruments = new Map<string, Instrument>()

  function instrument<T extends Instrument>(name: string, type: MetricType, make: () => T): T {
    if (typeof name !== "string" || !NAME.test(name))
      throw new DiagnosticError(HAMUR_E2419, { pattern: String(NAME), got: JSON.stringify(name) })
    const existing = instruments.get(name)
    if (existing) {
      if (existing.type !== type) throw new DiagnosticError(HAMUR_E2420, { name, existing: existing.type, type })
      return existing as T
    }
    const made = make()
    instruments.set(name, made)
    return made
  }

  return {
    counter: (name, options = {}) =>
      instrument(name, "counter", () => new CounterInstrument(name, options.description ?? "", options.unit ?? "")),
    gauge: (name, options = {}) =>
      instrument(name, "gauge", () => new GaugeInstrument(name, options.description ?? "", options.unit ?? "")),
    histogram: (name, options = {}) =>
      instrument(
        name,
        "histogram",
        () =>
          new HistogramInstrument(
            name,
            options.description ?? "",
            options.unit ?? "",
            checkBuckets(options.buckets, name),
          ),
      ),
    register(made) {
      return instrument(made.name, made.type, () => made)
    },
    snapshot() {
      return {
        start,
        time: now(),
        metrics: [...instruments.values()].map((made) => ({
          name: made.name,
          description: made.description,
          unit: made.unit,
          type: made.type,
          points: made.points(),
        })),
      }
    },
  }
}

const KNOWN_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "DELETE", "CONNECT", "OPTIONS", "TRACE", "PATCH"])

/**
 * `http.server.request.duration`: points by method, route and status in nested maps, so a request that repeats a
 * known set allocates nothing; the sets share the 2000 cap of every instrument.
 */
class RequestDuration implements Instrument, Histogram {
  readonly name = "http.server.request.duration"
  readonly description = "Duration of HTTP server requests."
  readonly unit = "s"
  readonly type = "histogram" as const
  readonly bounds = DEFAULT_BUCKETS
  private byMethod = new Map<string, Map<string | undefined, Map<number, Point>>>()
  private size = 0
  private overflow?: Point

  private make(attributes: MetricAttributes): Point {
    return { attributes, value: 0, sum: 0, count: 0, buckets: new Array<number>(this.bounds.length + 1).fill(0) }
  }

  private point(rawMethod: string, route: string | undefined, status: number): Point {
    const method = KNOWN_METHODS.has(rawMethod) ? rawMethod : "_OTHER"
    let point = this.byMethod.get(method)?.get(route)?.get(status)
    if (point) return point
    if (this.size >= MAX_ATTRIBUTE_SETS) return (this.overflow ??= this.make({ [OVERFLOW_KEY]: true }))
    let byRoute = this.byMethod.get(method)
    if (!byRoute) this.byMethod.set(method, (byRoute = new Map()))
    let byStatus = byRoute.get(route)
    if (!byStatus) byRoute.set(route, (byStatus = new Map()))
    const attributes: MetricAttributes =
      route === undefined ? { "http.request.method": method } : { "http.request.method": method, "http.route": route }
    attributes["http.response.status_code"] = status
    byStatus.set(status, (point = this.make(attributes)))
    this.size++
    return point
  }

  observe(method: string, route: string | undefined, status: number, seconds: number): void {
    const point = this.point(method, route, status)
    point.buckets![bucketIndex(this.bounds, seconds)]!++
    point.sum += seconds
    point.count++
  }

  record(value: number, attributes: MetricAttributes = {}): void {
    if (!finite(value)) return
    const route = attributes["http.route"]
    this.observe(
      String(attributes["http.request.method"] ?? "_OTHER"),
      route === undefined ? undefined : String(route),
      Number(attributes["http.response.status_code"] ?? 0),
      value,
    )
  }

  points(): MetricPoint[] {
    const points: MetricPoint[] = []
    for (const byRoute of this.byMethod.values())
      for (const byStatus of byRoute.values())
        for (const point of byStatus.values()) points.push(histogramPoint(point, this.bounds))
    if (this.overflow) points.push(histogramPoint(this.overflow, this.bounds))
    return points
  }
}

class ActiveRequests implements Instrument, Gauge {
  readonly name = "http.server.active_requests"
  readonly description = "Number of active HTTP server requests."
  readonly unit = "{request}"
  readonly type = "gauge" as const
  value = 0
  set(value: number): void {
    if (finite(value)) this.value = value
  }
  points(): MetricPoint[] {
    return [{ attributes: {}, value: this.value }]
  }
}

const pointKey = (name: string, attributes: MetricAttributes) => `${name}\0${attributeKey(attributes)}`

/**
 * What `current` recorded since `previous`: counters and histograms as differences, points that did not move left out,
 * gauges dropped (a delta of a level means nothing). It starts where `previous` ended.
 */
export function deltaSnapshot(current: MetricsSnapshot, previous: MetricsSnapshot | undefined): MetricsSnapshot {
  const before = new Map<string, MetricPoint>()
  for (const metric of previous?.metrics ?? [])
    for (const point of metric.points) before.set(pointKey(metric.name, point.attributes), point)
  const metrics: MetricsSnapshot["metrics"] = []
  for (const metric of current.metrics) {
    if (metric.type === "gauge") continue
    const points: MetricPoint[] = []
    for (const point of metric.points) {
      const old = before.get(pointKey(metric.name, point.attributes))
      if (metric.type === "counter") {
        const value = point.value! - (old?.value ?? 0)
        if (value > 0) points.push({ attributes: point.attributes, value })
      } else {
        const count = point.count! - (old?.count ?? 0)
        if (count > 0)
          points.push({
            attributes: point.attributes,
            sum: point.sum! - (old?.sum ?? 0),
            count,
            bounds: point.bounds!,
            buckets: point.buckets!.map((n, i) => n - (old?.buckets?.[i] ?? 0)),
          })
      }
    }
    if (points.length) metrics.push({ ...metric, points })
  }
  return { start: previous?.time ?? current.start, time: current.time, metrics }
}

/** What the handler calls; made only while `server.metrics` is on, on bun, node and in `hamur dev`. */
export interface ServerMetrics {
  /** True for a request to the Prometheus endpoint, which `scrape` answers instead of the app. */
  matches(url: string): boolean
  scrape(request: Request): Response
  begin(): void
  end(method: string, route: string | undefined, status: number, seconds: number): void
  /** A request handed back to the host (node-middleware fallthrough): it leaves the active gauge and records no duration. */
  cancel(): void
  addExporter(exporter: MetricExporter): () => void
  /** Exports now what was recorded since the last export; the handler calls it after a request where no timer lives (`delta`). */
  flush(): Promise<void>
  close(): Promise<void>
}

export interface ServerMetricsContext {
  baseURL: string
  env: Record<string, string | undefined>
  log: Logger
  /** Runs the timer's creation and every export outside the request's async context. */
  detach?: <R>(fn: () => R) => R
  now?: () => number
  /** The resource of the OTLP exporter. */
  resource?: SpanAttributes
  /** A preset whose process lives for one request: exports are deltas, made by `flush`, and no timer is started. */
  delta?: boolean
}

const pathOf = (url: string): number => url.indexOf("/", url.indexOf("//") + 2)

function joinBase(baseURL: string, path: string): string {
  return `${baseURL.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`
}

/** The registry with the two request instruments, the Prometheus endpoint and the exporters of one server. */
export function createServerMetrics(
  setting: MetricsSetting,
  { baseURL, env, log, detach = (fn) => fn(), now, resource = {}, delta = false }: ServerMetricsContext,
): ServerMetrics {
  const config = setting === true || setting === false ? {} : setting
  const interval = config.interval ?? METRICS_INTERVAL
  const prometheus = config.prometheus
    ? { path: PROMETHEUS_PATH, ...(config.prometheus === true ? {} : config.prometheus) }
    : undefined
  const registry = createMetricRegistry(now)
  const duration = registry.register(new RequestDuration())
  const activeRequests = registry.register(new ActiveRequests())
  active = registry

  const path = prometheus ? joinBase(baseURL, prometheus.path) : undefined
  const envToken = env.HAMUR_METRICS_TOKEN?.trim() || undefined
  const token = prometheus ? (prometheus.token === undefined ? envToken : prometheus.token) : undefined
  if (prometheus && token === undefined) {
    log.warn(diagnostic(HAMUR_W2040, { path: path! }))
  }

  const exporters = new Set<MetricExporter>()
  const leftOut = new Set<string>()
  function warnLeftOut(skipped: string, kept: string, name: string): void {
    if (leftOut.has(skipped)) return
    leftOut.add(skipped)
    log.warn(diagnostic(HAMUR_W2492, { skipped, kept, name }))
  }
  let timer: ReturnType<typeof setInterval> | undefined
  let failedWarnedAt = -Infinity

  function warnFailed(error: unknown): void {
    const time = Date.now()
    if (time - failedWarnedAt < WARN_EVERY) return
    failedWarnedAt = time
    log.warn(`metrics: export failed: ${error instanceof Error ? error.message : String(error)}`)
  }

  async function exportTo(exporter: MetricExporter, snapshot: MetricsSnapshot): Promise<void> {
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
      if (isSelfTimed(exporter)) return await exporter.export(snapshot)
      await Promise.race([
        exporter.export(snapshot),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error(`export timed out after ${EXPORT_TIMEOUT} ms`)), EXPORT_TIMEOUT)
        }),
      ])
    } catch (error) {
      warnFailed(error)
    } finally {
      clearTimeout(timeout)
    }
  }

  let last: MetricsSnapshot | undefined
  const running = new Set<Promise<void>>()
  function startTimer(): void {
    if (timer !== undefined || delta) return
    timer = detach(() => setInterval(() => void exportAll(), interval))
    ;(timer as { unref?: () => void }).unref?.()
  }
  const exportAll = () => {
    if (!exporters.size) return Promise.resolve()
    let snapshot = registry.snapshot()
    if (delta) {
      const current = snapshot
      snapshot = deltaSnapshot(current, last)
      last = current
      if (!snapshot.metrics.length) return Promise.resolve()
    }
    const exported = detach(() => Promise.all([...exporters].map((exporter) => exportTo(exporter, snapshot)))).then(
      () => {},
    )
    running.add(exported)
    void exported.then(() => running.delete(exported))
    return exported
  }

  const otlp = createOtlpMetricExporter(config.otlp, env, log, resource, delta ? "delta" : "cumulative")
  if (otlp) {
    exporters.add(otlp)
    startTimer()
  }

  function unauthorized(status: 401 | 404 | 405): Response {
    const headers = new Headers({ "cache-control": "no-store" })
    if (status === 405) headers.set("allow", "GET, HEAD")
    if (status === 401) headers.set("www-authenticate", 'Bearer realm="metrics"')
    return new Response(null, { status, headers })
  }

  function authorized(request: Request): boolean {
    if (token === false) return true
    const header = request.headers.get("authorization") ?? ""
    const match = /^Bearer +(\S+) *$/i.exec(header)
    return match !== null && timingSafeEqual(match[1]!, token!)
  }

  return {
    matches(url) {
      if (path === undefined) return false
      const at = pathOf(url)
      if (at === -1 || !url.startsWith(path, at)) return false
      const next = url.charCodeAt(at + path.length)
      return Number.isNaN(next) || next === 63 || next === 35
    },
    scrape(request) {
      if (request.method !== "GET" && request.method !== "HEAD") return unauthorized(405)
      if (token === undefined) return unauthorized(404)
      if (!authorized(request)) return unauthorized(401)
      const headers = { "content-type": PROMETHEUS_TYPE, "cache-control": "no-store" }
      return new Response(request.method === "HEAD" ? null : renderPrometheus(registry.snapshot(), warnLeftOut), {
        headers,
      })
    },
    begin() {
      activeRequests.value++
    },
    end(method, route, status, seconds) {
      activeRequests.value--
      duration.observe(method, route, status, seconds)
    },
    cancel() {
      activeRequests.value--
    },
    addExporter(exporter) {
      exporters.add(exporter)
      startTimer()
      return () => void exporters.delete(exporter)
    },
    flush: exportAll,
    async close() {
      if (timer !== undefined) clearInterval(timer)
      timer = undefined
      if (running.size) await Promise.all(running)
      await exportAll()
      await Promise.all([...exporters].map((exporter) => Promise.resolve(exporter.shutdown?.()).catch(warnFailed)))
    },
  }
}
