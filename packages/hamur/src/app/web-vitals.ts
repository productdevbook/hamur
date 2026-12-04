import type { Hooks } from "../hooks/index.ts"
import type { WebVitalName, WebVitalRating } from "../shared/client-reports.ts"
import { logClient } from "./client-log.ts"
import type { AppHooks } from "./hooks.ts"

export type WebVitalNavigationType =
  "navigate" | "reload" | "back-forward" | "back-forward-cache" | "prerender" | "restore"

/** What `app:vital` and `reportWebVitals` listeners get, once a value is final. */
export interface WebVitalMetric {
  name: WebVitalName
  value: number
  rating: WebVitalRating
  /** The change since the last report of this metric; its value the first time. */
  delta: number
  /** One string per metric and page load. */
  id: string
  navigationType: WebVitalNavigationType
}

/** web.dev: good up to the first number, poor above the second. */
const LIMITS: Record<WebVitalName, [number, number]> = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [0.1, 0.25],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
}

export function rate(name: WebVitalName, value: number): WebVitalRating {
  const [good, poor] = LIMITS[name]
  return value <= good ? "good" : value <= poor ? "needs-improvement" : "poor"
}

type Entry = PerformanceEntry & Record<string, any>
type Sink = (metric: WebVitalMetric) => void

interface Collector {
  sinks: Set<Sink>
  history: WebVitalMetric[]
  finish: () => void
}

const collectors = new WeakMap<object, Collector>()

function observe(type: string, each: (entry: Entry) => void, init?: Record<string, unknown>): boolean {
  try {
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return false
    new PerformanceObserver((list) => list.getEntries().forEach(each)).observe({
      type,
      buffered: true,
      ...init,
    } as PerformanceObserverInit)
    return true
  } catch {
    return false
  }
}

function start(app: { hooks: Hooks<AppHooks> }): Collector {
  const sinks = new Set<Sink>()
  const history: WebVitalMetric[] = []
  const found: Partial<Record<WebVitalName, number>> = {}
  const last: Partial<Record<WebVitalName, number>> = {}
  const ids: Partial<Record<WebVitalName, string>> = {}
  let navigationType: WebVitalNavigationType = "navigate"
  let touched = false
  const durations = new Map<number, number>()
  let windowStart = 0
  let lastShift = 0
  let shift = 0

  const emit = (name: WebVitalName) => {
    const raw = found[name]
    if (raw === undefined) return
    const value = name === "CLS" ? Math.round(raw * 10000) / 10000 : Math.round(raw)
    if (last[name] === value) return
    const delta = name === "CLS" ? Math.round((value - (last[name] ?? 0)) * 10000) / 10000 : value - (last[name] ?? 0)
    last[name] = value
    const metric: WebVitalMetric = {
      name,
      value,
      rating: rate(name, value),
      delta,
      id: (ids[name] ??= `v1-${Date.now()}-${Math.floor(Math.random() * 9e12) + 1e12}`),
      navigationType,
    }
    history.push(metric)
    for (const sink of sinks) sink(metric)
    app.hooks.callHook("app:vital", metric).catch((error) => logClient("error", error))
  }

  observe("navigation", (entry) => {
    found.TTFB = entry.responseStart
    navigationType =
      entry.activationStart > 0
        ? "prerender"
        : entry.type
          ? (String(entry.type).replace("_", "-") as WebVitalNavigationType)
          : navigationType
    emit("TTFB")
  })
  observe("paint", (entry) => {
    if (entry.name !== "first-contentful-paint") return
    found.FCP = entry.startTime
    emit("FCP")
  })
  observe("largest-contentful-paint", (entry) => touched || (found.LCP = entry.startTime))
  const hasCLS = observe("layout-shift", (entry) => {
    if (entry.hadRecentInput) return
    const time: number = entry.startTime
    if (time - lastShift > 1000 || time - windowStart > 5000) {
      windowStart = time
      shift = 0
    }
    lastShift = time
    found.CLS = Math.max(found.CLS ?? 0, (shift += entry.value))
  })
  observe(
    "event",
    (entry) => {
      const id: number = entry.interactionId
      if (!id) return
      durations.set(id, Math.max(durations.get(id) ?? 0, entry.duration))
      const longest = [...durations.values()].sort((a, b) => b - a)
      const count = longest.length
      found.INP = longest[Math.min(count - 1, (count / 50) | 0)]
    },
    { durationThreshold: 40 },
  )

  for (const type of ["keydown", "pointerdown"])
    addEventListener(
      type,
      () => {
        if (touched) return
        touched = true
        emit("LCP")
      },
      { once: true, capture: true },
    )

  const finish = () => {
    if (hasCLS) found.CLS ??= 0
    emit("LCP")
    emit("INP")
    emit("CLS")
  }
  addEventListener("visibilitychange", () => document.visibilityState == "hidden" && finish())
  return { sinks, history, finish }
}

/**
 * Starts the collector of `app` once and calls `app:vital` for each value as it becomes final.
 * `sink` also gets each value synchronously, those already reported first; the returned function reports the values a hidden page makes final.
 */
export function collectVitals(app: { hooks: Hooks<AppHooks> }, sink?: Sink): () => void {
  let collector = collectors.get(app)
  if (!collector) collectors.set(app, (collector = start(app)))
  if (sink) {
    collector.history.forEach(sink)
    collector.sinks.add(sink)
  }
  return collector.finish
}
