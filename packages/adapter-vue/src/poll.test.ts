import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createRenderer, createSSRApp, defineComponent, h, watchEffect } from "vue"
import { renderToString } from "vue/server-renderer"
import { RouterKey } from "./context.ts"
import { useOnline, usePoll } from "./index.ts"

type Listener = (event?: unknown) => void
const g = globalThis as Record<string, unknown>
const KEYS = ["document", "addEventListener", "removeEventListener", "navigator"] as const
const saved = new Map<string, PropertyDescriptor | undefined>()
let listeners: Map<string, Set<Listener>>
let onLine: boolean
const realSetTimeout = globalThis.setTimeout
const wait = (ms: number) => new Promise((resolve) => realSetTimeout(resolve, ms))
const until = async (done: () => boolean) => {
  for (const deadline = performance.now() + 2000; !done() && performance.now() < deadline;) await wait(10)
}
const count = () => [...listeners.values()].reduce((n, set) => n + set.size, 0)
const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn({}))

beforeEach(() => {
  listeners = new Map()
  onLine = true
  const fakes: Record<string, unknown> = {
    document: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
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
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete g[key]
  }
})

const nodes = {
  insert() {},
  remove() {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  setText() {},
  setElementText() {},
  parentNode: () => null,
  nextSibling: () => null,
  patchProp() {},
}

describe("usePoll and useOnline", () => {
  test("usePoll below 1000 ms throws a RangeError", () => {
    expect(() => usePoll(200)).toThrow(new RangeError("usePoll() needs at least 1000 ms (got 200)"))
  })

  test("on the server usePoll starts nothing and useOnline is true", async () => {
    const refreshed: unknown[] = []
    const Page = defineComponent({
      setup() {
        usePoll(1000)
        const online = useOnline()
        return () => h("p", String(online.value))
      },
    })
    const app = createSSRApp(Page)
    app.provide(RouterKey, { refresh: async (options?: unknown) => void refreshed.push(options) } as never)
    expect(await renderToString(app)).toBe("<p>true</p>")
    await wait(80)
    expect(refreshed).toEqual([])
  })

  test("a poll refreshes with its keys while mounted and stops on unmount; useOnline follows the events", async () => {
    const refreshed: unknown[] = []
    const seen: boolean[] = []
    const Page = defineComponent({
      setup() {
        usePoll(1000, { keys: ["todos"] })
        const online = useOnline()
        watchEffect(() => void seen.push(online.value))
        return () => null
      },
    })
    const app = createRenderer(nodes as never).createApp(Page)
    app.provide(RouterKey, { refresh: async (options?: unknown) => void refreshed.push(options) } as never)
    app.mount({} as never)
    await until(() => refreshed.length >= 2)
    expect(refreshed.length).toBeGreaterThanOrEqual(2)
    expect(refreshed[0]).toEqual(["todos"])
    onLine = false
    fire("offline")
    await wait(20)
    expect(seen.at(-1)).toBe(false)
    onLine = true
    fire("online")
    await wait(20)
    expect(seen.at(-1)).toBe(true)
    app.unmount()
    await wait(20)
    const stoppedAt = refreshed.length
    await wait(150)
    expect(refreshed.length).toBe(stoppedAt)
    expect(count()).toBe(0)
  })
})
