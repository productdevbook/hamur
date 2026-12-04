// Run by index.test.ts in its own process: the adapter reads `window` when it loads to tell the browser from the server; prints JSON.
import type { UseAsyncDataResult } from "../index.ts"
const noop = () => {}
Object.assign(globalThis, { window: {} })
const { Fragment, h, render } = await import("preact")
const { useState } = await import("preact/hooks")
const { clearAsyncData } = await import("hamur/app")
const { asyncDataKey, createAppContext, createAsyncData, createHead, createState } = await import("hamur/adapter")
const { AppContextContext } = await import("../context.ts")
const { useAsyncData, useFetch } = await import("../index.ts")
type Result = UseAsyncDataResult<unknown>

const settle = () => new Promise((resolve) => setTimeout(resolve, 60))
const requests: Array<{ url: string; page?: unknown; signal?: AbortSignal }> = []
const fetcher = Object.assign(
  (url: string, options: { query?: { page?: unknown }; signal?: AbortSignal } = {}) => {
    requests.push({ url, page: options.query?.page, signal: options.signal })
    return url.startsWith("/slow") ? new Promise(() => {}) : Promise.resolve({ url, page: options.query?.page })
  },
  { raw: noop },
)
const app = createAppContext({
  state: createState(),
  asyncData: createAsyncData(),
  config: { public: {} },
  head: createHead(),
  fetch: fetcher as never,
})
const container = {
  nodeType: 1,
  localName: "div",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  firstChild: null,
  childNodes: [],
}
const show = (node: unknown) => render(h(AppContextContext.Provider, { value: app }, node as never), container as never)

let setPage: (page: number) => void = noop
let posts: Result | undefined
const statuses: string[] = []
function Posts() {
  const [page, set] = useState(1)
  setPage = set
  posts = useAsyncData("posts", () => fetcher("/api/posts", { query: { page } }), { watch: [page] })
  statuses.push(posts.status)
  return null
}
let setSlug: (slug: string) => void = noop
function Item() {
  const [slug, set] = useState("a")
  setSlug = set
  useFetch(() => `/slow/${slug}`)
  return null
}
let later: Result | undefined
function Later() {
  later = useFetch("/api/later", { immediate: false, dedupe: "defer" })
  return null
}

show(h(Posts, null))
await settle()
const firstStatuses = [...statuses]
setPage(2)
await settle()
const afterWatch = requests.map((request) => request.page)
setPage(3)
await settle()
await posts!.refresh()
await settle()
const afterRefresh = requests.map((request) => request.page)
clearAsyncData(app, "posts")
await settle()
const cleared = { status: posts!.status, requests: requests.length }
await posts!.execute()
await settle()
const afterClear = {
  status: posts!.status,
  page: (posts!.data as { page: number }).page,
  requests: requests.length - cleared.requests,
}

requests.length = 0
show(h(Item, null))
await settle()
setSlug("b")
await settle()
const aborted = requests.map((request) => `${request.url} ${request.signal?.aborted}`)

requests.length = 0
show(h(Later, null))
await settle()
const idle = { status: later!.status, requests: requests.length }
await later!.execute()
await settle()
const executed = { status: later!.status, requests: requests.length }

const handlerCalls: number[] = []
const getPost = Object.assign(
  async (input: { id: number }, init: { signal: AbortSignal }) => (
    handlerCalls.push(init.signal instanceof AbortSignal ? input.id : -1),
    { id: input.id, n: handlerCalls.length }
  ),
  { id: "getPost", url: "/_hamur/fn/getPost", method: "GET", [Symbol.for("hamur.function")]: true },
)
const useHandlerData = useAsyncData as (...args: unknown[]) => Result
let setPostId: (id: number) => void = noop
let post: Result | undefined
function ByState() {
  const [id, set] = useState(1)
  setPostId = set
  post = useHandlerData(getPost, { id })
  return null
}
function Fixed() {
  useHandlerData(getPost, () => ({ id: 2 }))
  return null
}
show(h(Fragment, null, h(ByState, null), h(Fixed, null)))
await settle()
const handlerFirst = [...handlerCalls].sort()
const handlerKeys = app.asyncData
  .keys()
  .filter((key) => key.startsWith("$fn:getPost:"))
  .sort()
await Promise.all(handlerKeys.map((key) => app.asyncData.refreshHook(key)?.()))
const handlerRefreshed = [...handlerCalls].sort()
setPostId(3)
await settle()
const handlerKeyed = {
  calls: handlerCalls.length,
  shown: (post!.data as { id: number }).id,
  keys: app.asyncData
    .keys()
    .filter((key) => key.startsWith("$fn:getPost:"))
    .sort(),
}
const handlerExpected = [2, 3].map((id) => asyncDataKey(getPost as never, { id })).sort()
show(null)
await settle()
const causes: Record<string, string[]> = { k: [], j: [] }
const track =
  (name: string) =>
  (_key: string, _app: unknown, { cause }: { cause: string }) => (causes[name]!.push(cause), undefined)
let setTick: (tick: number) => void = noop
let kResult: Result | undefined
function Causes() {
  const [tick, set] = useState(0)
  setTick = set
  kResult = useAsyncData("c:k", () => fetcher("/api/k"), { watch: [tick], getCachedData: track("k") })
  useAsyncData("c:j", () => fetcher("/api/j"), { getCachedData: track("j") })
  return null
}
show(h(Causes, null))
await settle()
await kResult!.refresh()
await kResult!.execute()
setTick(1)
await settle()
await app.asyncData.refreshHook("c:k")?.()
await Promise.all(app.asyncData.hookedKeys().map((key: string) => app.asyncData.refreshHook(key)?.()))
show(null)
await settle()
console.log(
  JSON.stringify({
    handlerFirst,
    handlerRefreshed,
    handlerKeys: handlerKeys.length,
    handlerKeyed: { ...handlerKeyed, keys: handlerKeyed.keys.join() === handlerExpected.join() },
    causes,
    firstStatuses,
    afterWatch,
    afterRefresh,
    cleared,
    afterClear,
    aborted,
    idle,
    executed,
    hasPosts: app.asyncData.has("posts"),
  }),
)
