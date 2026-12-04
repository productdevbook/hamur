// Run by index.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
import { createComponent, createEffect, createRoot, createSignal } from "solid-js"
import { mounted } from "./mount.ts"
import { asyncDataKey, createAsyncData } from "hamur/adapter"
import { AppContext, type AppState } from "../context.ts"
import { useAsyncData } from "../index.ts"

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

const calls: number[] = []
const getPost = Object.assign(
  async (input: { id: number }, init: { signal: AbortSignal }) => (
    calls.push(init.signal instanceof AbortSignal ? input.id : -1),
    { title: `post ${input.id}` }
  ),
  { id: "getPost", url: "/_hamur/fn/getPost", method: "GET", [Symbol.for("hamur.function")]: true },
)
const use = useAsyncData as (...args: unknown[]) => { data(): { title: string } | undefined; status(): string }
const keysOf = (asyncData: ReturnType<typeof createAsyncData>) =>
  asyncData
    .keys()
    .filter((key) => key.startsWith("$fn:getPost:"))
    .sort()
const expected = (...ids: number[]) => ids.map((id) => asyncDataKey(getPost as never, { id })).sort()
const under = (asyncData: ReturnType<typeof createAsyncData>, run: () => void) =>
  createRoot((dispose) => {
    mounted(
      createComponent(AppContext, {
        value: () => ({ app: { asyncData } }) as unknown as AppState,
        get children() {
          run()
          return undefined
        },
      }),
    )
    return dispose
  })

const asyncData = createAsyncData()
const [id, setId] = createSignal(1)
const seen: string[] = []
const dispose = under(asyncData, () => {
  use(getPost, { id: 1 })
  use(getPost, { id: 1 })
  const moving = use(getPost, () => ({ id: id() }))
  createEffect(
    () => `${moving.status()} ${moving.data()?.title}`,
    (value) => void seen.push(value),
  )
})
await settle()
const shared = { calls: [...calls], keys: keysOf(asyncData), expected: expected(1) }
setId(2)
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
const disposeHydrated = under(hydrated, () => use(getPost, { id: 1 }))
await settle()
const hydratedCalls = calls.length
disposeHydrated()
console.log(JSON.stringify({ shared, rekeyed, refreshed, hydratedCalls }))
