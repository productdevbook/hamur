// Run by poll.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { compileSvelte, compileSvelteModule } from "../plugin.ts"
import { target } from "./fake-dom.ts"

type Listener = (event?: unknown) => void
const noop = () => {}
const listeners = new Map<string, Set<Listener>>()
const fire = (type: string) => listeners.get(type)?.forEach((fn) => fn({}))
let onLine = true
Object.assign(globalThis.document, { visibilityState: "visible", addEventListener: noop, removeEventListener: noop })
Object.assign(globalThis, {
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

Bun.plugin({
  name: "hamur-svelte-client-test",
  setup(build) {
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte\.ts$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelteModule(path, await Bun.file(path).text(), "client"),
      loader: "js",
    }))
    build.onLoad({ filter: /adapter-svelte[\\/]src[\\/].*\.svelte$/, namespace: "file" }, async ({ path }) => ({
      contents: compileSvelte(path, await Bun.file(path).text(), "client").code,
      loader: "js",
    }))
  },
})

const { flushSync, mount, unmount } = await import("svelte")
const { default: Poll } = await import("./Poll.svelte")

const wait = async (ms: number) => {
  await new Promise((resolve) => realSetTimeout(resolve, ms))
  flushSync()
}
const refreshed: unknown[] = []
const router = { refresh: async (options?: unknown) => void refreshed.push(options) }
const seen: boolean[] = []
const app = mount(Poll as never, { target: target as never, props: { router, seen } })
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
unmount(app)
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
