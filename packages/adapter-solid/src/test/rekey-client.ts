// Run by index.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
import { createComponent, createEffect, createRoot, createSignal } from "solid-js"
import { mounted } from "./mount.ts"
import { createAsyncData } from "hamur/adapter"
import { AppContext, type AppState } from "../context.ts"
import { useAsyncData, useFetch, type UseAsyncDataResult } from "../index.ts"

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

const asyncData = createAsyncData()
const [slug, setSlug] = createSignal("a")
const seen: string[] = []
const calls: string[] = []
let result: UseAsyncDataResult<string> | undefined
const dispose = createRoot((dispose) => {
  mounted(
    createComponent(AppContext, {
      value: () => ({ app: { asyncData } }) as unknown as AppState,
      get children() {
        result = useAsyncData<string>(
          () => `post:${slug()}`,
          async () => {
            calls.push(slug())
            return `data of ${slug()}`
          },
        )
        createEffect(
          () => `${result!.status()} ${result!.data()}`,
          (value) => void seen.push(value),
        )
        return undefined
      },
    }),
  )
  return dispose
})
await settle()
setSlug("b")
await settle()
await result!.refresh()
await settle()
const shown = seen.length
await asyncData.refresh("post:a")
await settle()
dispose()

globalThis.fetch = (async (input: string) => Response.json({ id: input.split("/").pop() })) as typeof globalThis.fetch
const shared = createAsyncData()
const [id, setId] = createSignal("1")
let a: UseAsyncDataResult<{ id: string }> | undefined
let b: UseAsyncDataResult<{ id: string }> | undefined
const disposeShared = createRoot((dispose) => {
  mounted(
    createComponent(AppContext, {
      value: () => ({ app: { asyncData: shared } }) as unknown as AppState,
      get children() {
        a = useFetch<{ id: string }>(() => `/api/item/${id()}`)
        b = useFetch<{ id: string }>("/api/item/1")
        return undefined
      },
    }),
  )
  return dispose
})
await settle()
setId("2")
await settle()
await b!.refresh()
await settle()
const sharedResult = {
  a: a!.data()?.id,
  b: b!.data()?.id,
  slot1: (shared.get("$fetch:GET:/api/item/1")?.data as { id: string } | undefined)?.id,
}
disposeShared()

const requests: Array<{ url: string; signal?: AbortSignal }> = []
const stub = Object.assign(
  (url: string, options: { signal?: AbortSignal } = {}) => {
    requests.push({ url, signal: options.signal })
    return url.startsWith("/slow") ? new Promise(() => {}) : Promise.resolve({ url })
  },
  { raw: () => {} },
)
const [item, setItem] = createSignal("a")
let later: UseAsyncDataResult<unknown> | undefined
const disposeSignal = createRoot((dispose) => {
  mounted(
    createComponent(AppContext, {
      value: () => ({ app: { asyncData: createAsyncData(), fetch: stub } }) as unknown as AppState,
      get children() {
        const slow = useFetch(() => `/slow/${item()}`)
        later = useFetch("/api/later", { immediate: false, dedupe: "defer" })
        createEffect(
          () => slow.status(),
          () => {},
        )
        return undefined
      },
    }),
  )
  return dispose
})
await settle()
setItem("b")
await settle()
const idle = later!.status()
await later!.execute()
await settle()
const signal = {
  requests: requests.map((request) => `${request.url} ${request.signal?.aborted}`),
  idle,
  executed: later!.status(),
}
disposeSignal()
const causes: Record<string, string[]> = { k: [], j: [] }
const track =
  (name: string) =>
  (_key: string, _app: unknown, { cause }: { cause: string }) => (causes[name]!.push(cause), undefined)
const causesApp = { asyncData: createAsyncData() }
const [tick, setTick] = createSignal(0)
let kResult: UseAsyncDataResult<string> | undefined
const disposeCauses = createRoot((dispose) => {
  mounted(
    createComponent(AppContext, {
      value: () => ({ app: causesApp }) as unknown as AppState,
      get children() {
        kResult = useAsyncData<string>("c:k", async () => "k", { watch: [tick], getCachedData: track("k") })
        useAsyncData<string>("c:j", async () => "j", { getCachedData: track("j") })
        return undefined
      },
    }),
  )
  return dispose
})
await settle()
await kResult!.refresh()
await kResult!.execute()
setTick(1)
await settle()
await causesApp.asyncData.refreshHook("c:k")?.()
await Promise.all(causesApp.asyncData.hookedKeys().map((key: string) => causesApp.asyncData.refreshHook(key)?.()))
disposeCauses()
console.log(JSON.stringify({ causes, seen, calls, afterOldKey: seen.length - shown, shared: sharedResult, signal }))
