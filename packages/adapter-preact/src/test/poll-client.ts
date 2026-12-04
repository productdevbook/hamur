// Run by poll.test.ts in its own process: the adapter reads `window` when it loads to tell the browser from the server; prints JSON.
export {}
const noop = () => {}
type Listener = (event?: unknown) => void
const listeners = new Map<string, Set<Listener>>()
const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn({}))
let onLine = true
Object.assign(globalThis, {
  window: {},
  document: { visibilityState: "visible", addEventListener: noop, removeEventListener: noop },
  addEventListener: (type: string, fn: Listener) =>
    void (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn),
  removeEventListener: (type: string, fn: Listener) => void listeners.get(type)?.delete(fn),
})
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: {
    get onLine() {
      return onLine
    },
  },
})
const realSetTimeout = globalThis.setTimeout
globalThis.setTimeout = ((fn: () => void, ms?: number, ...rest: unknown[]) =>
  realSetTimeout(fn, ms !== undefined && ms >= 1000 ? ms / 20 : ms, ...rest)) as typeof setTimeout

const { h, render } = await import("preact")
const { RouterContext } = await import("../context.ts")
const { useOnline, usePoll } = await import("../index.ts")

const wait = (ms: number) => new Promise((resolve) => realSetTimeout(resolve, ms))
const container = {
  nodeType: 1,
  localName: "div",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  firstChild: null,
  childNodes: [],
}

const refreshed: unknown[] = []
const router = { refresh: async (options?: unknown) => void refreshed.push(options) }
const seen: boolean[] = []
function Page() {
  usePoll(1000, { keys: ["todos"] })
  seen.push(useOnline())
  return null
}
render(h(RouterContext.Provider, { value: router as never }, h(Page, null)), container as never)
await wait(150)
const mountedWith = { refreshed: refreshed.length, seen: seen.at(-1) }
for (let i = 0; i < 4; i++) {
  await wait(40)
  render(h(RouterContext.Provider, { value: { ...router } as never }, h(Page, null)), container as never)
}
const polled = refreshed.length
onLine = false
fire("offline")
await wait(150)
const offline = seen.at(-1)
onLine = true
fire("online")
await wait(150)
const online = seen.at(-1)
render(null, container as never)
await wait(150)
const stoppedAt = refreshed.length
await wait(150)
console.log(
  JSON.stringify({
    mountedWith,
    polled,
    first: refreshed[0],
    offline,
    online,
    stoppedAt,
    after: refreshed.length,
    listeners: [...listeners.values()].reduce((n, set) => n + set.size, 0),
  }),
)
