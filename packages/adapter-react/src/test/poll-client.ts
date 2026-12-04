// Run by poll.test.ts in its own process: React's client renders into a stub container, which needs a `window`; prints JSON.
export {}
const noop = () => {}
type Listener = (event?: unknown) => void
const listeners = new Map<string, Set<Listener>>()
const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn({}))
let onLine = true
const fakeDocument = { visibilityState: "visible", addEventListener: noop, removeEventListener: noop }
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
  document: fakeDocument,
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

const { createElement } = await import("react")
const { createRoot } = await import("react-dom/client")
const { RouterContext } = await import("../context.ts")
const { useOnline, usePoll } = await import("../index.ts")

console.error = noop
const wait = (ms: number) => new Promise((resolve) => realSetTimeout(resolve, ms))
const container = {
  nodeType: 1,
  tagName: "DIV",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  ownerDocument: { nodeType: 9, addEventListener: noop, removeEventListener: noop },
  addEventListener: noop,
  removeEventListener: noop,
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
const root = createRoot(container as never)
root.render(createElement(RouterContext.Provider, { value: router as never }, createElement(Page)))
await wait(20)
const mountedWith = { refreshed: refreshed.length, seen: seen.at(-1) }
for (let i = 0; i < 7; i++) {
  await wait(20)
  root.render(createElement(RouterContext.Provider, { value: { ...router } as never }, createElement(Page)))
}
const polled = refreshed.length
onLine = false
fire("offline")
await wait(20)
const offline = seen.at(-1)
onLine = true
fire("online")
await wait(20)
const online = seen.at(-1)
root.unmount()
await wait(20)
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
