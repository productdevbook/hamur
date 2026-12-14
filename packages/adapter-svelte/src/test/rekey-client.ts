// Run by index.test.ts as `bun --conditions=browser`, so `svelte` resolves to its client runtime; prints JSON.
import { createAsyncData } from "hamur/adapter"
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
const { default: Rekey } = (await import("./Rekey.svelte")) as unknown as {
  default: (anchor: null, props: object) => { refresh(): Promise<void> }
}

const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve, 0))
  flushSync()
}

const asyncData = createAsyncData()
const slug = slugState("a")
const seen: string[] = []
const calls: string[] = []
let instance: { refresh(): Promise<void> } | undefined
const dispose = root(() => {
  instance = Rekey(null, { app: { asyncData }, slug, seen, calls })
})
await settle()
slug.value = "b"
flushSync()
await settle()
await instance!.refresh()
flushSync()
const shown = seen.length
await asyncData.refresh("post:a")
await settle()
dispose()

const { default: Signal } = (await import("./Signal.svelte")) as unknown as {
  default: (anchor: null, props: object) => { execute(): Promise<void> }
}
const requests: Array<{ url: string; signal?: AbortSignal }> = []
const fetch = Object.assign(
  (url: string, options: { signal?: AbortSignal } = {}) => {
    requests.push({ url, signal: options.signal })
    return url.startsWith("/slow") ? new Promise(() => {}) : Promise.resolve({ url })
  },
  { raw: () => {} },
)
const item = slugState("a")
const signalSeen: string[] = []
let signalInstance: { execute(): Promise<void> } | undefined
const disposeSignal = root(() => {
  signalInstance = Signal(null, { app: { asyncData: createAsyncData(), fetch }, slug: item, seen: signalSeen })
})
await settle()
item.value = "b"
flushSync()
await settle()
await signalInstance!.execute()
await settle()
disposeSignal()
const signal = {
  requests: requests.map((request) => `${request.url} ${request.signal?.aborted}`),
  last: signalSeen.at(-1),
}
const causes: Record<string, string[]> = { k: [], j: [] }
const track =
  (name: string) =>
  (_key: string, _app: unknown, { cause }: { cause: string }) => (causes[name]!.push(cause), undefined)
const { default: Causes } = (await import("./Causes.svelte")) as unknown as {
  default: (anchor: null, props: object) => { refresh(): Promise<void>; execute(): Promise<void> }
}
const causesApp = { asyncData: createAsyncData() }
const tick = slugState("0")
let causesInstance: { refresh(): Promise<void>; execute(): Promise<void> } | undefined
const disposeCauses = root(() => {
  causesInstance = Causes(null, { app: causesApp, tick: tick as never, track })
})
await settle()
await causesInstance!.refresh()
await causesInstance!.execute()
tick.value = "1"
flushSync()
await settle()
await causesApp.asyncData.refreshHook("c:k")?.()
await Promise.all(causesApp.asyncData.hookedKeys().map((key: string) => causesApp.asyncData.refreshHook(key)?.()))
disposeCauses()
console.log(JSON.stringify({ causes, seen, calls, afterOldKey: seen.length - shown, signal }))
