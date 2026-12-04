// Run by async-data.test.ts in its own process: React's client renders into a stub container, which needs a `window`; prints JSON.
import type { UseAsyncDataResult } from "../index.ts"
const noop = () => {}
Object.assign(globalThis, {
  window: { event: undefined, HTMLIFrameElement: class {}, document: { activeElement: null, body: null } },
})
const { Fragment, createElement, useEffect, useState } = await import("react")
const { createRoot } = await import("react-dom/client")
const { clearAsyncData } = await import("hamur/app")
const { asyncDataKey, createAppContext, createAsyncData, createHead, createState } = await import("hamur/adapter")
const { AppContextContext } = await import("../context.ts")
const { useAsyncData, useFetch } = await import("../index.ts")
type Result = UseAsyncDataResult<unknown>

const errors: string[] = []
console.error = (...args: unknown[]) => void errors.push(args.map(String).join(" "))
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
// A setter captured in a render that suspended and never committed drops its update, so steps wait for commits, not a timer.
const until = async (what: string, ok: () => boolean) => {
  for (const end = performance.now() + 2000; !ok(); await new Promise((resolve) => setTimeout(resolve, 1))) {
    if (performance.now() > end) throw new Error(`timed out waiting for ${what}`)
  }
}
const committed: Record<string, unknown> = {}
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
  tagName: "DIV",
  nodeName: "DIV",
  namespaceURI: "http://www.w3.org/1999/xhtml",
  ownerDocument: { nodeType: 9, addEventListener: noop, removeEventListener: noop },
  addEventListener: noop,
  removeEventListener: noop,
  firstChild: null,
  childNodes: [],
}
const root = createRoot(container as never)
const show = (node: unknown) => root.render(createElement(AppContextContext.Provider, { value: app }, node as never))

let setPage: (page: number) => void = noop
let posts: Result | undefined
const statuses: string[] = []
function Posts() {
  const [page, set] = useState(1)
  setPage = set
  posts = useAsyncData("posts", () => fetcher("/api/posts", { query: { page } }), { watch: [page] })
  statuses.push(posts.status)
  useEffect(() => void (committed.posts = page))
  return null
}
let setSlug: (slug: string) => void = noop
function Item() {
  const [slug, set] = useState("a")
  setSlug = set
  useFetch(() => `/slow/${slug}`, { lazy: true })
  useEffect(() => void (committed.item = slug))
  return null
}
let later: Result | undefined
function Later() {
  later = useFetch("/api/later", { immediate: false, dedupe: "defer" })
  useEffect(() => void (committed.later = true))
  return null
}
let layoutRenders = 0
function Layout({ children }: { children?: unknown }) {
  layoutRenders++
  useAsyncData("who", () => fetcher("/api/who"))
  useEffect(() => void (committed.layout = true))
  return children as never
}
function Page() {
  useAsyncData("who", () => fetcher("/api/who"))
  useEffect(() => void (committed.page = true))
  return null
}

const pageOf = () => (posts!.status === "success" ? (posts!.data as { page: number }).page : undefined)
show(createElement(Posts))
await until("posts to commit page 1", () => committed.posts === 1 && pageOf() === 1)
setPage(2)
await until("posts to show page 2", () => committed.posts === 2 && pageOf() === 2)
const afterWatch = requests.map((request) => request.page)
setPage(3)
await until("posts to show page 3", () => committed.posts === 3 && pageOf() === 3)
await posts!.refresh()
const afterRefresh = requests.map((request) => request.page)
clearAsyncData(app, "posts")
await until("posts to be idle", () => posts!.status === "idle")
const cleared = { status: posts!.status, data: posts!.data, requests: requests.length }
await posts!.execute()
await until("posts to succeed again", () => posts!.status === "success")
const afterClear = {
  status: posts!.status,
  page: (posts!.data as { page: number }).page,
  requests: requests.length - cleared.requests,
}

requests.length = 0
show(createElement(Item))
await until("item to commit slug a", () => committed.item === "a")
setSlug("b")
await until("item to commit slug b", () => committed.item === "b")
const aborted = requests.map((request) => `${request.url} ${request.signal?.aborted}`)

requests.length = 0
show(createElement(Later))
await until("later to commit", () => committed.later === true)
const idle = { status: later!.status, requests: requests.length }
await later!.execute()
await until("later to succeed", () => later!.status === "success")
const executed = { status: later!.status, requests: requests.length }

requests.length = 0
show(createElement(Layout, null, null))
await until("layout to commit", () => committed.layout === true && app.asyncData.get("who")?.status === "success")
show(createElement(Layout, null, createElement(Page)))
await until("page to commit", () => committed.page === true)
await settle()
const shared = { requests: requests.length, layoutRenders }
const handlerCalls: number[] = []
const getPost = Object.assign(
  async (input: { id: number }, init: { signal: AbortSignal }) => (
    handlerCalls.push(init.signal instanceof AbortSignal ? input.id : -1),
    { id: input.id, n: handlerCalls.length }
  ),
  { id: "getPost", url: "/_hamur/fn/getPost", method: "GET", [Symbol.for("hamur.function")]: true },
)
let setPostId: (id: number) => void = noop
let post: Result | undefined
function ByState() {
  const [id, set] = useState(1)
  setPostId = set
  post = (useAsyncData as (...args: unknown[]) => Result)(getPost, { id })
  useEffect(() => void (committed.post = id))
  return null
}
function Fixed() {
  ;(useAsyncData as (...args: unknown[]) => Result)(getPost, () => ({ id: 2 }))
  useEffect(() => void (committed.fixed = true))
  return null
}
show(createElement(Fragment, null, createElement(ByState), createElement(Fixed)))
await until(
  "both inputs to succeed",
  () =>
    committed.post === 1 &&
    committed.fixed === true &&
    app.asyncData.get(asyncDataKey(getPost as never, { id: 2 }))?.status === "success" &&
    app.asyncData.get(asyncDataKey(getPost as never, { id: 1 }))?.status === "success",
)
const handlerFirst = [...handlerCalls].sort()
const handlerKeys = app.asyncData
  .keys()
  .filter((key) => key.startsWith("$fn:getPost:"))
  .sort()
await Promise.all(handlerKeys.map((key) => app.asyncData.refreshHook(key)?.()))
const handlerRefreshed = [...handlerCalls].sort()
setPostId(3)
await until("the third input", () => committed.post === 3 && (post!.data as { id: number } | undefined)?.id === 3)
const handlerKeyed = {
  calls: handlerCalls.length,
  keys: app.asyncData
    .keys()
    .filter((key) => key.startsWith("$fn:getPost:"))
    .sort(),
  expected: [2, 3].map((id) => asyncDataKey(getPost as never, { id })).sort(),
}
requests.length = 0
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
  useEffect(() => void (committed.causes = tick))
  return null
}
show(createElement(Causes))
await until("causes to commit", () => committed.causes === 0 && app.asyncData.get("c:j")?.status === "success")
await kResult!.refresh()
await kResult!.execute()
setTick(1)
await until("the watch cause", () => causes.k!.includes("watch"))
await settle()
await app.asyncData.refreshHook("c:k")?.()
await Promise.all(app.asyncData.hookedKeys().map((key: string) => app.asyncData.refreshHook(key)?.()))
root.unmount()
await settle()
console.log(
  JSON.stringify({
    handlerFirst,
    handlerRefreshed,
    handlerKeys,
    handlerKeyed,
    causes,
    afterWatch,
    afterRefresh,
    cleared,
    afterClear,
    aborted,
    idle,
    executed,
    shared,
    hasPosts: app.asyncData.has("posts"),
    errors,
  }),
)
