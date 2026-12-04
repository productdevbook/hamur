import { afterEach, beforeEach, expect, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import type { AppHooks } from "./hooks.ts"
import { collectVitals, type WebVitalMetric } from "./web-vitals.ts"

type Entry = Record<string, unknown>
const g = globalThis as Record<string, unknown>
const KEYS = ["PerformanceObserver", "addEventListener", "document"]
let saved: Record<string, unknown>
let listeners: Map<string, Array<() => void>>
let observers: Map<string, (list: { getEntries(): Entry[] }) => void>
let visibility: string

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((key) => [key, g[key]]))
  listeners = new Map()
  observers = new Map()
  visibility = "visible"
  class FakeObserver {
    static supportedEntryTypes = ["largest-contentful-paint", "paint", "navigation", "layout-shift", "event"]
    constructor(private callback: (list: { getEntries(): Entry[] }) => void) {}
    observe(init: { type: string }) {
      observers.set(init.type, this.callback)
    }
  }
  g.PerformanceObserver = FakeObserver
  g.addEventListener = (type: string, fn: () => void) => void listeners.set(type, [...(listeners.get(type) ?? []), fn])
  g.document = {
    get visibilityState() {
      return visibility
    },
  }
})

afterEach(() => {
  for (const key of KEYS) g[key] = saved[key]
})

const emit = (type: string, entries: Entry[]) => observers.get(type)!({ getEntries: () => entries })
const fire = (type: string) => (listeners.get(type) ?? []).forEach((fn) => fn())
const hide = () => {
  visibility = "hidden"
  fire("visibilitychange")
}

function setup() {
  const hooks = createHooks<AppHooks>()
  const metrics: WebVitalMetric[] = []
  hooks.hook("app:vital", (metric) => void metrics.push(metric))
  const app = { hooks }
  collectVitals(app)
  return { app, metrics }
}

const flush = () => Bun.sleep(0)

test("FCP and TTFB are reported at once, LCP at the first input, CLS and INP at hidden", async () => {
  const { metrics } = setup()
  emit("navigation", [{ responseStart: 120.6, type: "back_forward" }])
  emit("paint", [
    { name: "first-paint", startTime: 100 },
    { name: "first-contentful-paint", startTime: 900.2 },
  ])
  emit("largest-contentful-paint", [{ startTime: 1834.4 }])
  emit("layout-shift", [{ startTime: 100, value: 0.05 }])
  emit("event", [{ interactionId: 1, duration: 250 }])
  await flush()
  expect(metrics.map((metric) => metric.name)).toEqual(["TTFB", "FCP"])
  fire("pointerdown")
  emit("largest-contentful-paint", [{ startTime: 9000 }])
  await flush()
  expect(metrics.map((metric) => metric.name)).toEqual(["TTFB", "FCP", "LCP"])
  hide()
  await flush()
  expect(
    metrics.map((metric) => [metric.name, metric.value, metric.rating, metric.delta, metric.navigationType]),
  ).toEqual([
    ["TTFB", 121, "good", 121, "back-forward"],
    ["FCP", 900, "good", 900, "back-forward"],
    ["LCP", 1834, "good", 1834, "back-forward"],
    ["INP", 250, "needs-improvement", 250, "back-forward"],
    ["CLS", 0.05, "good", 0.05, "back-forward"],
  ])
  expect(new Set(metrics.map((metric) => metric.id)).size).toBe(5)
})

test("without an input LCP waits for hidden, and a second hidden reports only what changed, with a delta", async () => {
  const { metrics } = setup()
  emit("largest-contentful-paint", [{ startTime: 1200 }])
  emit("layout-shift", [{ startTime: 100, value: 0.05 }])
  await flush()
  expect(metrics).toHaveLength(0)
  hide()
  await flush()
  expect(metrics.map((metric) => metric.name)).toEqual(["LCP", "CLS"])
  hide()
  await flush()
  expect(metrics).toHaveLength(2)
  emit("layout-shift", [{ startTime: 200, value: 0.03 }])
  hide()
  await flush()
  expect(metrics.at(-1)).toMatchObject({ name: "CLS", value: 0.08, delta: 0.03, id: metrics[1]!.id })
})

test("CLS is 0 when it is supported and nothing shifted", async () => {
  const { metrics } = setup()
  hide()
  await flush()
  expect(metrics.map((metric) => [metric.name, metric.value])).toEqual([["CLS", 0]])
})

test("a second collectVitals call for the same app starts no new observers, and a late sink gets what was reported", () => {
  const { app } = setup()
  emit("paint", [{ name: "first-contentful-paint", startTime: 500 }])
  const before = new Map(observers)
  const late: WebVitalMetric[] = []
  collectVitals(app, (metric) => void late.push(metric))
  expect([...observers].every(([type, callback]) => before.get(type) === callback)).toBe(true)
  expect(late.map((metric) => metric.name)).toEqual(["FCP"])
})
