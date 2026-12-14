// Run by index.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { asyncDataKey, createAsyncData } from "hamur/adapter"
import { compileSvelte, compileSvelteModule } from "../plugin.ts"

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

const { flushSync } = await import("svelte")
const { root, slugState } = await import("./rekey-root.svelte.ts")
const { default: Handler } = (await import("./Handler.svelte")) as unknown as {
  default: (anchor: null, props: object) => void
}

const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
  flushSync()
}

const calls: number[] = []
const getPost = Object.assign(
  async (input: { id: number }, init: { signal: AbortSignal }) => (
    calls.push(init.signal instanceof AbortSignal ? input.id : -1),
    { title: `post ${input.id}` }
  ),
  { id: "getPost", url: "/_hamur/fn/getPost", method: "GET", [Symbol.for("hamur.function")]: true },
)
const keysOf = (asyncData: ReturnType<typeof createAsyncData>) =>
  asyncData
    .keys()
    .filter((key) => key.startsWith("$fn:getPost:"))
    .sort()
const expected = (...ids: number[]) => ids.map((id) => asyncDataKey(getPost as never, { id })).sort()

const asyncData = createAsyncData()
const app = { asyncData }
const id = slugState("1") as unknown as { value: string }
const seen: string[] = []
const dispose = root(() => {
  Handler(null, { app, fn: getPost, input: { id: 1 } })
  Handler(null, { app, fn: getPost, input: { id: 1 } })
  Handler(null, { app, fn: getPost, input: () => ({ id: Number(id.value) }), seen })
})
await settle()
const shared = { calls: [...calls], keys: keysOf(asyncData), expected: expected(1) }
id.value = "2"
flushSync()
await settle()
const rekeyed = { calls: [...calls], keys: keysOf(asyncData), expected: expected(1, 2), seen: [...seen] }
await Promise.all(keysOf(asyncData).map((key) => asyncData.refreshHook(key)?.()))
await settle()
const refreshed = [...calls].sort()
dispose()

calls.length = 0
const hydrated = createAsyncData({
  initial: { [asyncDataKey(getPost as never, { id: 1 })]: { data: { title: "from payload" } } },
})
const disposeHydrated = root(() =>
  Handler(null, { app: { asyncData: hydrated }, fn: getPost, input: { id: 1 }, seen: [] }),
)
await settle()
const hydratedCalls = calls.length
disposeHydrated()
console.log(JSON.stringify({ shared, rekeyed, refreshed, hydratedCalls }))
