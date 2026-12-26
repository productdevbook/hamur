import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import type { RenderContext } from "hamur/adapter"
import { useOnline, usePoll } from "./index.ts"
import { RERUN_STATE_KEY } from "./context.ts"
import { render } from "./runtime/server.ts"
import { setNavigationHookTarget } from "../../hamur/src/app/navigation.ts"

type Listener = (event?: unknown) => void
const g = globalThis as Record<string, unknown>
const KEYS = ["addEventListener", "removeEventListener", "navigator"] as const
const saved = new Map<string, PropertyDescriptor | undefined>()
const realSetTimeout = globalThis.setTimeout
const wait = (ms: number) => new Promise((resolve) => realSetTimeout(resolve, ms))
const until = async (done: () => boolean) => {
  for (const deadline = performance.now() + 2000; !done() && performance.now() < deadline;) await wait(10)
}
let listeners: Map<string, Set<Listener>>
let onLine: boolean
let refreshed: unknown[]

beforeEach(() => {
  listeners = new Map()
  onLine = true
  refreshed = []
  const fakes: Record<string, unknown> = {
    addEventListener: (type: string, fn: Listener) =>
      void (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn),
    removeEventListener: (type: string, fn: Listener) => void listeners.get(type)?.delete(fn),
    navigator: {
      get onLine() {
        return onLine
      },
    },
  }
  for (const key of KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
  globalThis.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) =>
    realSetTimeout(fn, ms !== undefined && ms >= 1000 ? ms / 20 : ms, ...rest)) as typeof setTimeout
})

afterEach(() => {
  globalThis.setTimeout = realSetTimeout
  delete g.document
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete g[key]
  }
})

function context(component: () => string, app: object = {}): RenderContext {
  return {
    url: new URL("http://localhost/"),
    route: {
      name: "index",
      path: "/",
      fullPath: "/",
      params: {},
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    tree: { components: [{ id: "index", component }] },
    payload: {},
    head: {},
    app,
    stream: false,
    baseURL: "/",
    href: (to: string) => to,
    navigator: {
      get: () => ({ state: "idle" }),
      subscribe: () => () => {},
      refresh: async (options?: unknown) => void refreshed.push(options),
    },
  } as unknown as RenderContext
}

describe("usePoll and useOnline", () => {
  test("usePoll below 1000 ms throws its code", () => {
    expect(() => usePoll(200)).toThrow(expect.objectContaining({ code: "HAMUR_E3044" }))
  })

  test("on the server usePoll starts nothing and useOnline is true", async () => {
    const state = new Map()
    const result = await render(context(() => (usePoll(1000), `online=${useOnline().value}`), { state }))
    expect(state.get(RERUN_STATE_KEY)).toBe(true)
    expect(result.body).toBe("<!--hamur-page-->online=true<!--/hamur-page-->")
    await wait(80)
    expect(refreshed).toEqual([])
  })

  test("in the browser a poll refreshes with its keys until its stop function runs; useOnline reads navigator.onLine", async () => {
    Object.defineProperty(globalThis, "document", {
      value: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
      configurable: true,
      writable: true,
    })
    let stop!: () => void
    let online!: { readonly value: boolean }
    await render(
      context(() => {
        stop = usePoll(1000, { keys: ["todos"] })
        online = useOnline()
        return ""
      }),
    )
    await until(() => refreshed.length >= 2)
    expect(refreshed.length).toBeGreaterThanOrEqual(2)
    expect(refreshed[0]).toEqual(["todos"])
    expect(online.value).toBe(true)
    onLine = false
    expect(online.value).toBe(false)
    stop()
    await wait(20)
    const stoppedAt = refreshed.length
    await wait(150)
    expect(refreshed.length).toBe(stoppedAt)
  })

  test("a second call with the same interval and keys in the same app shares the running poll; another app has its own", async () => {
    Object.defineProperty(globalThis, "document", {
      value: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
      configurable: true,
      writable: true,
    })
    const app = {}
    const stops: Array<() => void> = []
    for (let paint = 0; paint < 2; paint++) await render(context(() => (stops.push(usePoll(1000)), ""), app))
    expect(stops[0]).toBe(stops[1]!)
    await render(context(() => (stops.push(usePoll(1000)), ""), {}))
    expect(stops[2]).not.toBe(stops[0]!)
    const next = context(() => (stops.push(usePoll(1000)), ""), app)
    await render({ ...next, route: { ...next.route, name: "other" } })
    expect(stops[3]).not.toBe(stops[0]!)
    for (const stop of stops) stop()
  })

  test("a call on the server keeps nothing: the same app starts a poll once it runs in a browser", async () => {
    const app = {}
    await render(context(() => (usePoll(1000), ""), app))
    Object.defineProperty(globalThis, "document", {
      value: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
      configurable: true,
      writable: true,
    })
    let stop!: () => void
    await render(context(() => ((stop = usePoll(1000)), ""), app))
    await wait(80)
    expect(refreshed.length).toBeGreaterThanOrEqual(1)
    stop()
  })

  test("a poll stops when a navigation leaves its page and stays while the page stays", async () => {
    Object.defineProperty(globalThis, "document", {
      value: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
      configurable: true,
      writable: true,
    })
    let after!: (navigation: { to: { name: string } | null }) => void
    setNavigationHookTarget({
      onBeforeNavigate: () => () => {},
      onNavigate: () => () => {},
      onAfterNavigate: (fn) => ((after = fn as never), () => {}),
    })
    try {
      await render(context(() => (usePoll(1000), "")))
      after({ to: { name: "index" } })
      await wait(80)
      const whileStaying = refreshed.length
      expect(whileStaying).toBeGreaterThanOrEqual(1)
      after({ to: { name: "other" } })
      await wait(20)
      const stoppedAt = refreshed.length
      await wait(150)
      expect(refreshed.length).toBe(stoppedAt)
    } finally {
      setNavigationHookTarget(undefined)
    }
  })
})
