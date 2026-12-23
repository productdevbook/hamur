// Run by index.test.ts in its own process: the adapter reads `document` when it loads to tell the browser from the server; prints JSON.
import type { UseAsyncDataResult } from "../index.ts"
Object.assign(globalThis, { document: {} })
const { asyncDataKey, createAsyncData } = await import("hamur/adapter")
const { read, useFetch, useAsyncData, useData } = await import("../index.ts")
const { update } = await import("../runtime/client.ts")
type Result = UseAsyncDataResult<unknown>

const requests: Array<{ url: string; signal?: AbortSignal }> = []
const stub = Object.assign(
  (url: string, options: { signal?: AbortSignal } = {}) => {
    requests.push({ url, signal: options.signal })
    return url.startsWith("/slow") ? new Promise(() => {}) : Promise.resolve({ url })
  },
  { raw: () => {} },
)
let slug = "a"
let later: Result | undefined
const Page = () => {
  const item = useFetch(`/slow/${slug}`)
  later = useFetch("/api/later", { immediate: false, dedupe: "defer" })
  return `<p>${item.status} ${later.status}</p>`
}
const at = (root: { innerHTML: string }) => ({
  root,
  setRootHTML: (html: string) => void (root.innerHTML = html.replace(/<!--\/?hamur-(?:page|layout)-->/g, "")),
})
const root = { innerHTML: "" }
const ctx = {
  url: new URL("http://localhost/"),
  route: { name: "index", path: "/", fullPath: "/", params: {}, query: {}, hash: "", meta: {}, matched: [] },
  tree: { components: [{ id: "index", component: Page }] },
  payload: {},
  app: { asyncData: createAsyncData(), fetch: stub },
  baseURL: "/",
  head: { push: () => ({ dispose() {} }), apply() {} },
  ...at(root),
  navigator: {},
} as never
update(ctx)
const first = root.innerHTML
slug = "b"
update(ctx)
await Promise.resolve()
const aborted = requests.map((request) => `${request.url} ${request.signal?.aborted}`)
await later!.execute()
const single = {
  first,
  aborted,
  executed: later!.status,
  requests: requests.length,
  same: later!.execute === later!.refresh,
}

const timed: string[] = []
const delayed = Object.assign(
  (url: string) => (
    timed.push(url),
    new Promise((resolve) => setTimeout(() => resolve({ url }), url === "/a" ? 5 : 15))
  ),
  { raw: () => {} },
)
const TwoKeys = () => `<p>${useFetch("/a").status} ${useFetch("/b").status}</p>`
const twoRoot = { innerHTML: "" }
update({
  ...(ctx as object),
  tree: { components: [{ id: "two", component: TwoKeys }] },
  app: { asyncData: createAsyncData(), fetch: delayed },
  ...at(twoRoot),
} as never)
await new Promise((resolve) => setTimeout(resolve, 200))
const causes: Record<string, string[]> = { k: [], j: [] }
const track =
  (name: string) =>
  (_key: string, _app: unknown, { cause }: { cause: string }) => (causes[name]!.push(cause), undefined)
