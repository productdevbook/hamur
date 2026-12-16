// Run by poll.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
export {}
const noop = () => {}
type Listener = (event?: unknown) => void
const listeners = new Map<string, Set<Listener>>()
const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn({}))
let onLine = true
Object.assign(globalThis, {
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

const { createComponent, createEffect, createRoot } = await import("solid-js")
const { mounted } = await import("./mount.ts")
const { AppContext } = await import("../context.ts")
const { useOnline, usePoll } = await import("../index.ts")
type AppState = import("../context.ts").AppState

const wait = (ms: number) => new Promise((resolve) => realSetTimeout(resolve, ms))
const refreshed: unknown[] = []
const router = { refresh: async (options?: unknown) => void refreshed.push(options) }
const seen: boolean[] = []
const dispose = createRoot((dispose) => {
  mounted(
    createComponent(AppContext, {
      value: () => ({ router }) as unknown as AppState,
      get children() {
        usePoll(1000, { keys: ["todos"] })
        const online = useOnline()
        createEffect(
          () => online(),
          (value) => void seen.push(value),
        )
        return undefined
      },
    }),
  )
  return dispose
})
await wait(20)
const mountedWith = { seen: seen.at(-1) }
for (let waited = 0; refreshed.length < 2 && waited < 5000; waited += 10) await wait(10)
const polled = refreshed.length
onLine = false
fire("offline")
await wait(20)
const offline = seen.at(-1)
onLine = true
fire("online")
await wait(20)
const online = seen.at(-1)
dispose()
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
