import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import { createAppContext } from "../app/app.ts"
import { runLoaders } from "../app/loader.ts"
import { runMiddleware, type Middleware, type MiddlewareRecord } from "../app/middleware.ts"
import { runAppPlugins } from "../app/plugin.ts"
import { createState } from "../app/state.ts"
import { createRouteContextValues } from "../app/route-context.ts"
import { setTiming } from "../app/timing.ts"
import type { ResolvedRoute } from "./types.ts"
import type { $Fetch, FetchOptions } from "../shared/fetch.ts"
import { createHead } from "../app/head.ts"
import { installTiming, marks, onMark } from "./timing.ts"

const to = {
  name: "x",
  path: "/x",
  fullPath: "/x",
  params: {},
  query: {},
  search: {},
  hash: "",
  meta: {},
  matched: [],
} satisfies ResolvedRoute
const app = () => createAppContext({ state: createState(), config: { public: {} }, head: createHead() })
const names = () => marks().map((entry) => entry.name)

const saved = Object.getOwnPropertyDescriptor(globalThis, "location")

beforeEach(() => {
  performance.clearMeasures()
  Object.defineProperty(globalThis, "location", { configurable: true, value: new URL("http://localhost:3000/") })
})

afterEach(() => {
  setTiming(undefined)
  performance.clearMeasures()
  if (saved) Object.defineProperty(globalThis, "location", saved)
  else delete (globalThis as Record<string, unknown>).location
})

test("without installTiming nothing is measured", async () => {
  const context = app()
  await runAppPlugins([{ name: "p", load: async () => ({ default: () => {} }) }], context)
  expect(names()).toEqual([])
})

test("a plugin setup and each app hook call are measured on the Hamur track, in the Chrome extensibility format", async () => {
  let now = 1_000
  const clock = spyOn(performance, "now").mockImplementation(() => now)
  installTiming()
  const context = app()
  context.hooks.hook("app:created", () => void (now += 5))
  await runAppPlugins([{ name: "slow", load: async () => ({ default: () => void (now += 20) }) }], context)
  clock.mockRestore()
  expect(names()).toEqual(["hamur:plugin:slow", "hamur:hook:app:created"])
  const [plugin, hook] = marks() as PerformanceMeasure[]
  expect(plugin!.duration).toBe(20)
  expect(hook!.duration).toBe(5)
  expect(plugin!.detail).toMatchObject({
    devtools: { dataType: "track-entry", track: "Hamur" },
    hamur: { kind: "plugin", name: "slow" },
  })
})

test("a middleware step is measured by its name, also when it throws", async () => {
  installTiming()
  const bad: Middleware = function bad() {
    throw new Error("no")
  }
  const records: MiddlewareRecord[] = [{ name: "@acme/auth/src/guard.ts", load: async () => ({ default: () => {} }) }]
  const ctx = { state: createState(), app: app(), context: createRouteContextValues() }
  await expect(runMiddleware(records, [{ meta: { middleware: [bad] } }], to, undefined, ctx)).rejects.toThrow("no")
  expect(names()).toEqual(["hamur:middleware:@acme/auth/src/guard.ts", "hamur:middleware:bad"])
})

test("a loader is measured with its trace id, and its fetch sends traceparent to this origin only", async () => {
  installTiming()
  const sent: Array<{ input: string; headers: Record<string, string> }> = []
  const base = (async (input: string, options?: FetchOptions) =>
    void sent.push({ input, headers: Object.fromEntries(new Headers(options?.headers)) })) as unknown as $Fetch
  base.raw = base as never
  base.stream = base as never
  const load = async ({ fetch }: { fetch: $Fetch }) => {
    await fetch("/api/greet")
    await fetch("https://elsewhere.test/api")
    await fetch("/api/own", { headers: { traceparent: "00-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-bbbbbbbbbbbbbbbb-01" } })
    return "ok"
  }
  const outcomes = await runLoaders([{ name: "home", loader: async () => ({ load }) as never }], {
    fetch: base,
  } as never)
  expect(outcomes).toMatchObject([{ name: "home", type: "data", data: "ok" }])
  expect(names()).toEqual(["hamur:loader:home"])
  const { trace, span } = (marks()[0] as PerformanceMeasure).detail.hamur as { trace: string; span: string }
  expect(trace).toMatch(/^[0-9a-f]{32}$/)
  expect(sent[0]!.headers.traceparent).toBe(`00-${trace}-${span}-01`)
  expect(sent[1]!.headers.traceparent).toBeUndefined()
  expect(sent[2]!.headers.traceparent).toBe("00-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-bbbbbbbbbbbbbbbb-01")
})

test("onMark hears each measure and stops when asked", async () => {
  installTiming()
  const heard: string[] = []
  const stop = onMark((entry) => void heard.push(entry.name))
  await runAppPlugins([{ name: "a", load: async () => ({ default: () => {} }) }], app())
  stop()
  await runAppPlugins([{ name: "b", load: async () => ({ default: () => {} }) }], app())
  expect(heard).toEqual(["hamur:plugin:a", "hamur:hook:app:created"])
})