let kResult: Result | undefined
const Causes = () => {
  kResult = useAsyncData("c:k", async () => "k", { getCachedData: track("k") })
  useAsyncData("c:j", async () => "j", { getCachedData: track("j") })
  return "<p></p>"
}
const causesApp = { asyncData: createAsyncData(), fetch: stub }
update({
  ...(ctx as object),
  tree: { components: [{ id: "causes", component: Causes }] },
  app: causesApp,
  ...at({ innerHTML: "" }),
} as never)
await kResult!.refresh()
await kResult!.execute()
await causesApp.asyncData.refreshHook("c:k")?.()
await Promise.all(causesApp.asyncData.hookedKeys().map((key: string) => causesApp.asyncData.refreshHook(key)?.()))
const handlerCalls: number[] = []
const getPost = Object.assign(
  async (input: { id: number }, init: { signal: AbortSignal }) => (
    handlerCalls.push(init.signal instanceof AbortSignal ? input.id : -1),
    { title: `post ${input.id}` }
  ),
  { id: "getPost", url: "/_hamur/fn/getPost", method: "GET", [Symbol.for("hamur.function")]: true },
)
let postId = 1
const Posts = () => {
  const moving = (useAsyncData as (...args: unknown[]) => Result)(getPost, () => ({ id: postId }))
  ;(useAsyncData as (...args: unknown[]) => Result)(getPost, { id: 2 })
  ;(useAsyncData as (...args: unknown[]) => Result)(getPost, { id: 2 })
  return `<p>${(moving.data as { title: string } | undefined)?.title ?? moving.status}</p>`
}
const postsApp = { asyncData: createAsyncData() }
const postsRoot = { innerHTML: "" }
update({
  ...(ctx as object),
  tree: { components: [{ id: "posts", component: Posts }] },
  app: postsApp,
  ...at(postsRoot),
} as never)
await new Promise((resolve) => setTimeout(resolve, 20))
const handlerFirst = {
  calls: [...handlerCalls].sort(),
  keys: postsApp.asyncData.keys().filter((key) => key.startsWith("$fn:getPost:")).length,
}
postId = 3
update({
  ...(ctx as object),
  tree: { components: [{ id: "posts", component: Posts }] },
  app: postsApp,
  ...at(postsRoot),
} as never)
await new Promise((resolve) => setTimeout(resolve, 20))
const handlerKeys = postsApp.asyncData
  .keys()
  .filter((key) => key.startsWith("$fn:getPost:"))
  .sort()
const handlerExpected = [2, 3].map((id) => asyncDataKey(getPost as never, { id })).sort()
const beforeRefresh = handlerCalls.length
await Promise.all(handlerKeys.map((key) => postsApp.asyncData.refreshHook(key)?.()))
const handlerKeyed = {
  refreshed: handlerCalls.slice(beforeRefresh).sort(),
  keys: handlerKeys.join() === handlerExpected.join(),
  shown: postsRoot.innerHTML,
}
let listed = 0
const draftApp = { asyncData: createAsyncData(), state: { get: () => ({ draft: true }) } }
const draftRoot = { innerHTML: "" }
const draftReads = { post: read(() => ({ title: "" })) }
const Draft = () => {
  const list = useAsyncData("list", async () => `stored ${++listed}`)
  return `<p>${useData(draftReads).post.title}, ${list.data}</p>`
}
const { route } = ctx as { route: object }
const shows = async (title: string, matched: unknown[]) => {
  update({
    ...(ctx as object),
    route: { ...route, matched },
    tree: { components: [{ id: "draft", component: Draft, reads: { post: { code: true } } }] },
    payload: { reads: { draft: { post: { title } } } },
    app: draftApp,
    ...at(draftRoot),
  } as never)
  await new Promise((resolve) => setTimeout(resolve, 20))
  return [draftRoot.innerHTML, listed]
}
const page: unknown[] = []
const draft = [await shows("Old", page)]
draftApp.asyncData.setData("list", "typed")
draft.push(await shows("New", page), await shows("Next", []))
const idleRoot = { innerHTML: "" }
const Idle = () =>
  `<p>${useAsyncData("idle", async () => "run", { immediate: false, default: () => "default" }).data}</p>`
update({
  ...(ctx as object),
  tree: { components: [{ id: "idle", component: Idle }] },
  app: draftApp,
  ...at(idleRoot),
} as never)
await new Promise((resolve) => setTimeout(resolve, 20))
draftApp.asyncData.setData("idle", "typed")
await new Promise((resolve) => setTimeout(resolve, 20))
console.log(
  JSON.stringify({
    draft,
    idle: idleRoot.innerHTML,
    handlerFirst,
    handlerKeyed,
    causes,
    ...single,
    two: { shown: twoRoot.innerHTML, requests: timed },
  }),
)
